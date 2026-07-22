import {
  CUSTOM_QUESTION_MAX_LENGTH,
  type QuestionSource,
} from "@/src/questions/custom";

export function QuestionSourcePicker({
  value,
  onChange,
}: {
  value: QuestionSource;
  onChange: (source: QuestionSource) => void;
}) {
  return (
    <div className="question-source-picker" aria-label="Question source">
      <SourceButton
        active={value === "bank"}
        label="Question bank"
        onClick={() => onChange("bank")}
      />
      <SourceButton
        active={value === "custom"}
        label="Write your own"
        onClick={() => onChange("custom")}
      />
    </div>
  );
}

export function CustomQuestionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="custom-question-field">
      <label htmlFor="custom-question">Your question</label>
      <textarea
        id="custom-question"
        maxLength={CUSTOM_QUESTION_MAX_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type the interview question you want to practice…"
        value={value}
      />
      <span>
        {value.length.toLocaleString()} / 1,500 characters · Minimum 4
      </span>
    </div>
  );
}

function SourceButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={
        active
          ? "question-source-option question-source-option--active"
          : "question-source-option"
      }
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}
