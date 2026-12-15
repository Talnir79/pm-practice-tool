"use client";

import { useEffect, useMemo, useState } from "react";
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";
import type { ExampleWalkthrough } from "@/src/ai/schemas";
import {
  CustomQuestionField,
  QuestionSourcePicker,
} from "@/src/components/question-source-controls";
import { saveCompletedExample } from "@/src/history/storage";
import {
  createCustomQuestion,
  isValidCustomQuestion,
  type QuestionSource,
} from "@/src/questions/custom";
import type { Question, QuestionMode } from "@/src/questions/types";

type ExampleErrorKind =
  | "validation"
  | "generic"
  | "overloaded"
  | "quota"
  | "daily-quota"
  | "free-tier-unavailable";

type ApiResponse<T> = {
  data?: T;
  providerMode?: ProviderMode;
  error?: string;
  errorKind?: ExampleErrorKind;
  retryable?: boolean;
  retryAt?: number;
};

interface ExampleErrorState {
  message: string;
  kind: ExampleErrorKind;
  retryable: boolean;
  retryAt?: number;
}

export function formatRetryDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safeSeconds / 86_400);
  const hours = Math.floor((safeSeconds % 86_400) / 3_600);
  const minutes = Math.floor((safeSeconds % 3_600) / 60);
  const seconds = safeSeconds % 60;
  const units = [
    [days, "day"],
    [hours, "hour"],
    [minutes, "minute"],
    [seconds, "second"],
  ] as const;
  const firstVisibleUnit = units.findIndex(([value]) => value > 0);

  return units
    .slice(firstVisibleUnit < 0 ? 3 : firstVisibleUnit)
    .map(([value, label]) => `${value} ${label}${value === 1 ? "" : "s"}`)
    .join(", ");
}

function errorHeading(kind: ExampleErrorKind) {
  if (kind === "daily-quota") return "Free quota used for today";
  if (kind === "overloaded") return "Gemini is busy";
  return "Gemini could not respond";
}

export function ExampleCoach({ questions }: { questions: Question[] }) {
  const [mode, setMode] = useState<QuestionMode>("ps");
  const [questionSource, setQuestionSource] = useState<QuestionSource>("bank");
  const [customQuestion, setCustomQuestion] = useState("");
  const eligible = useMemo(() => questions.filter((question) => question.mode === mode), [questions, mode]);
  const [selectedId, setSelectedId] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<Question>();
  const [walkthrough, setWalkthrough] = useState<ExampleWalkthrough>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ExampleErrorState>();
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [providerMode, setProviderMode] = useState<ProviderMode>();

  const selected = eligible.find((item) => item.id === selectedId) ?? eligible[0];
  const customQuestionValid = isValidCustomQuestion(customQuestion);
  const startDisabled =
    questionSource === "custom" ? !customQuestionValid : !selected;

  useEffect(() => {
    const retryAt = error?.retryAt;
    if (!retryAt || remainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds(Math.max(0, Math.ceil((retryAt - Date.now()) / 1_000)));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [error?.retryAt, remainingSeconds]);

  async function generateWalkthrough(target: Question) {
    setBusy(true);
    setError(undefined);
    setRemainingSeconds(0);
    try {
      const response = await fetch("/api/example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          mode: target.mode,
          question: target.prompt,
        }),
      });
      const result = (await response.json()) as ApiResponse<ExampleWalkthrough>;
      if (!response.ok || !result.data) {
        const retryAt = typeof result.retryAt === "number" ? result.retryAt : undefined;
        setError({
          message: result.error || "Gemini could not generate this answer. Please try again.",
          kind: result.errorKind || "generic",
          retryable: result.retryable ?? true,
          ...(retryAt ? { retryAt } : {}),
        });
        setRemainingSeconds(retryAt ? Math.max(0, Math.ceil((retryAt - Date.now()) / 1_000)) : 0);
        return;
      }
      setProviderMode(result.providerMode);
      setWalkthrough(result.data);
      saveCompletedExample(window.localStorage, target, result.data, result.providerMode);
    } catch {
      setError({
        message: "Gemini could not generate this answer. Please check your connection and try again.",
        kind: "generic",
        retryable: true,
      });
    } finally {
      setBusy(false);
    }
  }

  function startWalkthrough() {
    const target =
      questionSource === "custom"
        ? createCustomQuestion(mode, customQuestion)
        : selected;
    if (!target) return;
    setActiveQuestion(target);
    setWalkthrough(undefined);
    setProviderMode(undefined);
    void generateWalkthrough(target);
  }

  function chooseAnotherQuestion() {
    setActiveQuestion(undefined);
    setWalkthrough(undefined);
    setError(undefined);
    setRemainingSeconds(0);
    setProviderMode(undefined);
  }

  if (!activeQuestion) {
    return (
      <main className="practice-page">
        <section className="setup-card example-setup">
          <p className="kicker">Model answers</p>
          <h1>Study a strong answer</h1>
          <p>Pick a question and read a full answer in seven parts, with the reasoning behind each call.</p>
          <div className="mode-picker">
            {(["ps", "at"] as const).map((option) => (
              <button
                aria-pressed={mode === option}
                className={mode === option ? "mode-option mode-option--active" : "mode-option"}
                key={option}
                onClick={() => { setMode(option); setSelectedId(""); }}
                type="button"
              >
                <span className="mode-option__radio" aria-hidden="true" />
                <span><strong>{option === "ps" ? "Product Sense" : "Analytical Thinking"}</strong></span>
              </button>
            ))}
          </div>
          <QuestionSourcePicker
            value={questionSource}
            onChange={setQuestionSource}
          />
          {questionSource === "bank" ? (
            <label className="question-select">
              Question
              <select value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value)}>
                {eligible.map((item) => <option key={item.id} value={item.id}>{item.prompt}</option>)}
              </select>
            </label>
          ) : (
            <CustomQuestionField
              value={customQuestion}
              onChange={setCustomQuestion}
            />
          )}
          <button
            className="button button--primary"
            disabled={startDisabled}
            onClick={startWalkthrough}
          >
            Start guided answer
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="example-page">
      <header className="example-header">
        <button className="back-link" onClick={chooseAnotherQuestion}>← Choose another question</button>
        <p className="eyebrow">{activeQuestion.mode === "ps" ? "Product Sense" : "Analytical Thinking"} example</p>
        <h1>{activeQuestion.prompt}</h1>
        <p className="mode-note"><span className="status-dot" />{providerModeLabel(providerMode)}</p>
      </header>

      {busy ? (
        <section className="example-loading" aria-live="polite">
          <span className="status-dot" />
          <div>
            <h2>Generating your complete answer…</h2>
            <p>This takes about half a minute. All seven parts are written together so they agree with each other.</p>
          </div>
        </section>
      ) : null}

      {walkthrough ? (
        <div className="example-sections">
          {walkthrough.sections.map((section, index) => (
            <article className="example-section" key={`${section.phase}-${index}`}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <p className="eyebrow">{section.title}</p>
                <h2>{section.conclusion}</h2>
                <div className="example-answer"><strong>Model answer</strong><p>{section.sectionAnswer}</p></div>
                {section.assumptions.length ? <DetailList title="Assumptions" items={section.assumptions} /> : null}
                {section.decisionCriteria.length ? <DetailList title="Decision criteria" items={section.decisionCriteria} /> : null}
                {section.tradeoffs.length ? <DetailList title="Tradeoffs" items={section.tradeoffs} /> : null}
                <div className="rationale"><strong>Rationale</strong><p>{section.rationale}</p></div>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {error ? (
        <section className="example-error" role="alert">
          <div>
            <p className="eyebrow">Answer not generated</p>
            <h2>{errorHeading(error.kind)}</h2>
            <p>{error.message}</p>
            {remainingSeconds > 0 ? <strong>Try again in {formatRetryDuration(remainingSeconds)}</strong> : null}
          </div>
          {error.retryable ? (
            <button
              className="button button--primary"
              disabled={busy || remainingSeconds > 0}
              onClick={() => void generateWalkthrough(activeQuestion)}
            >
              Regenerate answer
            </button>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return <div className="detail-list"><strong>{title}</strong><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
}
