import { describe, expect, it } from "vitest";

import { createCustomQuestion, isValidCustomQuestion } from "./custom";

describe("custom questions", () => {
  it("creates a trimmed local question in the selected mode", () => {
    expect(
      createCustomQuestion(
        "at",
        "  Define success for a library app  ",
        "question-1",
      ),
    ).toEqual({
      id: "custom-question-1",
      prompt: "Define success for a library app",
      mode: "at",
      category: "Custom question",
      sourceCategory: "Custom question",
      sourceUrl: "local://custom-question",
    });
  });

  it("accepts only 4 to 1500 trimmed characters", () => {
    expect(isValidCustomQuestion(" abc ")).toBe(false);
    expect(isValidCustomQuestion(" abcd ")).toBe(true);
    expect(isValidCustomQuestion("x".repeat(1_500))).toBe(true);
    expect(isValidCustomQuestion("x".repeat(1_501))).toBe(false);
  });

  it("rejects invalid custom prompts", () => {
    expect(() => createCustomQuestion("ps", "abc", "question-1")).toThrow(
      "Custom question must be between 4 and 1,500 characters.",
    );
  });
});
