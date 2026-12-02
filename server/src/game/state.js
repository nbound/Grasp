export function answerText(q, response) {
  if (response == null) return "";
  if (q.question_type === "short_answer") return String(response);
  if (q.question_type === "matching")
    return q.matching_pairs
      .map((pair, i) => `${pair.term}: ${response[i] ?? ""}`)
      .join("; ");
  return Array.isArray(response)
    ? response.map((i) => q.choices[i]).join("; ")
    : q.choices[response];
}
export function correctResponse(q) {
  if (q.question_type === "short_answer")
    return q.acceptable_answers.join(" / ");
  if (q.question_type === "matching")
    return q.matching_pairs.map((p) => `${p.term}: ${p.match}`).join("; ");
  return answerText(
    q,
    q.question_type === "multiple_selection"
      ? q.correct_indices
      : q.correct_index,
  );
}
import { PublicError } from "../errors.js";

export function gameView(data, userId, presence = new Set()) {
  if (!data) throw new PublicError("NOT_FOUND");
  const { session: s, quiz, questions, players, teams, answers } = data;
  const host = s.host_id === userId;
  const player = players.find((p) => p.user_id === userId);
  if (!host && !player) throw new PublicError("FORBIDDEN");
  const question = questions[s.current_question_index];
  const own = answers.find(
    (a) => a.player_id === player?.id && a.question_id === question?.id,
  );
  const revealed =
    s.phase === "results" ||
    (s.feedback_mode !== "end" && s.phase === "feedback");
  const feedback = revealed || (s.feedback_mode === "instant" && !!own);
  // Hide totals until reveal too: totals themselves disclose correctness.
  const showScores = host || revealed;
  const currentAnswers = answers.filter((a) => a.question_id === question?.id);
  const leaderboard = showScores
    ? players
        .map((p) => ({
          id: p.id,
          nickname: p.nickname,
          teamId: String(p.team_number),
          score: p.score,
        }))
        .sort(
          (a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname),
        )
    : [];
  const ranked = (rows) =>
    rows.map((p, i) => ({
      ...p,
      rank: rows.findIndex((x) => x.score === p.score) + 1,
      order: i,
    }));
  const teamScores = showScores
    ? teams
        .map((t) => ({
          id: String(t.team_number),
          name: t.name,
          score: players
            .filter((p) => p.team_number === t.team_number)
            .reduce((sum, p) => sum + p.score, 0),
        }))
        .sort((a, b) => b.score - a.score)
    : [];
  return {
    version: 1,
    sessionId: s.id,
    pin: s.join_code,
    title: quiz.title,
    phase: s.phase,
    revision: s.revision,
    mode: s.game_mode,
    feedbackMode: s.feedback_mode,
    expiresAt: s.expires_at,
    questionIndex: s.current_question_index,
    questionCount: questions.length,
    serverNow: new Date().toISOString(),
    deadline: s.deadline,
    isHost: host,
    playerId: player?.id,
    teamId: player ? String(player.team_number) : null,
    players: players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      teamId: String(p.team_number),
      connected: presence.has(p.id),
    })),
    teams: teams.map((t) => ({ id: String(t.team_number), name: t.name })),
    question:
      question && s.phase !== "lobby"
        ? {
            id: question.id,
            prompt: question.prompt,
            type: question.question_type || "multiple_choice",
            choices:
              question.question_type === "matching"
                ? question.matching_pairs.map((p) => p.term)
                : question.choices,
            matchingOptions:
              question.question_type === "matching"
                ? question.matching_pairs.map((p) => p.match).sort()
                : undefined,
            points: question.points,
          }
        : null,
    submitted: !!own,
    selectedIndex: own?.selected_index,
    response: own?.response ?? own?.selected_index,
    reviewStatus: feedback ? own?.review_status : undefined,
    reviewQueue: host
      ? answers
          .filter((a) => a.review_status === "pending")
          .map((a) => ({
            id: a.id,
            questionId: a.question_id,
            prompt: questions.find((q) => q.id === a.question_id)?.prompt,
            nickname: players.find((p) => p.id === a.player_id)?.nickname,
            response: a.response,
            acceptableAnswers: questions.find((q) => q.id === a.question_id)
              ?.acceptable_answers,
          }))
      : undefined,
    feedback:
      feedback && question
        ? {
            correctIndex: question.correct_index,
            correctAnswer: correctResponse(question),
            explanation: question.explanation,
            correct: own?.is_correct ?? false,
            points: own?.points_awarded ?? 0,
            streak: player?.streak ?? 0,
          }
        : null,
    answerCount: host ? currentAnswers.length : undefined,
    distribution:
      host &&
      question &&
      ["multiple_choice", "true_false", "multiple_selection"].includes(
        question.question_type || "multiple_choice",
      )
        ? question.choices.map(
            (_, i) =>
              currentAnswers.filter((a) =>
                question.question_type === "multiple_selection"
                  ? a.response?.includes(i)
                  : (a.response ?? a.selected_index) === i,
              ).length,
          )
        : undefined,
    leaderboard: ranked(leaderboard),
    teamScores: ranked(teamScores),
    results:
      s.phase === "results" ? resultRows(data, host ? null : player.id) : [],
  };
}

export function resultRows({ players, questions, answers }, playerId = null) {
  return players
    .filter((p) => !playerId || p.id === playerId)
    .flatMap((p) =>
      questions.map((q) => {
        const a = answers.find(
          (a) => a.player_id === p.id && a.question_id === q.id,
        );
        return {
          playerId: p.id,
          name: p.nickname,
          team: p.team_number,
          questionId: q.id,
          question: q.prompt,
          answer: a ? answerText(q, a.response ?? a.selected_index) : "",
          correctAnswer: correctResponse(q),
          explanation: q.explanation,
          correct: a?.is_correct ?? false,
          attempts: a?.attempts ?? 0,
          responseMs: a?.response_ms ?? null,
          points: a?.points_awarded ?? 0,
        };
      }),
    );
}

export function csv(rows) {
  const columns = [
    "name",
    "team",
    "question",
    "answer",
    "correctAnswer",
    "explanation",
    "correct",
    "attempts",
    "responseMs",
    "points",
  ];
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[\s\u0000-\u001f]*[=+@-]/u.test(text) || /^[\t\r\n]/u.test(text))
      text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    [columns, ...rows.map((row) => columns.map((c) => row[c]))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
