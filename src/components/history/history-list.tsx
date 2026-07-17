"use client";

import { useEffect, useState } from "react";
import { clearHistory, loadHistory, type HistoryEntry } from "@/src/history/storage";

export function HistoryList() {
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [selected, setSelected] = useState<HistoryEntry>();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setItems(loadHistory(window.localStorage)),
      0,
    );
    return () => window.clearTimeout(timeout);
  }, []);

  function clear() {
    if (!clearHistory(window.localStorage)) return;
    setItems([]);
    setSelected(undefined);
    setConfirming(false);
  }

  return (
    <main className="history-page">
      <header className="page-heading">
        <div><p className="eyebrow">Local practice log</p><h1>Your interview history</h1><p>Stored only in this browser.</p></div>
        {items.length ? (
          confirming ? (
            <div className="clear-confirm"><span>Clear all local sessions?</span><button onClick={clear}>Yes, clear</button><button onClick={() => setConfirming(false)}>Cancel</button></div>
          ) : <button className="button button--ghost" onClick={() => setConfirming(true)}>Clear history</button>
        ) : null}
      </header>

      {items.length === 0 ? (
        <section className="empty-state"><span aria-hidden="true">◎</span><h2>No completed interviews yet</h2><p>Finish a practice session and its scorecard will appear here.</p><a className="button button--primary" href="/practice">Start practicing →</a></section>
      ) : (
        <div className="history-layout">
          <div className="history-list">
            {items.map((item) => (
              <button className={selected?.id === item.id ? "history-card history-card--active" : "history-card"} key={item.id} onClick={() => setSelected(item)}>
                <span>{item.mode === "ps" ? "Product Sense" : "Analytical Thinking"}</span>
                <strong>{item.question.prompt}</strong>
                <small>{new Date(item.startedAt).toLocaleDateString()} · {Math.round(item.elapsedSeconds / 60)} min · {item.feedback.overallScore}/5</small>
              </button>
            ))}
          </div>
          <HistoryDetail item={selected ?? items[0]} />
        </div>
      )}
    </main>
  );
}

function HistoryDetail({ item }: { item: HistoryEntry }) {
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
