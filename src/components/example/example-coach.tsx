"use client";

import { useMemo, useState } from "react";
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";
import type { ExampleAnswer, ExampleSection } from "@/src/ai/schemas";
import type { Question, QuestionMode } from "@/src/questions/types";

type ApiResponse<T> = { data: T; providerMode: ProviderMode; error?: string };

export function ExampleCoach({ questions }: { questions: Question[] }) {
  const [mode, setMode] = useState<QuestionMode>("ps");
  const eligible = useMemo(() => questions.filter((question) => question.mode === mode), [questions, mode]);
  const [selectedId, setSelectedId] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<Question>();
  const [sections, setSections] = useState<ExampleSection[]>([]);
  const [assumption, setAssumption] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [providerMode, setProviderMode] = useState<ProviderMode>("mock");

  const selected = eligible.find((item) => item.id === selectedId) ?? eligible[0];

  async function nextSection(changedAssumption?: string) {
    if (!activeQuestion) return;
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch("/api/example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "next",
          mode: activeQuestion.mode,
          question: activeQuestion.prompt,
          sectionIndex: sections.length,
          ...(changedAssumption ? { changedAssumption } : {}),
        }),
      });
      const result = (await response.json()) as ApiResponse<ExampleSection>;
      if (!response.ok) throw new Error(result.error || "The example could not continue.");
      setProviderMode(result.providerMode);
      setSections((current) => [...current, result.data]);
      setAssumption("");
      setAnswer("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The example could not continue.");
    } finally {
      setBusy(false);
    }
  }

  async function askQuestion() {
    const current = sections.at(-1);
    if (!activeQuestion || !current || !question.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch("/api/example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "question",
          mode: activeQuestion.mode,
          question: activeQuestion.prompt,
          currentSection: JSON.stringify(current),
          userQuestion: question,
        }),
      });
      const result = (await response.json()) as ApiResponse<ExampleAnswer>;
      if (!response.ok) throw new Error(result.error || "The coach could not answer.");
      setProviderMode(result.providerMode);
      setAnswer(result.data.answer);
      setQuestion("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The coach could not answer.");
    } finally {
      setBusy(false);
    }
  }

  if (!activeQuestion) {
    return (
      <main className="practice-page">
        <section className="setup-card example-setup">
          <p className="eyebrow">Learn by example</p>
          <h1>Watch a strong answer unfold one section at a time.</h1>
          <p>Pause, change an assumption, or ask why the Copilot made a choice.</p>
          <div className="mode-picker">
            {(["ps", "at"] as const).map((option) => (
              <button
                className={mode === option ? "mode-option mode-option--active" : "mode-option"}
                key={option}
                onClick={() => { setMode(option); setSelectedId(""); }}
              >
                <span className="mode-option__radio" />
                <span><strong>{option === "ps" ? "Product Sense" : "Analytical Thinking"}</strong></span>
              </button>
            ))}
          </div>
          <label className="question-select">
            Question
            <select value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value)}>
              {eligible.map((item) => <option key={item.id} value={item.id}>{item.prompt}</option>)}
            </select>
          </label>
          <button
            className="button button--primary"
            onClick={() => { setActiveQuestion(selected); setSections([]); }}
          >
            Start guided answer →
          </button>
        </section>
      </main>
    );
  }

  const current = sections.at(-1);
  return (
    <main className="example-page">
      <header className="example-header">
        <button className="back-link" onClick={() => setActiveQuestion(undefined)}>← Choose another question</button>
        <p className="eyebrow">{activeQuestion.mode === "ps" ? "Product Sense" : "Analytical Thinking"} example</p>
        <h1>{activeQuestion.prompt}</h1>
        <p className="mode-note"><span className="status-dot" />{providerModeLabel(providerMode)}</p>
      </header>

      <div className="example-sections">
        {sections.map((section, index) => (
          <article className="example-section" key={`${section.phase}-${index}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="eyebrow">{section.title}</p>
              <h2>{section.conclusion}</h2>
              {section.assumptions.length ? <DetailList title="Assumptions" items={section.assumptions} /> : null}
              {section.tradeoffs.length ? <DetailList title="Tradeoffs" items={section.tradeoffs} /> : null}
              <div className="rationale"><strong>Rationale</strong><p>{section.rationale}</p></div>
            </div>
          </article>
        ))}
      </div>

      {!current ? (
        <button className="button button--primary example-start" onClick={() => nextSection()} disabled={busy}>
          Show the opening section →
        </button>
      ) : (
        <section className="example-controls">
          <h2>Pause here</h2>
          <p>Continue when the reasoning feels clear, or challenge an assumption.</p>
          <div className="example-control-grid">
            {!current.isComplete ? (
              <button className="button button--primary" onClick={() => nextSection()} disabled={busy}>Continue →</button>
            ) : null}
            <div>
              <label>Change an assumption<input value={assumption} onChange={(event) => setAssumption(event.target.value)} placeholder="e.g. Focus on emerging markets" /></label>
              <button className="button button--ghost" onClick={() => nextSection(assumption)} disabled={!assumption.trim() || busy}>Apply and continue</button>
            </div>
            <div>
              <label>Ask the Copilot<input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Why choose this segment?" /></label>
              <button className="button button--ghost" onClick={askQuestion} disabled={!question.trim() || busy}>Ask why</button>
            </div>
          </div>
          {answer ? <div className="coach-answer"><strong>Copilot</strong><p>{answer}</p></div> : null}
        </section>
      )}
      {error ? <p className="inline-alert inline-alert--error" role="alert">{error}</p> : null}
    </main>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return <div className="detail-list"><strong>{title}</strong><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
}
