import type { Feedback } from "@/src/ai/schemas";

/** What a score would mean in a real debrief, so the number reads like a hiring signal. */
const VERDICTS: Record<number, string> = {
  1: "Not there yet",
  2: "Below the bar",
  3: "On the fence",
  4: "Would pass",
  5: "Strong pass",
};

export function FeedbackScorecard({ feedback }: { feedback: Feedback }) {
  return (
    <section className="scorecard" aria-labelledby="scorecard-title">
      <header className="scorecard__header">
        <div>
          <p className="kicker">Debrief</p>
          <h2 id="scorecard-title">How it went</h2>
        </div>
        <div className="scorecard__overall" aria-label={`Overall score ${feedback.overallScore} out of 5`}>
          <strong>{feedback.overallScore}<small>/5</small></strong>
          <span>{VERDICTS[feedback.overallScore] ?? "Overall"}</span>
        </div>
      </header>

      <div className="scorecard__dimensions">
        {feedback.dimensions.map((dimension) => (
          <article className="dimension" key={dimension.id}>
            <div className="dimension__heading">
              <h3>{dimension.label}</h3>
              <ScoreDots score={dimension.score} />
            </div>
            <p>{dimension.observation}</p>
          </article>
        ))}
      </div>

      <div className="scorecard__lists">
        <FeedbackList title="What worked" items={feedback.whatWorked} tone="positive" />
        <FeedbackList title="What to improve" items={feedback.whatToImprove} tone="improve" />
      </div>

      <div className="next-actions">
        <h3>Before your next session</h3>
        <ol>
          {feedback.nextActions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ScoreDots({ score }: { score: number }) {
  return (
    <span className="score-dots" aria-label={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <span className={value <= score ? "score-dots__dot score-dots__dot--on" : "score-dots__dot"} key={value} />
      ))}
      <span className="score-dots__value" aria-hidden="true">{score}/5</span>
    </span>
  );
}

function FeedbackList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "positive" | "improve";
}) {
  return (
    <section className={`feedback-list feedback-list--${tone}`}>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
