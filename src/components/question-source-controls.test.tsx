import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  CustomQuestionField,
  QuestionSourcePicker,
} from "./question-source-controls";

describe("QuestionSourcePicker", () => {
  it("reports source changes and exposes the active source", () => {
    const onChange = vi.fn();

    render(<QuestionSourcePicker onChange={onChange} value="bank" />);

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
    expect(screen.getByText("5 / 1,500 characters · Minimum 4")).toBeInTheDocument();

    fireEvent.change(field, { target: { value: "A better question" } });
    expect(onChange).toHaveBeenCalledWith("A better question");
  });
});
