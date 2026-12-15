import Link from "next/link";

const entries = [
  {
    href: "/practice",
    title: "Run a mock interview",
    detail: "One question at a time, with follow-ups when an answer is thin. Ends with a scorecard.",
  },
  {
    href: "/example",
    title: "Study a model answer",
    detail: "A full answer in seven parts, with the reasoning behind each call.",
  },
  {
    href: "/history",
    title: "Look back at past sessions",
    detail: "Scores, transcripts, and the drafts you left halfway.",
  },
];

export default function HomePage() {
  return (
    <main className="home-page">
      <header className="home-intro">
        <p className="kicker">Product sense · Analytical thinking</p>
        <h1>The practice room</h1>
        <p>
          A place to rehearse PM interviews out loud before they count.
          Nothing leaves this browser.
        </p>
      </header>
      <ol className="home-index">
        {entries.map((entry, index) => (
          <li key={entry.href}>
            <Link href={entry.href}>
              <span className="home-index__number">{String(index + 1).padStart(2, "0")}</span>
              <span className="home-index__text">
                <strong>{entry.title}</strong>
                <span>{entry.detail}</span>
              </span>
              <span className="home-index__arrow" aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
