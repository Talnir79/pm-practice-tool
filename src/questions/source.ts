// bank.json is the cleaned bank built by `pnpm curate:questions` from the raw
// spreadsheet snapshot in questions.json. See docs/question-bank-audit.md.
import bankQuestions from "./bank.json";
import type { Question } from "./types";

export const QUESTION_SOURCE_URL =
  "https://docs.google.com/spreadsheets/d/1rz10oEeLx-eGnilahKczYPhGfCUzIEKL-xRnjoQ-SX4/edit?gid=1024620532#gid=1024620532";

export const questions = bankQuestions as Question[];

export const questionCategories = {
  ps: [...new Set(questions.filter((question) => question.mode === "ps").map((question) => question.category))].sort(),
  at: [...new Set(questions.filter((question) => question.mode === "at").map((question) => question.category))].sort(),
};

export const questionCompanies = [...new Set(questions.map((question) => question.company).filter((company): company is string => Boolean(company)))].sort();
