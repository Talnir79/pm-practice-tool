import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Feedback } from "@/src/ai/schemas";
import { createInterviewSession, type InterviewSession } from "@/src/interview/session";
import { HISTORY_KEY, loadHistory, loadPracticeDraft } from "@/src/history/storage";
import type { Question } from "@/src/questions/types";
import { InterviewRoom } from "./interview-room";

const question: Question = {
  id: "ps-1",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  sourceUrl: "https://example.test/questions",
};

const feedback: Feedback = {
  overallScore: 4,
  dimensions: [{ id: "problem", label: "Problem", score: 4, observation: "Clear problem choice." }],
  whatWorked: ["Made a clear decision."],
  whatToImprove: ["Use more evidence."],
  nextActions: ["Practice prioritization.", "Define a v1."],
};

const onPracticeAnother = vi.fn();

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

function activeSession(): InterviewSession {
  return {
    ...createInterviewSession(question, "session-1", 1_000),
    messages: [{ id: "interviewer-1", role: "interviewer", content: "Where would you start?" }],
    progress: 20,
    currentPhase: "assumptions",
  };
}

function renderRoom({ initialElapsedSeconds = 0, initialDraft = "" } = {}) {
  const initialSession = activeSession();
  return render(
    <InterviewRoom
      initialSession={initialSession}
      initialElapsedSeconds={initialElapsedSeconds}
      initialDraft={initialDraft}
      onSessionChange={vi.fn()}
      onPracticeAnother={onPracticeAnother}
    />,
  );
}

beforeEach(() => {
  localStorage.clear();
  onPracticeAnother.mockReset();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("InterviewRoom", () => {
  it("autosaves elapsed time and unsent text", async () => {
    vi.useFakeTimers();
    renderRoom({ initialElapsedSeconds: 40, initialDraft: "" });

    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "draft text" } });
    await act(async () => vi.advanceTimersByTimeAsync(1_000));

    expect(loadPracticeDraft(localStorage, "session-1")).toMatchObject({
      elapsedSeconds: 41,
      draftAnswer: "draft text",
    });
  });

  it("saves and exits without deleting the draft", async () => {
    const user = userEvent.setup();
    renderRoom({ initialElapsedSeconds: 20, initialDraft: "partial" });

    await user.click(screen.getByRole("button", { name: /save & exit/i }));

    expect(loadPracticeDraft(localStorage, "session-1")).toBeDefined();
    expect(onPracticeAnother).toHaveBeenCalled();
  });

  it("replaces the draft with one completed activity after feedback", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ data: feedback, providerMode: "gemini" }));
    renderRoom({ initialElapsedSeconds: 20, initialDraft: "partial" });

    await user.click(screen.getByRole("button", { name: /end interview/i }));
    await screen.findByRole("button", { name: /practice another question/i });

    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({
      id: "session-1",
      activityType: "practice",
      status: "complete",
    });
  });

  it("keeps the completed activity when pagehide fires at the completion boundary", async () => {
    const user = userEvent.setup();
    const originalSetItem = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    setItem.mockImplementation(function (key, value) {
      originalSetItem.call(this, key, value);
      if (key === HISTORY_KEY && value.includes('"status":"complete"')) {
        window.dispatchEvent(new Event("pagehide"));
      }
    });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ data: feedback, providerMode: "gemini" }));
    renderRoom({ initialElapsedSeconds: 20, initialDraft: "partial" });

    await user.click(screen.getByRole("button", { name: /end interview/i }));
    await screen.findByRole("button", { name: /practice another question/i });

    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({
      id: "session-1",
      activityType: "practice",
      status: "complete",
    });
  });

  it("keeps an exited practice resumable when pending feedback resolves later", async () => {
    const user = userEvent.setup();
    const feedbackRequest = deferred<Response>();
    vi.mocked(fetch).mockReturnValue(feedbackRequest.promise);
    renderRoom({ initialElapsedSeconds: 20, initialDraft: "partial" });

    await user.click(screen.getByRole("button", { name: /end interview/i }));
    await user.click(screen.getByRole("button", { name: /save & exit/i }));
    expect(loadPracticeDraft(localStorage, "session-1")).toBeDefined();

    await act(async () => {
      feedbackRequest.resolve(jsonResponse({ data: feedback, providerMode: "gemini" }));
      await feedbackRequest.promise;
      await Promise.resolve();
    });

    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({
      id: "session-1",
      activityType: "practice",
      status: "in-progress",
    });
  });
});
