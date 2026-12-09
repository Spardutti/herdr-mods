/** Your picks after clicking `label`: it replaces the pick on a single-choice question, and toggles on a multi-choice one. */
export function togglePick(picks, question, label) {
  const now = picks[question.question] ?? [];
  const next = !question.multiSelect ? [label] : now.includes(label) ? now.filter((l) => l !== label) : [...now, label];
  return { ...picks, [question.question]: next };
}

/** Answers keyed by question text, several picks joined with ", "; null until every question has a pick. */
export function answersOf(questions, picks) {
  if (!questions.every((q) => (picks[q.question] ?? []).length)) return null;
  return Object.fromEntries(questions.map((q) => [q.question, picks[q.question].join(", ")]));
}
