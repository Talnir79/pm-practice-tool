import { describe, expect, it } from "vitest";
import { toPlainText } from "./plain-text";

describe("toPlainText", () => {
  it("removes common Markdown markers without losing content", () => {
    expect(toPlainText("## **Choose one**\n- Keep it _narrow_\n1. Learn quickly"))
      .toBe("Choose one\nKeep it narrow\nLearn quickly");
  });

  it("preserves ordinary punctuation and paragraph breaks", () => {
    expect(toPlainText("I would choose option A.\n\nThat keeps the scope clear."))
      .toBe("I would choose option A.\n\nThat keeps the scope clear.");
  });
});
