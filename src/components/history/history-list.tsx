"use client";

import { useEffect, useState } from "react";
import {
  clearHistory,
  deleteHistoryEntry,
  loadHistory,
  type CompletedExampleActivity,
  type CompletedPracticeActivity,
  type HistoryActivity,
  type PracticeDraftActivity,
} from "@/src/history/storage";

export function HistoryList() {
  const [items, setItems] = useState<HistoryActivity[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setItems(loadHistory(window.localStorage)), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const selected = items.find((item) => item.id === selectedId) ?? items[0];

  function clear() {
    if (!clearHistory(window.localStorage)) return;
    setItems([]);
    setSelectedId(undefined);
    setConfirmingClear(false);
    setConfirmingDelete(false);
  }

  function deleteSelected() {
    if (!selected || !deleteHistoryEntry(window.localStorage, selected.id)) return;

    const remaining = items.filter((item) => item.id !== selected.id);
    setItems(remaining);
    setSelectedId(remaining[0]?.id);
    setConfirmingDelete(false);
  }

  return (
    <main className="history-page">
      <header className="page-heading">
        <div><p className="eyebrow">Local activity log</p><h1>Your interview history</h1><p>Stored only in this browser.</p></div>
        {items.length ? (
          confirmingClear ? (
            <div className="clear-confirm"><span>Clear all local activity?</span><button onClick={clear}>Yes, clear</button><button onClick={() => setConfirmingClear(false)}>Cancel</button></div>
          ) : <button className="button button--ghost" onClick={() => setConfirmingClear(true)}>Clear history</button>
        ) : null}
      </header>

      {items.length === 0 ? (
        <section className="empty-state"><span aria-hidden="true">◎</span><h2>No saved activities yet</h2><p>Saved practices and Learn by Example walkthroughs will appear here.</p><div className="empty-state__actions"><a className="button button--primary" href="/practice">Practice interview →</a><a className="button button--ghost" href="/example">Learn by Example →</a></div></section>
      ) : selected ? (
        <div className="history-layout">
          <div className="history-list">
            {items.map((item) => (
              <button className={selected.id === item.id ? "history-card history-card--active" : "history-card"} key={item.id} onClick={() => { setSelectedId(item.id); setConfirmingDelete(false); }}>
                <ActivityBadge item={item} />
                <span className="history-card__mode">{modeLabel(item.mode)}</span>
                <strong>{item.question.prompt}</strong>
                <small>{activityMetadata(item)}</small>
              </button>
            ))}
          </div>
          <div className="history-detail-panel">
            <HistoryDetail item={selected} />
            <footer className="history-detail-actions">
              {confirmingDelete ? (
                <div className="delete-confirm"><span>Delete this saved activity?</span><button onClick={deleteSelected}>Yes, delete</button><button onClick={() => setConfirmingDelete(false)}>Cancel</button></div>
              ) : <button className="history-delete" onClick={() => setConfirmingDelete(true)}>Delete activity</button>}
            </footer>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function ActivityBadge({ item }: { item: HistoryActivity }) {
  return <span className={`activity-badge activity-badge--${item.activityType}-${item.status}`}>{activityLabel(item)}</span>;
}

function activityLabel(item: HistoryActivity) {
  if (item.activityType === "example") return "Learn by Example";
  return item.status === "in-progress" ? "Practice · In progress" : "Practice · Complete";
}

function activityMetadata(item: HistoryActivity) {
  const date = new Date(item.updatedAt).toLocaleDateString();
  if (item.activityType === "example") return `${date} · 7 sections saved`;
  if (item.status === "in-progress") return `${date} · ${item.progress}% complete · ${Math.round(item.elapsedSeconds / 60)} min`;
  return `${date} · ${Math.round(item.elapsedSeconds / 60)} min · ${item.feedback.overallScore}/5`;
}

function HistoryDetail({ item }: { item: HistoryActivity }) {
  if (item.activityType === "example") return <ExampleHistoryDetail item={item} />;
  if (item.status === "in-progress") return <PracticeDraftDetail item={item} />;
  return <CompletedPracticeDetail item={item} />;
}

function PracticeDraftDetail({ item }: { item: PracticeDraftActivity }) {
  return (
    <section className="history-detail">
      <p className="eyebrow">Saved practice</p><h2>{item.question.prompt}</h2>
      <div className="history-progress"><strong>{item.progress}% complete</strong><span>{item.currentPhase}</span></div>
      <p className="history-detail__copy">{formatElapsedTime(item.elapsedSeconds)} elapsed</p>
      <p className="history-detail__copy">Your draft and interview progress are saved on this device.</p>
      <h3>Transcript</h3>
      <div className="history-transcript">
        {item.messages.length ? item.messages.map((message) => (
          <p key={message.id}><strong>{message.role === "candidate" ? "You" : "Interviewer"}</strong>{message.content}</p>
        )) : <p>No conversation yet.</p>}
      </div>
      <a className="button button--primary resume-practice" href={`/practice?resume=${encodeURIComponent(item.id)}`}>Resume practice →</a>
    </section>
  );
}

function CompletedPracticeDetail({ item }: { item: CompletedPracticeActivity }) {
  return (
    <section className="history-detail">
      <p className="eyebrow">Session scorecard</p><h2>{item.question.prompt}</h2>
      <div className="history-score"><strong>{item.feedback.overallScore}/5</strong><span>Overall</span></div>
      <div className="mini-dimensions">{item.feedback.dimensions.map((dimension) => <div key={dimension.id}><span>{dimension.label}</span><strong>{dimension.score}/5</strong></div>)}</div>
      <h3>Transcript</h3>
      <div className="history-transcript">{item.messages.map((message) => <p key={message.id}><strong>{message.role === "candidate" ? "You" : "Interviewer"}</strong>{message.content}</p>)}</div>
    </section>
  );
}

function ExampleHistoryDetail({ item }: { item: CompletedExampleActivity }) {
  return (
    <section className="history-detail history-detail--example">
      <p className="eyebrow">Saved example walkthrough</p><h2>{item.question.prompt}</h2>
      <p className="history-detail__copy">Saved complete walkthrough</p>
      <div className="saved-example-sections">
        {item.walkthrough.sections.map((section, index) => (
          <article className="saved-example-section" key={`${section.phase}-${index}`}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="eyebrow">{section.title}</p><h3>{section.conclusion}</h3>
              <div className="example-answer"><strong>Model answer</strong><p>{section.sectionAnswer}</p></div>
              <DetailList title="Assumptions" items={section.assumptions} />
              <DetailList title="Decision criteria" items={section.decisionCriteria} />
              <DetailList title="Tradeoffs" items={section.tradeoffs} />
              <div className="rationale"><strong>Rationale</strong><p>{section.rationale}</p></div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return <div className="detail-list"><strong>{title}</strong><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
}

function modeLabel(mode: HistoryActivity["mode"]) {
  return mode === "ps" ? "Product Sense" : "Analytical Thinking";
}

function formatElapsedTime(totalSeconds: number) {
  return `${Math.floor(totalSeconds / 60)} min ${totalSeconds % 60} sec`;
}
