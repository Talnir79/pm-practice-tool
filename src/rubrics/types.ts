import type { QuestionMode } from "@/src/questions/types";

export interface RubricDimension {
  id: string;
  label: string;
  description: string;
  signals: string[];
}

export interface InterviewRubric {
  mode: QuestionMode;
  label: string;
  dimensions: RubricDimension[];
  sources: { label: string; url: string }[];
}
