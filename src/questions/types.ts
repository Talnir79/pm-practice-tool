export type QuestionMode = "ps" | "at";

export interface Question {
  id: string;
  prompt: string;
  mode: QuestionMode;
  category: string;
  sourceCategory: string;
  company?: string;
  sourceUrl: string;
  /** Set when the curation step rewrote a vague prompt. */
  originalPrompt?: string;
}

export interface QuestionFilters {
  mode: QuestionMode;
  category?: string;
  company?: string;
}
