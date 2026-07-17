import Link from "next/link";

export default function HomePage() {
  return (
    <main className="home-page">
      <section className="hero">
        <p className="eyebrow">Your private practice room</p>
        <h1>Turn PM frameworks into interview muscle memory.</h1>
        <p>
          Practice Product Sense and Analytical Thinking with a Copilot that
          listens, follows up, and gives concise evidence-based feedback.
        </p>
        <div className="hero__actions">
          <Link className="button button--primary" href="/practice">Start practicing →</Link>
          <Link className="button button--ghost" href="/example">Watch a strong answer</Link>
        </div>
      </section>
      <section className="home-preview">
        <span className="preview-chip">Live mock interview</span>
        <article className="message message--interviewer">
          <div className="message__avatar">AI</div>
          <div><span>Interviewer</span><p>Which user segment would you prioritize, and why?</p></div>
        </article>
        <article className="message message--candidate">
          <div className="message__avatar">You</div>
          <div><span>Your answer</span><p>I’d compare segments by reach and how underserved their core need is…</p></div>
        </article>
      </section>
    </main>
  );
}
