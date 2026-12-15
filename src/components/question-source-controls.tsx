import { useId } from "react";
import {
  CUSTOM_QUESTION_MAX_LENGTH,
  isValidCustomQuestion,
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
    <div
      className="question-source-picker"
      aria-label="Question source"
      role="group"
    >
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
  const fieldId = useId();
  const descriptionId = `${fieldId}-description`;
  const trimmedLength = value.trim().length;

  return (
    <div className="custom-question-field">
      <label htmlFor={fieldId}>Your question</label>
      <textarea
        aria-describedby={descriptionId}
        aria-invalid={!isValidCustomQuestion(value)}
        id={fieldId}
        maxLength={CUSTOM_QUESTION_MAX_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Paste a question from a real interview, or write your own"
        value={value}
      />
      <span id={descriptionId}>
        {trimmedLength.toLocaleString()} / 1,500 characters after trimming ·
        Minimum 4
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
