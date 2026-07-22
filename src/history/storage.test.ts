import { beforeEach, describe, expect, it } from "vitest";
import type { Feedback, ExampleWalkthrough } from "@/src/ai/schemas";
import { completeInterview, createInterviewSession, type InterviewSession } from "@/src/interview/session";
import type { Question } from "@/src/questions/types";
import {
  clearHistory,
  deleteHistoryEntry,
  HISTORY_KEY,
  LEGACY_HISTORY_KEY,
  loadHistory,
  loadPracticeDraft,
  saveCompletedExample,
  saveCompletedPractice,
  savePracticeDraft,
} from "./storage";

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

const walkthrough: ExampleWalkthrough = {
  sections: [
    "opening",
    "assumptions",
    "motivation",
    "segmentation",
    "problem",
    "solution",
    "v1",
  ].map((phase, index) => ({
    phase: phase as ExampleWalkthrough["sections"][number]["phase"],
    title: `Section ${index + 1}`,
    conclusion: "A focused conclusion.",
    sectionAnswer: "This is a sufficiently detailed example answer that explains the decision clearly.",
    assumptions: ["The target user has a recurring need."],
    decisionCriteria: ["Prefer meaningful user value."],
    tradeoffs: ["Start narrow to learn quickly."],
    rationale: "This choice keeps the first version focused and measurable.",
  })),
};

function activeSession(id = "session-1", startedAt = 1_000): InterviewSession {
  return createInterviewSession(question, id, startedAt);
}

function completedSession(id = "session-1", startedAt = 1_000): InterviewSession {
  return completeInterview(activeSession(id, startedAt), feedback, 120);
}

function legacyEntry(id = "session-1") {
  return {
    ...completedSession(id),
    activityType: undefined,
  };
}

beforeEach(() => localStorage.clear());

describe("versioned local activity history", () => {
  it("migrates valid v1 practice entries once", () => {
    localStorage.setItem(LEGACY_HISTORY_KEY, JSON.stringify([legacyEntry()]));

    expect(loadHistory(localStorage)[0]).toMatchObject({
      activityType: "practice",
      status: "complete",
      id: "session-1",
    });
    expect(localStorage.getItem(HISTORY_KEY)).not.toBeNull();
    expect(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "null")[0].updatedAt).toBe(121_000);
  });

  it("keeps valid siblings when one v2 entry is invalid", () => {
    const completedPracticeActivity = {
      ...completedSession(),
      activityType: "practice",
      updatedAt: 2_000,
    };
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify([completedPracticeActivity, { id: "broken", activityType: "example" }]),
    );

    expect(loadHistory(localStorage).map((item) => item.id)).toEqual(["session-1"]);
  });

  it("upserts a draft and replaces it on completion", () => {
    expect(savePracticeDraft(localStorage, activeSession(), 42, "unfinished text")).toBe(true);
    expect(loadPracticeDraft(localStorage, "session-1")).toMatchObject({
      elapsedSeconds: 42,
      draftAnswer: "unfinished text",
    });

    expect(saveCompletedPractice(localStorage, completedSession())).toBe(true);
    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({ status: "complete" });
  });

  it("stores separate completed examples and deletes one by id", () => {
    expect(saveCompletedExample(localStorage, question, walkthrough, "gemini", "example-1", 2_000)).toBe(true);
    expect(saveCompletedExample(localStorage, question, walkthrough, "gemini", "example-2", 3_000)).toBe(true);

    expect(deleteHistoryEntry(localStorage, "example-1")).toBe(true);
    expect(loadHistory(localStorage).map((item) => item.id)).toEqual(["example-2"]);
  });

  it("clears both app history versions and preserves unrelated keys", () => {
    localStorage.setItem(LEGACY_HISTORY_KEY, "[]");
    localStorage.setItem(HISTORY_KEY, "[]");
    localStorage.setItem("other-app", "keep");

    expect(clearHistory(localStorage)).toBe(true);
    expect(localStorage.getItem(LEGACY_HISTORY_KEY)).toBeNull();
    expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
    expect(localStorage.getItem("other-app")).toBe("keep");
  });

  it("orders newest activities first and keeps the newest duplicate by id", () => {
    const older = { ...completedSession(), activityType: "practice", updatedAt: 1_000 };
    const newer = { ...completedSession(), activityType: "practice", updatedAt: 3_000 };
    const example = {
      activityType: "example",
      status: "complete",
      id: "example-1",
      mode: question.mode,
      question,
      walkthrough,
      startedAt: 2_000,
      updatedAt: 2_000,
    };
    localStorage.setItem(HISTORY_KEY, JSON.stringify([older, example, newer]));

    expect(loadHistory(localStorage).map((item) => [item.id, item.updatedAt])).toEqual([
      ["session-1", 3_000],
      ["example-1", 2_000],
    ]);
  });

  it("keeps at most the 50 newest activities across all variants", () => {
    const activities = Array.from({ length: 51 }, (_, index) => ({
      activityType: "example",
      status: "complete",
      id: `example-${index}`,
      mode: question.mode,
      question,
      walkthrough,
      startedAt: index,
      updatedAt: index,
    }));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(activities));

    const loaded = loadHistory(localStorage);
    expect(loaded).toHaveLength(50);
    expect(loaded[0].id).toBe("example-50");
    expect(loaded.at(-1)?.id).toBe("example-1");
    expect(loaded.some((item) => item.id === "example-0")).toBe(false);
  });

  it("returns an empty timeline for malformed JSON", () => {
    localStorage.setItem(HISTORY_KEY, "not-json");

    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("does not re-import v1 when an empty v2 value already exists", () => {
    localStorage.setItem(LEGACY_HISTORY_KEY, JSON.stringify([legacyEntry()]));
    localStorage.setItem(HISTORY_KEY, "[]");

    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("rejects saving an active session as completed practice", () => {
    expect(saveCompletedPractice(localStorage, activeSession())).toBe(false);
    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("returns false when storage rejects a write", () => {
    const failingStorage = {
      getItem: () => null,
      setItem: () => { throw new Error("quota"); },
      removeItem: () => undefined,
    };

    expect(savePracticeDraft(failingStorage, activeSession(), 1, "draft")).toBe(false);
  });

  it("preserves an existing draft when an invalid replacement is rejected", () => {
    expect(savePracticeDraft(localStorage, activeSession(), 42, "valid draft")).toBe(true);

    const invalidSession = {
      ...activeSession(),
      question: { ...question, prompt: undefined },
    } as unknown as InterviewSession;

    expect(savePracticeDraft(localStorage, invalidSession, 99, "invalid replacement")).toBe(false);
    expect(loadPracticeDraft(localStorage, "session-1")).toMatchObject({
      elapsedSeconds: 42,
      draftAnswer: "valid draft",
    });
  });

  it("rejects partial example data without removing the existing example", () => {
    expect(saveCompletedExample(localStorage, question, walkthrough, "gemini", "example-1", 2_000)).toBe(true);

    const partialWalkthrough = { sections: [] } as unknown as ExampleWalkthrough;

    expect(saveCompletedExample(localStorage, question, partialWalkthrough, "gemini", "example-1", 3_000)).toBe(false);
    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({
      id: "example-1",
      updatedAt: 2_000,
    });
  });
});
