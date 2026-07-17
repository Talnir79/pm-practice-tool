import type { Question, QuestionFilters } from "./types";

export function filterQuestions(
  questions: Question[],
  filters: QuestionFilters,
): Question[] {
  return questions.filter(
    (question) =>
      question.mode === filters.mode &&
      (!filters.category || question.category === filters.category) &&
      (!filters.company || question.company === filters.company),
  );
}

export function pickRandomQuestion(
  questions: Question[],
  filters: QuestionFilters,
  previousId?: string,
  random: () => number = Math.random,
): Question | undefined {
  const eligible = filterQuestions(questions, filters);
  const pool =
    eligible.length > 1
      ? eligible.filter((question) => question.id !== previousId)
      : eligible;

  if (pool.length === 0) return undefined;

  return pool[Math.floor(random() * pool.length)];
}
