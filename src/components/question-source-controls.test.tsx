import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CustomQuestionField,
  QuestionSourcePicker,
} from "./question-source-controls";

afterEach(cleanup);

describe("QuestionSourcePicker", () => {
  it("reports source changes and exposes the active source", () => {
    const onChange = vi.fn();

    render(<QuestionSourcePicker onChange={onChange} value="bank" />);

    expect(screen.getByRole("group", { name: "Question source" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Question bank" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Write your own" }));
    expect(onChange).toHaveBeenCalledWith("custom");
  });
});

describe("CustomQuestionField", () => {
  it("enforces the input limit and reports edited text", () => {
    const onChange = vi.fn();

    render(<CustomQuestionField onChange={onChange} value="Draft" />);

    const field = screen.getByRole("textbox", { name: "Your question" });
    expect(field).toHaveAttribute("maxlength", "1500");
    expect(field).toHaveAttribute("aria-invalid", "false");
    expect(field).toHaveAccessibleDescription(
      "5 / 1,500 characters after trimming · Minimum 4",
    );

    fireEvent.change(field, { target: { value: "A better question" } });
    expect(onChange).toHaveBeenCalledWith("A better question");
  });

  it("explains validation using the trimmed character count", () => {
    render(<CustomQuestionField onChange={vi.fn()} value=" abc " />);

    const field = screen.getByRole("textbox", { name: "Your question" });
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription(
      "3 / 1,500 characters after trimming · Minimum 4",
    );
  });
});
