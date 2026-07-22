import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInterviewSession, type InterviewSession } from "@/src/interview/session";
import { loadHistory, savePracticeDraft } from "@/src/history/storage";
import type { Question, QuestionMode } from "@/src/questions/types";
import { PracticeExperience } from "./practice-experience";

const question: Question = {
  id: "ps-1",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  sourceUrl: "https://example.test/questions",
};

const categories: Record<QuestionMode, string[]> = {
  ps: [question.category],
  at: [],
};

function activeSession(): InterviewSession {
  return {
    ...createInterviewSession(question, "session-1", 1_000),
    messages: [{ id: "interviewer-1", role: "interviewer", content: "Where would you start?" }],
    progress: 20,
    currentPhase: "assumptions",
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
  window.history.replaceState({}, "", "/practice");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PracticeExperience", () => {
  it("loads an in-progress practice from the resume query", async () => {
    savePracticeDraft(localStorage, activeSession(), 125, "my unfinished answer");
    window.history.replaceState({}, "", "/practice?resume=session-1");

    render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);

    expect(await screen.findByRole("heading", { name: question.prompt })).toBeInTheDocument();
    expect(screen.getByDisplayValue("my unfinished answer")).toBeInTheDocument();
    expect(screen.getByText("02:05")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("falls back to setup for a missing resume id", () => {
    window.history.replaceState({}, "", "/practice?resume=missing");

    render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);

    expect(screen.getByRole("button", { name: /start interview/i })).toBeInTheDocument();
  });

  it("does not request a duplicate opening turn when resuming existing messages", async () => {
    savePracticeDraft(localStorage, activeSession(), 125, "my unfinished answer");
    window.history.replaceState({}, "", "/practice?resume=session-1");

    render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);

    await screen.findByRole("heading", { name: question.prompt });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("starts a practice interview with a typed custom question in the selected mode", async () => {
    const user = userEvent.setup();
    render(
      <PracticeExperience
        questions={[question]}
        categories={categories}
        companies={[]}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /Analytical Thinking/ }),
    );
    await user.click(screen.getByRole("button", { name: "Write your own" }));
    const start = screen.getByRole("button", { name: /start interview/i });
    expect(start).toBeDisabled();

    await user.type(
      screen.getByRole("textbox", { name: "Your question" }),
      "  Improve a city bus app  ",
    );
    expect(start).toBeEnabled();
    await user.click(start);

    expect(
      screen.getByRole("heading", { name: "Improve a city bus app" }),
    ).toBeInTheDocument();
    expect(loadHistory(localStorage)[0]).toMatchObject({
      activityType: "practice",
      status: "in-progress",
      mode: "at",
      question: {
        prompt: "Improve a city bus app",
        category: "Custom question",
        mode: "at",
      },
    });
  });

  it("keeps the existing question-bank start path", async () => {
    const user = userEvent.setup();
    render(
      <PracticeExperience
        questions={[question]}
        categories={categories}
        companies={[]}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Question bank" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Category")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /start interview/i }));

    expect(
      screen.getByRole("heading", { name: question.prompt }),
    ).toBeInTheDocument();
  });

  it("preserves custom text while switching question sources", async () => {
    const user = userEvent.setup();
    render(
      <PracticeExperience
        questions={[question]}
        categories={categories}
        companies={[]}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Write your own" }));
    await user.type(
      screen.getByRole("textbox", { name: "Your question" }),
      "Improve airport pickup",
    );
    await user.click(screen.getByRole("button", { name: "Question bank" }));
    expect(screen.getByLabelText("Category")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Write your own" }));

    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue(
      "Improve airport pickup",
    );
  });
});
