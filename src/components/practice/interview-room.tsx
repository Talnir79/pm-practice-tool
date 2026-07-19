"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";
import type { Feedback, InterviewerTurn } from "@/src/ai/schemas";
import {
  appendCandidateTurn,
  appendInterviewerTurn,
  completeInterview,
  type InterviewSession,
} from "@/src/interview/session";
import { FeedbackScorecard } from "./feedback-scorecard";
import { questionLabel } from "./setup-panel";
import { saveCompletedPractice, savePracticeDraft } from "@/src/history/storage";
import { useSpeechRecognition } from "@/src/voice/use-speech-recognition";
import { useSpeechSynthesis } from "@/src/voice/use-speech-synthesis";

type ApiResult<T> = { data: T; providerMode: ProviderMode };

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
  const [error, setError] = useState<string>();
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
    async (nextSession: InterviewSession) => {
      setBusy(true);
      setError(undefined);
      try {
        const response = await fetch("/api/interview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: nextSession.mode,
            question: nextSession.question.prompt,
            transcript: nextSession.messages.map(({ role, content }) => ({ role, content })),
          }),
        });
        const result = (await response.json()) as ApiResult<InterviewerTurn> & { error?: string };
        if (!response.ok) throw new Error(result.error || "The interviewer could not respond.");
        setProviderMode(result.providerMode);
        updateSession(appendInterviewerTurn(nextSession, result.data));
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "The interviewer could not respond.");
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

  async function submitAnswer() {
    if (!draft.trim() || busy) return;
    const answered = appendCandidateTurn(session, draft);
    setDraft("");
    updateSession(answered);
    await requestTurn(answered);
  }

  async function finishInterview() {
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: session.mode,
          question: session.question.prompt,
          transcript: session.messages.map(({ role, content }) => ({ role, content })),
        }),
      });
      const result = (await response.json()) as ApiResult<Feedback> & { error?: string };
      if (!response.ok) throw new Error(result.error || "Feedback could not be generated.");
      if (exitRequested.current) return;
      setProviderMode(result.providerMode);
      const completed = completeInterview(session, result.data, elapsedSeconds);
      updateSession(completed);
      if (typeof window !== "undefined") saveCompletedPractice(window.localStorage, completed);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Feedback could not be generated.");
    } finally {
      setBusy(false);
    }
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
          Practice another question <span aria-hidden="true">→</span>
        </button>
      </main>
    );
  }

  return (
    <main className="interview-layout">
      <aside className="interview-rail">
        <button className="back-link" onClick={saveAndExit}>← Save &amp; exit</button>
        <div className="timer-card">
          <span>Elapsed time</span>
          <strong>{formatTime(elapsedSeconds)}</strong>
          <div>
            <button onClick={() => setPaused((value) => !value)}>{paused ? "Resume" : "Pause"}</button>
            <button onClick={() => setElapsedSeconds(0)}>Reset</button>
          </div>
        </div>
        <div className="progress-card">
          <span>Current section</span>
          <strong>{session.currentPhase === "opening" ? "Getting ready" : titleCase(session.currentPhase)}</strong>
          <div className="progress-track"><span style={{ width: `${session.progress}%` }} /></div>
          <small>{session.progress}% complete</small>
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
            {speech.speaking ? "■" : "◖"}
          </button>
        </header>

        <div className="conversation" aria-live="polite">
          {session.messages.map((message) => (
            <article className={`message message--${message.role}`} key={message.id}>
              <div className="message__avatar" aria-hidden="true">{message.role === "interviewer" ? "AI" : "You"}</div>
              <div>
                <span>{message.role === "interviewer" ? "Interviewer" : "Your answer"}</span>
                <p>{message.content}</p>
              </div>
            </article>
          ))}
          {busy ? <p className="thinking"><span /> Interviewer is thinking…</p> : null}
        </div>

        {error ? (
          <div className="inline-alert inline-alert--error" role="alert">
            <span>{error}</span>
            <button onClick={() => requestTurn(session)}>Retry</button>
          </div>
        ) : null}

        <div className="answer-composer">
          <label htmlFor="candidate-answer">Your answer</label>
          <textarea
            id="candidate-answer"
            placeholder="Type your answer here, or use the microphone…"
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
                  <span aria-hidden="true">●</span>
                  {recognition.status === "listening" ? "Stop listening" : "Answer by voice"}
                </button>
              ) : (
                <span>Voice isn’t supported here — typing works.</span>
              )}
              <span>⌘ + Enter to send</span>
            </div>
            <div>
              <button className="button button--ghost" onClick={finishInterview} disabled={busy || session.messages.length === 0}>
                End interview
              </button>
              <button className="button button--primary" onClick={submitAnswer} disabled={busy || !draft.trim()}>
                Send answer <span aria-hidden="true">↑</span>
              </button>
            </div>
          </div>
          {recognition.error ? <p className="voice-error" role="status">{recognition.error}</p> : null}
        </div>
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
