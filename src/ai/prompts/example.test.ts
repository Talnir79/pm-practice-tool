import { describe, expect, it } from "vitest";
import { buildExamplePrompt } from "./example";

describe("buildExamplePrompt", () => {
  it("requires all Product Sense sections as one concise connected answer", () => {
    const prompt = buildExamplePrompt("ps");

    expect(prompt).toContain("Return all 7 sections");
    expect(prompt).toContain("Framing and game plan");
    expect(prompt).toContain("Success metrics and risks");
    expect(prompt).toContain("80-180 words");
    expect(prompt).toContain("Keep the segment, problem, goal, metrics, and assumptions consistent");
    expect(prompt).toContain("Do not invent facts");
    expect(prompt).toContain("Do not expose hidden chain-of-thought");
    expect(prompt).not.toContain("one section at a time");
    expect(prompt.length).toBeLessThan(1_600);
  });

  it("uses the Analytical Thinking section order", () => {
    const prompt = buildExamplePrompt("at");

    expect(prompt).toContain("North-star metric");
    expect(prompt).toContain("Metric tree");
    expect(prompt).toContain("Recommendation");
  });
});
