import type { Feedback } from "@/src/ai/schemas";

export function FeedbackScorecard({ feedback }: { feedback: Feedback }) {
  return (
    <section className="scorecard" aria-labelledby="scorecard-title">
      <header className="scorecard__header">
        <div>
          <p className="eyebrow">Interview feedback</p>
          <h2 id="scorecard-title">Your focused scorecard</h2>
        </div>
        <div className="scorecard__overall" aria-label={`Overall score ${feedback.overallScore} out of 5`}>
          <strong>{feedback.overallScore}/5</strong>
          <span>Overall</span>
        </div>
      </header>

      <div className="scorecard__dimensions">
        {feedback.dimensions.map((dimension) => (
          <article className="dimension" key={dimension.id}>
            <div className="dimension__heading">
              <h3>{dimension.label}</h3>
              <span>{dimension.score}/5</span>
            </div>
            <div className="score-track" aria-hidden="true">
              <span style={{ width: `${dimension.score * 20}%` }} />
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
        <p className="eyebrow">Next practice</p>
        <h3>Specific next actions</h3>
        <ol>
          {feedback.nextActions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
      </div>
    </section>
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
