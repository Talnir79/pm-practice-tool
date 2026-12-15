"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_ANSWER_CHARS, MAX_TRANSCRIPT_MESSAGES } from "@/src/ai/limits";
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";
import type { Feedback, InterviewerTurn } from "@/src/ai/schemas";
import {
  appendCandidateTurn,
  appendInterviewerTurn,
  completeInterview,
  isInterviewWrappedUp,
  type InterviewSession,
} from "@/src/interview/session";
import { FeedbackScorecard } from "./feedback-scorecard";
import { questionLabel } from "./setup-panel";
import { saveCompletedPractice, savePracticeDraft } from "@/src/history/storage";
import { useSpeechRecognition } from "@/src/voice/use-speech-recognition";
import { useSpeechSynthesis } from "@/src/voice/use-speech-synthesis";

type ApiResult<T> = { data: T; providerMode: ProviderMode };
type ApiError = { error?: string; retryable?: boolean };

/** What the Retry button should redo: the opening question, the last answer, or the feedback. */
type FailedAction = "turn" | "answer" | "feedback";

class RequestError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

async function postJson<T>(url: string, body: unknown, fallback: string): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new RequestError("Couldn't reach the app server. Check that it's running, then retry.", true);
  }
  const result = (await response.json().catch(() => ({}))) as ApiResult<T> & ApiError;
  if (!response.ok) throw new RequestError(result.error || fallback, result.retryable ?? true);
  return result;
}

function transcriptOf(session: InterviewSession) {
  return session.messages.map(({ role, content }) => ({ role, content }));
}

export function InterviewRoom({
  initialSession,
  initialElapsedSeconds = 0,
  initialDraft = "",
  onSessionChange,
  onPracticeAnother,
}: {
  initialSession: InterviewSession;
  initialElapsedSeconds?: number;
  initialDraft?: string;
  onSessionChange: (session: InterviewSession) => void;
  onPracticeAnother: () => void;
}) {
  const [session, setSession] = useState(initialSession);
  const [draft, setDraft] = useState(initialDraft);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialElapsedSeconds);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean; action: FailedAction }>();
  const [providerMode, setProviderMode] = useState<ProviderMode>();
  const openingStarted = useRef(false);
  const exitRequested = useRef(false);
  const latestPractice = useRef({ session, draft, elapsedSeconds });
  const recognition = useSpeechRecognition(setDraft);
  const speech = useSpeechSynthesis();

  useEffect(() => {
    latestPractice.current = { session, draft, elapsedSeconds };
  }, [draft, elapsedSeconds, session]);

  const updateSession = useCallback(
    (next: InterviewSession) => {
      latestPractice.current = { ...latestPractice.current, session: next };
      setSession(next);
      onSessionChange(next);
    },
    [onSessionChange],
  );

  useEffect(() => {
    if (paused || session.status === "complete") return;
    const interval = window.setInterval(
      () => setElapsedSeconds((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(interval);
  }, [paused, session.status]);

  useEffect(() => {
    if (session.status === "active") {
      savePracticeDraft(window.localStorage, session, elapsedSeconds, draft);
    }
  }, [draft, elapsedSeconds, session]);

  useEffect(() => {
    function saveLatestPractice() {
      const latest = latestPractice.current;
      if (latest.session.status === "active") {
        savePracticeDraft(
          window.localStorage,
          latest.session,
          latest.elapsedSeconds,
          latest.draft,
        );
      }
    }

    window.addEventListener("pagehide", saveLatestPractice);
    return () => window.removeEventListener("pagehide", saveLatestPractice);
  }, []);

  const requestTurn = useCallback(
    async (nextSession: InterviewSession, action: FailedAction = "turn") => {
      setBusy(true);
      setError(undefined);
      try {
        const result = await postJson<InterviewerTurn>(
          "/api/interview",
          {
            mode: nextSession.mode,
            question: nextSession.question.prompt,
            transcript: transcriptOf(nextSession),
          },
          "The interviewer could not respond.",
        );
        setProviderMode(result.providerMode);
        updateSession(appendInterviewerTurn(nextSession, result.data));
        return true;
      } catch (requestError) {
        setError({
          message: requestError instanceof Error ? requestError.message : "The interviewer could not respond.",
          retryable: requestError instanceof RequestError ? requestError.retryable : true,
          action,
        });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [updateSession],
  );

  useEffect(() => {
    if (openingStarted.current || session.messages.length > 0) return;
    openingStarted.current = true;
    void requestTurn(session);
  }, [requestTurn, session]);

  const wrappedUp = isInterviewWrappedUp(session);
  // An answer adds one message and the interviewer's reply adds another.
  const atMessageLimit = session.messages.length + 2 > MAX_TRANSCRIPT_MESSAGES;
  const answerTooLong = draft.trim().length > MAX_ANSWER_CHARS;
  const canAnswer = !wrappedUp && !atMessageLimit;

  async function submitAnswer() {
    const answer = draft.trim();
    if (!answer || busy || !canAnswer) return;
    if (answer.length > MAX_ANSWER_CHARS) {
      setError({
        message: `That answer is longer than ${MAX_ANSWER_CHARS.toLocaleString("en-US")} characters. Shorten it and send again.`,
        retryable: false,
        action: "answer",
      });
      return;
    }
    const before = session;
    const answered = appendCandidateTurn(session, answer);
    setDraft("");
    updateSession(answered);
    const ok = await requestTurn(answered, "answer");
    if (!ok) {
      // Take the answer back out of the transcript and return it to the text box,
      // so the user can retry or edit it instead of being stuck with a failed turn.
      updateSession(before);
      setDraft((current) => (current.trim() ? `${answer}\n\n${current}` : answer));
    }
  }

  async function finishInterview() {
    setBusy(true);
    setError(undefined);
    try {
      const result = await postJson<Feedback>(
        "/api/feedback",
        {
          mode: session.mode,
          question: session.question.prompt,
          transcript: transcriptOf(session),
        },
        "Feedback could not be generated.",
      );
      if (exitRequested.current) return;
      setProviderMode(result.providerMode);
      const completed = completeInterview(session, result.data, elapsedSeconds);
      updateSession(completed);
      if (typeof window !== "undefined") saveCompletedPractice(window.localStorage, completed);
    } catch (requestError) {
      setError({
        message: requestError instanceof Error ? requestError.message : "Feedback could not be generated.",
        retryable: requestError instanceof RequestError ? requestError.retryable : true,
        action: "feedback",
      });
    } finally {
      setBusy(false);
    }
  }

  function retryFailedAction() {
    if (!error) return;
    if (error.action === "feedback") void finishInterview();
    else if (error.action === "answer") void submitAnswer();
    else void requestTurn(session);
  }

  function saveAndExit() {
    exitRequested.current = true;
    savePracticeDraft(window.localStorage, session, elapsedSeconds, draft);
    onPracticeAnother();
  }

  if (session.status === "complete" && session.feedback) {
    return (
      <main className="practice-page practice-page--feedback">
        <FeedbackScorecard feedback={session.feedback} />
        <button className="button button--primary practice-again" onClick={onPracticeAnother}>
          Practice another question
        </button>
      </main>
    );
  }

  return (
    <main className="interview-layout">
      <aside className="interview-rail">
        <button className="back-link" onClick={saveAndExit}>← Save &amp; exit</button>
        <div className="timer-card">
          <span>Time</span>
          <strong>{formatTime(elapsedSeconds)}</strong>
          <div>
            <button onClick={() => setPaused((value) => !value)}>{paused ? "Resume" : "Pause"}</button>
            <button onClick={() => setElapsedSeconds(0)}>Reset</button>
          </div>
        </div>
        <div className="progress-card">
          <span>Where you are</span>
          <strong>{session.currentPhase === "opening" ? "Getting started" : wrappedUp ? "Wrapped up" : titleCase(session.currentPhase)}</strong>
          <ol className="phase-list" aria-label="Interview sections">
            {phasesFor(session.mode).map((phase) => {
              const state = phaseState(phase.id, session, wrappedUp);
              return (
                <li className={`phase-list__item phase-list__item--${state}`} key={phase.id}>
                  {phase.label}
                </li>
              );
            })}
          </ol>
        </div>
        <div className="mode-note">
          <span className="status-dot" />
          {providerModeLabel(providerMode)}
        </div>
      </aside>

      <section className="interview-room">
        <header className="question-header">
          <div>
            <p className="eyebrow">{session.mode === "ps" ? "Product Sense" : "Analytical Thinking"}</p>
            <h1>{session.question.prompt}</h1>
            <span>{questionLabel(session.question)}</span>
          </div>
          <button
            className="icon-button"
            aria-label="Read question aloud"
            onClick={() =>
              speech.speaking
                ? speech.stop()
                : speech.speak(session.question.prompt)
            }
            disabled={!speech.supported}
            type="button"
          >
            {speech.speaking ? "Stop" : "Read aloud"}
          </button>
        </header>

        <div className="conversation" aria-live="polite">
          {session.messages.map((message) => (
            <article className={`message message--${message.role}`} key={message.id}>
              <span className="message__speaker">{message.role === "interviewer" ? "Interviewer" : "You"}</span>
              <p>{message.content}</p>
            </article>
          ))}
          {busy ? <p className="thinking"><span /><span /><span /> Interviewer is thinking…</p> : null}
        </div>

        {error ? (
          <div className="inline-alert inline-alert--error" role="alert">
            <span>{error.message}</span>
            {error.retryable ? (
              <button onClick={retryFailedAction} disabled={busy}>Retry</button>
            ) : null}
          </div>
        ) : null}

        {!canAnswer ? (
          <div className="answer-composer wrap-up" role="status">
            <p>
              {wrappedUp
                ? "The interviewer has wrapped up. Get your feedback when you're ready."
                : `This interview has reached the ${MAX_TRANSCRIPT_MESSAGES}-message limit. End it to get your feedback.`}
            </p>
            <div className="composer-actions">
              <span />
              <button className="button button--primary" onClick={finishInterview} disabled={busy}>
                Get my feedback
              </button>
            </div>
          </div>
        ) : (
        <div className="answer-composer">
          <label htmlFor="candidate-answer">Your answer</label>
          <textarea
            id="candidate-answer"
            placeholder="Think out loud. Structure beats speed."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void submitAnswer();
            }}
          />
          <div className="composer-actions">
            <div className="voice-controls">
              {recognition.supported ? (
                <button
                  className={recognition.status === "listening" ? "mic-button mic-button--active" : "mic-button"}
                  onClick={() =>
                    recognition.status === "listening"
                      ? recognition.stop()
                      : recognition.start(draft)
                  }
                  type="button"
                >
                  <span aria-hidden="true" />
                  {recognition.status === "listening" ? "Stop listening" : "Answer by voice"}
                </button>
              ) : (
                <span>Voice isn’t available in this browser.</span>
              )}
              <span className="kbd-hint"><kbd>⌘</kbd><kbd>Enter</kbd> to send</span>
            </div>
            <div>
              <button className="button button--ghost" onClick={finishInterview} disabled={busy || session.messages.length === 0}>
                End interview
              </button>
              <button className="button button--primary" onClick={submitAnswer} disabled={busy || !draft.trim() || answerTooLong}>
                Send answer
              </button>
            </div>
          </div>
          {draft.length > MAX_ANSWER_CHARS * 0.8 ? (
            <p className={answerTooLong ? "voice-error" : "char-count"} role="status">
              {draft.trim().length.toLocaleString("en-US")} / {MAX_ANSWER_CHARS.toLocaleString("en-US")} characters
              {answerTooLong ? ". Shorten your answer to send it." : ""}
            </p>
          ) : null}
          {recognition.error ? <p className="voice-error" role="status">{recognition.error}</p> : null}
        </div>
        )}
      </section>
    </main>
  );
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function titleCase(value: string) {
  return value.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const PHASES: Record<InterviewSession["mode"], { id: string; label: string; aliases?: string[] }[]> = {
  ps: [
    { id: "assumptions", label: "Assumptions" },
    { id: "motivation", label: "Goal" },
    { id: "segmentation", label: "Users" },
    { id: "problem", label: "Problems" },
    { id: "solution", label: "Solutions" },
    { id: "v1", label: "First version" },
  ],
  at: [
    { id: "framing", label: "Framing" },
    { id: "ecosystem", label: "Ecosystem" },
    { id: "metrics", label: "Metrics", aliases: ["north-star", "metric-tree"] },
    { id: "logic", label: "Logic" },
    { id: "tradeoffs", label: "Tradeoffs" },
    { id: "recommendation", label: "Decision" },
  ],
};

function phasesFor(mode: InterviewSession["mode"]) {
  return PHASES[mode] ?? [];
}

/** Marks a section as done, current, or still ahead, based on the phases the interviewer has visited. */
function phaseState(id: string, session: InterviewSession, wrappedUp: boolean) {
  const phases = phasesFor(session.mode);
  const indexOf = (phase: string) =>
    phases.findIndex((item) => item.id === phase || item.aliases?.includes(phase));
  const current = indexOf(session.currentPhase);
  const visited = session.messages
    .map((message) => indexOf(message.phase ?? ""))
    .filter((index) => index >= 0);
  const furthest = Math.max(current, ...visited, -1);
  const own = indexOf(id);
  if (wrappedUp || session.status === "complete") return "done";
  if (own === current) return "current";
  return own < furthest || (current >= 0 && own < current) ? "done" : "ahead";
}
