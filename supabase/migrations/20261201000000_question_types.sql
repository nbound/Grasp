begin;

-- Keep legacy questions and clients on multiple choice unless a type is specified.
create function private.normalize_answer(value text)
returns text language sql immutable strict set search_path='' as $$
  select lower(btrim(regexp_replace(value, '[[:space:]]+', ' ', 'g')))
$$;
revoke all on function private.normalize_answer(text) from public,anon;
grant execute on function private.normalize_answer(text) to authenticated,service_role;

alter table public.questions
  add column question_type text not null default 'multiple_choice'
    check(question_type in ('multiple_choice','true_false','fill_in_blank')),
  add column correct_answer text,
  alter column correct_index drop not null,
  drop constraint questions_choices_check,
  drop constraint questions_check,
  add constraint questions_answer_format_check check (
    case when question_type='fill_in_blank' then
      choices='[]'::jsonb and correct_index is null and correct_answer is not null
      and char_length(correct_answer) between 1 and 1000
      and private.normalize_answer(correct_answer) <> ''
    else
      private.valid_choices(choices) and correct_index is not null
      and correct_index >= 0 and correct_index < jsonb_array_length(choices)
      and correct_answer is null
      and (question_type <> 'true_false' or choices='["True","False"]'::jsonb)
    end
  );
grant insert(question_type,correct_answer), update(question_type,correct_answer)
  on public.questions to authenticated;

alter table public.answers
  add column answer_text text,
  alter column selected_index drop not null,
  add constraint answers_response_format_check check (
    (selected_index is not null and answer_text is null) or
    (selected_index is null and answer_text is not null
      and char_length(answer_text) between 1 and 1000
      and private.normalize_answer(answer_text) <> '')
  );

create or replace function public.save_quiz(p_id uuid, p_revision integer, p_quiz jsonb, p_questions jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_question jsonb; v_position integer:=0; v_revision integer;
begin
  if not private.is_teacher() then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) not between 1 and 100 then
    raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  if p_id is null then
    insert into public.quizzes(teacher_id,title) values(auth.uid(),p_quiz->>'title') returning id into v_id;
  else
    select id,revision into v_id,v_revision from public.quizzes where id=p_id and teacher_id=auth.uid() for update;
    if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
    if v_revision is distinct from p_revision then raise exception 'STALE_VERSION' using errcode='P0001'; end if;
    if exists(select 1 from public.game_sessions where quiz_id=v_id) then raise exception 'QUIZ_HOSTED' using errcode='P0001'; end if;
  end if;
  update public.quizzes set title=p_quiz->>'title',description=coalesce(p_quiz->>'description',''),
    timer_enabled=coalesce((p_quiz->>'timer_enabled')::boolean,false),
    feedback_mode=coalesce(p_quiz->>'feedback_mode','after_question'),
    game_mode=coalesce(p_quiz->>'game_mode','team'),revision=revision+1 where id=v_id;
  delete from public.questions where quiz_id=v_id;
  for v_question in select value from jsonb_array_elements(p_questions) loop
    if coalesce(v_question->>'question_type','multiple_choice')='multiple_choice'
       and (jsonb_typeof(v_question->'choices') is distinct from 'array'
            or jsonb_array_length(v_question->'choices') <> 4) then
      raise exception 'INVALID_INPUT' using errcode='22023'; end if;
    insert into public.questions(quiz_id,position,prompt,question_type,correct_answer,choices,correct_index,explanation,points,time_limit_seconds)
    values(v_id,v_position,v_question->>'prompt',coalesce(v_question->>'question_type','multiple_choice'),v_question->>'correct_answer',v_question->'choices',(v_question->>'correct_index')::integer,
      coalesce(v_question->>'explanation',''),coalesce((v_question->>'points')::integer,1000),
      (v_question->>'time_limit_seconds')::integer);
    v_position:=v_position+1;
  end loop;
  return v_id;
end $$;
revoke all on function public.save_quiz(uuid,integer,jsonb,jsonb) from public,anon;
grant execute on function public.save_quiz(uuid,integer,jsonb,jsonb) to authenticated;

create or replace function public.game_command(p_user uuid,p_session uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.game_sessions%rowtype; p public.players%rowtype; q public.questions%rowtype;
  a public.answers%rowtype; v_choice integer; v_text text; v_correct boolean; v_next integer; v_count integer;
begin
  select * into s from public.game_sessions where id=p_session for update;
  if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
  if p_action='expire' then
    if s.status='finished' then return '{}'::jsonb; end if;
    if s.expires_at<=clock_timestamp() then
      update public.game_sessions set status='finished',phase='results',finished_at=clock_timestamp(),deadline=null,revision=revision+1 where id=s.id;
    elsif s.phase='question' and s.deadline<=clock_timestamp() then
      update public.players set streak=0 where session_id=s.id and not exists(select 1 from public.answers ans join public.questions que on que.id=ans.question_id where ans.player_id=players.id and que.position=(select position from public.questions where quiz_id=s.quiz_id order by position limit 1 offset s.current_question_index));
      update public.game_sessions set phase='feedback',deadline=null,revision=revision+1 where id=s.id;
    end if;
    return '{}'::jsonb;
  end if;
  if p_action='answer' then
    select * into p from public.players where session_id=s.id and user_id=p_user;
    if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
    -- Validate the wire shape before casts, including retries of old questions.
    if p_payload ? 'text' then
      if p_payload ? 'choice' or jsonb_typeof(p_payload->'text') is distinct from 'string'
         or char_length(p_payload->>'text') > 1000
         or private.normalize_answer(p_payload->>'text') = '' then
        raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_text:=p_payload->>'text';
    else
      if jsonb_typeof(p_payload->'choice') is distinct from 'number'
         or (p_payload->>'choice') !~ '^[0-5]$' then
        raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_choice:=(p_payload->>'choice')::integer;
    end if;
    select * into a from public.answers where player_id=p.id and question_id=(p_payload->>'questionId')::uuid;
    if found then
      if a.selected_index is distinct from v_choice or a.answer_text is distinct from v_text then raise exception 'ALREADY_ANSWERED' using errcode='P0001'; end if;
      return jsonb_build_object('accepted',true,'duplicate',true);
    end if;
    if s.phase<>'question' or s.expires_at<=clock_timestamp() or s.deadline<=clock_timestamp() then
      raise exception 'ANSWER_CLOSED' using errcode='P0001'; end if;
    select * into q from public.questions where quiz_id=s.quiz_id order by position limit 1 offset s.current_question_index;
    if q.id is distinct from (p_payload->>'questionId')::uuid then raise exception 'WRONG_QUESTION' using errcode='P0001'; end if;
    if q.question_type='fill_in_blank' then
      if v_text is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_correct:=private.normalize_answer(v_text)=private.normalize_answer(q.correct_answer);
    else
      if v_choice is null or v_choice>=jsonb_array_length(q.choices) then
        raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_correct:=v_choice=q.correct_index;
    end if;
    insert into public.answers(session_id,quiz_id,player_id,question_id,selected_index,answer_text,is_correct,points_awarded,response_ms,request_id)
    values(s.id,s.quiz_id,p.id,q.id,v_choice,v_text,v_correct,case when v_correct then q.points else 0 end,
      least(2147483647,greatest(0,extract(epoch from (clock_timestamp()-s.question_started_at))*1000))::integer,
      (p_payload->>'requestId')::uuid);
    update public.players set score=score+case when v_correct then q.points else 0 end,
      streak=case when v_correct then streak+1 else 0 end where id=p.id;
    insert into public.study_days(user_id,day) values(p_user,(clock_timestamp() at time zone 'UTC')::date) on conflict do nothing;
    update public.game_sessions set revision=revision+1 where id=s.id;
    return jsonb_build_object('accepted',true,'duplicate',false);
  end if;
  if p_user is distinct from s.host_id or not exists(select 1 from public.teachers t join auth.users u on u.id=t.id where t.id=p_user and u.is_anonymous=false) then
    raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if (p_payload->>'revision')::integer is distinct from s.revision then raise exception 'STALE_VERSION' using errcode='P0001'; end if;
  if s.expires_at<=clock_timestamp() then raise exception 'SESSION_CLOSED' using errcode='P0001'; end if;
  if p_action='end' and s.phase<>'results' then
    update public.game_sessions set phase='results',status='finished',finished_at=clock_timestamp(),deadline=null,revision=revision+1 where id=s.id;
  elsif p_action='reveal' and s.phase='question' then
    update public.players set streak=0 where session_id=s.id and not exists(select 1 from public.answers ans join public.questions que on que.id=ans.question_id where ans.player_id=players.id and que.position=(select position from public.questions where quiz_id=s.quiz_id order by position limit 1 offset s.current_question_index));
    update public.game_sessions set phase='feedback',deadline=null,revision=revision+1 where id=s.id;
  elsif (p_action='start' and s.phase='lobby') or (p_action='next' and s.phase='feedback') then
    select count(*) into v_count from public.players where session_id=s.id;
    if v_count=0 or (s.game_mode='duel' and v_count<>2) then raise exception 'NEED_PLAYERS' using errcode='P0001'; end if;
    v_next:=s.current_question_index+1;
    select * into q from public.questions where quiz_id=s.quiz_id order by position limit 1 offset v_next;
    if not found then
      if s.phase='lobby' then raise exception 'EMPTY_QUIZ' using errcode='P0001'; end if;
      update public.game_sessions set phase='results',status='finished',finished_at=clock_timestamp(),deadline=null,revision=revision+1 where id=s.id;
    else
      update public.game_sessions set phase='question',status='active',current_question_index=v_next,
        question_started_at=clock_timestamp(),deadline=case when s.timer_enabled then clock_timestamp()+make_interval(secs=>coalesce(q.time_limit_seconds,30)) else null end,
        revision=revision+1 where id=s.id;
    end if;
  else raise exception 'INVALID_PHASE' using errcode='P0001'; end if;
  return '{}'::jsonb;
end $$;
revoke all on function public.game_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.game_command(uuid,uuid,text,jsonb) to service_role;

commit;
