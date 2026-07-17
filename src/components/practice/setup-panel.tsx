import type { Question, QuestionFilters, QuestionMode } from "@/src/questions/types";

export function SetupPanel({
  filters,
  categories,
  companies,
  eligibleCount,
  onFiltersChange,
  onStart,
}: {
  filters: QuestionFilters;
  categories: Record<QuestionMode, string[]>;
  companies: string[];
  eligibleCount: number;
  onFiltersChange: (filters: QuestionFilters) => void;
  onStart: () => void;
}) {
  return (
    <section className="setup-card">
      <div className="setup-card__intro">
        <p className="eyebrow">Start a mock interview</p>
        <h1>Practice the conversation, not a memorized script.</h1>
        <p>
          Your Copilot asks one focused question at a time, listens to your
          answer, and follows up like an interviewer.
        </p>
      </div>

      <div className="mode-picker" aria-label="Interview type">
        <ModeButton
          active={filters.mode === "ps"}
          label="Product Sense"
          detail="Users → problems → solutions → v1"
          onClick={() => onFiltersChange({ mode: "ps" })}
        />
        <ModeButton
          active={filters.mode === "at"}
          label="Analytical Thinking"
          detail="Metrics → logic → tradeoffs → decision"
          onClick={() => onFiltersChange({ mode: "at" })}
        />
      </div>

      <div className="filter-grid">
        <label>
          Category
          <select
            value={filters.category ?? ""}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                category: event.target.value || undefined,
              })
            }
          >
            <option value="">All categories</option>
            {categories[filters.mode].map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Company
          <select
            value={filters.company ?? ""}
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                company: event.target.value || undefined,
              })
            }
          >
            <option value="">All companies</option>
            {companies.map((company) => (
              <option key={company} value={company}>{company}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="setup-card__footer">
        <div>
          <strong>{eligibleCount.toLocaleString()} questions ready</strong>
          <span>Voice is optional. Typing always works.</span>
        </div>
        <button className="button button--primary" disabled={eligibleCount === 0} onClick={onStart}>
          Start interview <span aria-hidden="true">→</span>
        </button>
      </div>
      {eligibleCount === 0 ? (
        <p className="inline-alert" role="status">
          No questions match those filters. Choose another company or category.
        </p>
      ) : null}
    </section>
  );
}

function ModeButton({
  active,
  label,
  detail,
  onClick,
}: {
  active: boolean;
  label: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={active ? "mode-option mode-option--active" : "mode-option"}
      onClick={onClick}
      type="button"
    >
      <span className="mode-option__radio" aria-hidden="true" />
      <span><strong>{label}</strong><small>{detail}</small></span>
    </button>
  );
}

export function questionLabel(question: Question) {
  return [question.company, question.category].filter(Boolean).join(" · ");
}
