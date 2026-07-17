import { describe, expect, it } from "vitest";
import { filterQuestions, pickRandomQuestion } from "./random";
import type { Question } from "./types";

const questions: Question[] = [
  {
    id: "ps-1",
    prompt: "Design a library product",
    mode: "ps",
    category: "Design",
    sourceCategory: "Product Sense",
    company: "Meta",
    sourceUrl: "https://docs.google.com/",
  },
  {
    id: "ps-2",
    prompt: "Improve podcasts",
    mode: "ps",
    category: "Improve",
    sourceCategory: "Product Sense",
    company: "Netflix",
    sourceUrl: "https://docs.google.com/",
  },
  {
    id: "at-1",
    prompt: "Set goals for Stories",
    mode: "at",
    category: "Goal setting",
    sourceCategory: "Execution",
    company: "Meta",
    sourceUrl: "https://docs.google.com/",
  },
];

describe("question selection", () => {
  it("filters by mode, category, and company", () => {
    expect(
      filterQuestions(questions, {
        mode: "ps",
        category: "Design",
        company: "Meta",
      }),
    ).toEqual([questions[0]]);
  });

  it("does not immediately repeat when another option exists", () => {
    expect(
      pickRandomQuestion(questions, { mode: "ps" }, "ps-1", () => 0)?.id,
    ).toBe("ps-2");
  });

  it("returns undefined for an empty result", () => {
    expect(
      pickRandomQuestion(
        questions,
        { mode: "at", company: "Netflix" },
        undefined,
        () => 0,
      ),
    ).toBeUndefined();
  });
});
