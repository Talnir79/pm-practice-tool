import { describe, expect, it } from "vitest";
import type { Feedback } from "@/src/ai/schemas";
import type { Question } from "@/src/questions/types";
import {
  appendCandidateTurn,
  appendInterviewerTurn,
  completeInterview,
  createInterviewSession,
} from "./session";

const question: Question = {
  id: "ps-library",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  company: "Meta",
  sourceUrl: "https://docs.google.com/",
};

const feedback: Feedback = {
  overallScore: 3,
  dimensions: [
    {
      id: "segmentation",
      label: "Segmentation",
      score: 3,
      observation: "The priority needs more evidence.",
    },
  ],
  whatWorked: ["Made a clear choice."],
  whatToImprove: ["Add explicit criteria."],
  nextActions: ["Practice prioritization", "State one tradeoff"],
};

describe("interview session", () => {
  it("starts active with the selected question", () => {
    const session = createInterviewSession(question, "session-1", 1000);
    expect(session).toMatchObject({
      id: "session-1",
      status: "active",
      question,
      messages: [],
      startedAt: 1000,
    });
  });

  it("appends alternating turns without mutating the prior session", () => {
    const initial = createInterviewSession(question, "session-1", 1000);
    const interviewed = appendInterviewerTurn(initial, {
      phase: "assumptions",
      message: "What assumptions will you make?",
      progress: 0,
      waitingForUser: true,
      isComplete: false,
    });
    const answered = appendCandidateTurn(interviewed, "I will focus on the US.");

    expect(initial.messages).toHaveLength(0);
    expect(answered.messages.map((message) => message.role)).toEqual([
      "interviewer",
      "candidate",
    ]);
  });

  it("completes with feedback and elapsed time", () => {
    const initial = createInterviewSession(question, "session-1", 1000);
    const completed = completeInterview(initial, feedback, 420);
    expect(completed).toMatchObject({
      status: "complete",
      feedback,
      elapsedSeconds: 420,
    });
  });
});
