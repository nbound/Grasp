begin;
alter table public.questions add column partial_credit boolean not null default false;
create or replace function private.valid_question(kind text, choices jsonb, correct integer, indices jsonb, pairs jsonb, acceptable jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare item jsonb;
begin
 if kind not in ('multiple_choice','true_false','multiple_selection','matching','short_answer') or kind is null then return false; end if;
 if jsonb_typeof(choices) is distinct from 'array' or jsonb_typeof(indices) is distinct from 'array' or jsonb_typeof(pairs) is distinct from 'array' or jsonb_typeof(acceptable) is distinct from 'array' then return false; end if;
 if kind in ('multiple_choice','true_false','multiple_selection') then
   if (kind='multiple_choice' and jsonb_array_length(choices) not between 2 and 6) or (kind='true_false' and jsonb_array_length(choices)<>2) or (kind='multiple_selection' and jsonb_array_length(choices) not between 2 and 6) then return false; end if;
   for item in select value from jsonb_array_elements(choices) loop
     if jsonb_typeof(item)<>'string' or length(btrim(item #>> '{}')) not between 1 and 1000 then return false; end if;
   end loop;
   if kind='true_false' and choices <> '["True","False"]'::jsonb then return false; end if;
   if kind='multiple_selection' then
     if jsonb_array_length(indices) not between 1 and jsonb_array_length(choices) or (select count(distinct value) from jsonb_array_elements(indices))<>jsonb_array_length(indices) then return false; end if;
     for item in select value from jsonb_array_elements(indices) loop
       if not exists(select 1 from generate_series(0,jsonb_array_length(choices)-1) i where to_jsonb(i)=item) then return false; end if;
     end loop;
   elsif correct is null or correct<0 or correct>=jsonb_array_length(choices) then return false;
   end if;
 elsif kind='matching' then
   if jsonb_array_length(pairs) not between 1 and 4 then return false; end if;
   for item in select value from jsonb_array_elements(pairs) loop
     if jsonb_typeof(item->'term') is distinct from 'string' or jsonb_typeof(item->'match') is distinct from 'string' or length(btrim(item->>'term')) not between 1 and 1000 or length(btrim(item->>'match')) not between 1 and 1000 then return false; end if;
   end loop;
   if (select count(distinct value->>'term') from jsonb_array_elements(pairs))<>jsonb_array_length(pairs) or (select count(distinct value->>'match') from jsonb_array_elements(pairs))<>jsonb_array_length(pairs) then return false; end if;
 else
   if jsonb_array_length(acceptable) not between 1 and 50 then return false; end if;
   for item in select value from jsonb_array_elements(acceptable) loop
     if jsonb_typeof(item)<>'string' or length(item #>> '{}')>1000 or private.normalize_answer(item #>> '{}')='' then return false; end if;
   end loop;
 end if;
 return true;
end $$;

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
    insert into public.questions(quiz_id,position,prompt,choices,correct_index,explanation,points,time_limit_seconds,question_type,correct_indices,matching_pairs,acceptable_answers,partial_credit)
    values(v_id,v_position,v_question->>'prompt',coalesce(v_question->'choices','[]'),case when v_question->>'question_type' in ('matching','short_answer','multiple_selection') then 0 else (v_question->>'correct_index')::integer end,
      coalesce(v_question->>'explanation',''),coalesce((v_question->>'points')::integer,1000),
      (v_question->>'time_limit_seconds')::integer,coalesce(v_question->>'question_type','multiple_choice'), coalesce(v_question->'correct_indices','[]'), coalesce(v_question->'matching_pairs','[]'),coalesce(v_question->'acceptable_answers','[]'),coalesce((v_question->>'partial_credit')::boolean,false));
    v_position:=v_position+1;
  end loop;
  return v_id;
end $$;
revoke all on function public.save_quiz(uuid,integer,jsonb,jsonb) from public,anon;
grant execute on function public.save_quiz(uuid,integer,jsonb,jsonb) to authenticated;



create or replace function public.game_command(p_user uuid,p_session uuid,p_action text,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.game_sessions%rowtype; p public.players%rowtype; q public.questions%rowtype;
  a public.answers%rowtype; v_choice integer; v_correct boolean; v_next integer; v_count integer; v_response jsonb; v_item jsonb; v_streak integer; v_points integer; v_hits integer; v_wrong integer;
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
    select * into a from public.answers where player_id=p.id and question_id=(p_payload->>'questionId')::uuid;
    if found then
      if coalesce(a.response,to_jsonb(a.selected_index)) is distinct from coalesce(p_payload->'answer',p_payload->'choice') then raise exception 'ALREADY_ANSWERED' using errcode='P0001'; end if;
      return jsonb_build_object('accepted',true,'duplicate',true);
    end if;
    if s.phase<>'question' or s.expires_at<=clock_timestamp() or s.deadline<=clock_timestamp() then
      raise exception 'ANSWER_CLOSED' using errcode='P0001'; end if;
    select * into q from public.questions where quiz_id=s.quiz_id order by position limit 1 offset s.current_question_index;
    if q.id is distinct from (p_payload->>'questionId')::uuid then raise exception 'WRONG_QUESTION' using errcode='P0001'; end if;
    v_response:=coalesce(p_payload->'answer',p_payload->'choice');
    if q.question_type in ('multiple_choice','true_false') then
      if jsonb_typeof(v_response) is distinct from 'number' or not exists(select 1 from generate_series(0,jsonb_array_length(q.choices)-1) i where to_jsonb(i)=v_response) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_choice:=(v_response #>> '{}')::integer; v_correct:=v_choice=q.correct_index;
    elsif q.question_type='multiple_selection' then
      if jsonb_typeof(v_response) is distinct from 'array' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      if jsonb_array_length(v_response) not between 1 and jsonb_array_length(q.choices) or (select count(distinct value) from jsonb_array_elements(v_response))<>jsonb_array_length(v_response) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      for v_item in select value from jsonb_array_elements(v_response) loop
        if not exists(select 1 from generate_series(0,jsonb_array_length(q.choices)-1) i where to_jsonb(i)=v_item) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      end loop;
      v_correct:=v_response @> q.correct_indices and q.correct_indices @> v_response;
    elsif q.question_type='matching' then
      if jsonb_typeof(v_response) is distinct from 'array' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      if jsonb_array_length(v_response)<>jsonb_array_length(q.matching_pairs) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      for v_item in select value from jsonb_array_elements(v_response) loop
        if not exists(select 1 from jsonb_array_elements(q.matching_pairs) pair where pair->'match'=v_item) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      end loop;
      v_correct:=v_response=(select jsonb_agg(value->'match' order by ord) from jsonb_array_elements(q.matching_pairs) with ordinality as pair(value,ord));
    else
      if jsonb_typeof(v_response) is distinct from 'string' or length(v_response #>> '{}') not between 1 and 2000 or private.normalize_answer(v_response #>> '{}')='' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
      v_correct:=exists(select 1 from jsonb_array_elements_text(q.acceptable_answers) keyword where strpos(' '||private.normalize_answer(v_response #>> '{}')||' ',' '||private.normalize_answer(keyword)||' ')>0);
    end if;
    v_points:=case when v_correct then q.points else 0 end;
    if q.partial_credit and q.question_type='multiple_selection' then
      select count(*) filter(where q.correct_indices @> jsonb_build_array(value)), count(*) filter(where not(q.correct_indices @> jsonb_build_array(value))) into v_hits,v_wrong from jsonb_array_elements(v_response);
      v_points:=floor(q.points::numeric * greatest(0,v_hits-v_wrong) / jsonb_array_length(q.correct_indices))::integer;
    elsif q.partial_credit and q.question_type='matching' then
      select count(*) into v_hits from jsonb_array_elements(q.matching_pairs) with ordinality pair(value,ord) where value->'match'=v_response->(ord::integer-1);
      v_points:=floor(q.points::numeric * v_hits / jsonb_array_length(q.matching_pairs))::integer;
    end if;
    insert into public.answers(session_id,quiz_id,player_id,question_id,selected_index,response,review_status,is_correct,points_awarded,response_ms,request_id)
    values(s.id,s.quiz_id,p.id,q.id,v_choice,v_response,case when q.question_type='short_answer' and not v_correct then 'pending' end,v_correct,v_points,
      least(2147483647,greatest(0,extract(epoch from (clock_timestamp()-s.question_started_at))*1000))::integer,
      (p_payload->>'requestId')::uuid);
    update public.players set score=score+v_points,
      streak=case when v_correct then streak+1 else 0 end where id=p.id;
    insert into public.study_days(user_id,day) values(p_user,(clock_timestamp() at time zone 'UTC')::date) on conflict do nothing;
    update public.game_sessions set revision=revision+1 where id=s.id;
    return jsonb_build_object('accepted',true,'duplicate',false);
  end if;
  if p_user is distinct from s.host_id or not exists(select 1 from public.teachers t join auth.users u on u.id=t.id where t.id=p_user and u.is_anonymous=false) then
    raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if (p_payload->>'revision')::integer is distinct from s.revision then raise exception 'STALE_VERSION' using errcode='P0001'; end if;
  if s.expires_at<=clock_timestamp() then raise exception 'SESSION_CLOSED' using errcode='P0001'; end if;
  if p_action='approve' then
    select ans.* into a from public.answers ans where ans.session_id=s.id and ans.id=(p_payload->>'answerId')::uuid for update;
    if not found then raise exception 'NOT_FOUND' using errcode='P0001'; end if;
    if a.review_status='approved' then return '{}'::jsonb; end if;
    select * into q from public.questions where id=a.question_id;
    if q.question_type<>'short_answer' or a.review_status is distinct from 'pending' then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
    update public.answers set is_correct=true,points_awarded=q.points,review_status='approved' where id=a.id;
    update public.players set score=score+q.points-a.points_awarded where id=a.player_id;
    v_streak:=0;
    for v_correct in select coalesce(ans.is_correct,false) from public.questions que left join public.answers ans on ans.question_id=que.id and ans.player_id=a.player_id where que.quiz_id=s.quiz_id and que.position<=s.current_question_index order by que.position desc loop
      exit when not v_correct; v_streak:=v_streak+1;
    end loop;
    update public.players set streak=v_streak where id=a.player_id;
    update public.game_sessions set revision=revision+1 where id=s.id;
    return '{}'::jsonb;
  end if;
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
