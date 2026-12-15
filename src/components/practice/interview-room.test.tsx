import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ANSWER_CHARS, MAX_TRANSCRIPT_MESSAGES } from "@/src/ai/limits";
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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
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

function renderRoom({
  initialElapsedSeconds = 0,
  initialDraft = "",
  initialSession = activeSession(),
}: { initialElapsedSeconds?: number; initialDraft?: string; initialSession?: InterviewSession } = {}) {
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

  it("retries the feedback request, not a new interviewer turn, after feedback fails", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: "Gemini is busy.", retryable: true }, 503))
      .mockResolvedValueOnce(jsonResponse({ data: feedback, providerMode: "gemini" }));
    renderRoom();

    await user.click(screen.getByRole("button", { name: /end interview/i }));
    await user.click(await screen.findByRole("button", { name: /retry/i }));
    await screen.findByRole("button", { name: /practice another question/i });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/feedback", "/api/feedback"]);
  });

  it("puts a failed answer back in the text box instead of leaving the interview stuck", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ error: "The interviewer could not continue this turn.", retryable: true }, 502),
    );
    renderRoom({ initialDraft: "My answer" });

    await user.click(screen.getByRole("button", { name: /send answer/i }));
    await screen.findByRole("alert");

    expect(screen.getByLabelText("Your answer")).toHaveValue("My answer");
    expect(screen.queryByText("My answer", { selector: "p" })).not.toBeInTheDocument();
  });

  it("hides Retry when the server says retrying cannot help", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ error: "Gemini isn't set up yet.", retryable: false }, 500),
    );
    renderRoom({ initialDraft: "My answer" });

    await user.click(screen.getByRole("button", { name: /send answer/i }));

    expect(await screen.findByText("Gemini isn't set up yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /retry/i })).not.toBeInTheDocument();
  });

  it("blocks sending an answer that is over the length limit", () => {
    renderRoom({ initialDraft: "a".repeat(MAX_ANSWER_CHARS + 1) });

    expect(screen.getByRole("button", { name: /send answer/i })).toBeDisabled();
    expect(screen.getByText(/shorten your answer/i)).toBeInTheDocument();
  });

  it("offers feedback once the interviewer wraps up", () => {
    renderRoom({ initialSession: { ...activeSession(), currentPhase: "complete", progress: 100 } });

    expect(screen.queryByLabelText("Your answer")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /get my feedback/i })).toBeEnabled();
  });

  it("asks for feedback instead of answers at the message limit", () => {
    const messages = Array.from({ length: MAX_TRANSCRIPT_MESSAGES - 1 }, (_, index) => ({
      id: `m-${index}`,
      role: index % 2 === 0 ? ("interviewer" as const) : ("candidate" as const),
      content: "ok",
    }));
    renderRoom({ initialSession: { ...activeSession(), messages } });

    expect(screen.getByText(/message limit/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /get my feedback/i })).toBeEnabled();
  });
});
