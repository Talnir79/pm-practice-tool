import { beforeEach, describe, expect, it } from "vitest";
import type { Feedback } from "@/src/ai/schemas";
import type { Question } from "@/src/questions/types";
import { completeInterview, createInterviewSession } from "@/src/interview/session";
import { clearHistory, HISTORY_KEY, loadHistory, saveSession } from "./storage";

const question: Question = {
  id: "ps-1",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  sourceUrl: "https://docs.google.com/",
};

const feedback: Feedback = {
  overallScore: 3,
  dimensions: [
    { id: "problem", label: "Problem", score: 3, observation: "Needs evidence." },
  ],
  whatWorked: ["Made a decision."],
  whatToImprove: ["Use clearer criteria."],
  nextActions: ["Practice prioritization", "Define a v1"],
};

beforeEach(() => localStorage.clear());

describe("local interview history", () => {
  it("recovers from malformed stored data", () => {
    localStorage.setItem(HISTORY_KEY, "not-json");
    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("saves and loads a completed session", () => {
    const completed = completeInterview(
      createInterviewSession(question, "session-1", 1000),
      feedback,
      120,
    );
    expect(saveSession(localStorage, completed)).toBe(true);
    expect(loadHistory(localStorage)[0]).toMatchObject({ id: "session-1", status: "complete" });
  });

  it("clears only the app history key", () => {
    localStorage.setItem(HISTORY_KEY, "[]");
    localStorage.setItem("other-app", "keep");
    clearHistory(localStorage);
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
    expect(localStorage.getItem("other-app")).toBe("keep");
  });
});
