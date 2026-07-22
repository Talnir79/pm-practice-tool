import type { Question, QuestionMode } from "./types";

export type QuestionSource = "bank" | "custom";

export const CUSTOM_QUESTION_MIN_LENGTH = 4;
export const CUSTOM_QUESTION_MAX_LENGTH = 1_500;

export function isValidCustomQuestion(prompt: string) {
  const length = prompt.trim().length;

  return (
    length >= CUSTOM_QUESTION_MIN_LENGTH &&
    length <= CUSTOM_QUESTION_MAX_LENGTH
  );
}

export function createCustomQuestion(
  mode: QuestionMode,
  prompt: string,
  id: string = crypto.randomUUID(),
): Question {
  const trimmedPrompt = prompt.trim();

  if (!isValidCustomQuestion(trimmedPrompt)) {
    throw new Error(
      "Custom question must be between 4 and 1,500 characters.",
    );
  }

  return {
    id: `custom-${id}`,
    prompt: trimmedPrompt,
    mode,
    category: "Custom question",
    sourceCategory: "Custom question",
    sourceUrl: "local://custom-question",
  };
}
