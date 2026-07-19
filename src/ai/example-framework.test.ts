import { describe, expect, it } from "vitest";
import { getExampleFramework } from "./example-framework";

describe("example frameworks", () => {
  it("defines the required Product Sense order", () => {
    expect(getExampleFramework("ps")).toEqual([
      { phase: "framing", title: "Framing and game plan" },
      { phase: "motivation", title: "Product motivation" },
      { phase: "segmentation", title: "User segmentation" },
      { phase: "problem", title: "Prioritized problem" },
      { phase: "solution", title: "Solutions and prioritization" },
      { phase: "v1", title: "Version one" },
      { phase: "metrics", title: "Success metrics and risks" },
    ]);
  });

  it("defines the required Analytical Thinking order", () => {
    expect(getExampleFramework("at")).toEqual([
      { phase: "framing", title: "Framing" },
      { phase: "ecosystem", title: "Product and ecosystem rationale" },
      { phase: "north-star", title: "North-star metric" },
      { phase: "metric-tree", title: "Metric tree" },
      { phase: "logic", title: "Goal or diagnosis logic" },
      { phase: "tradeoffs", title: "Tradeoffs" },
      { phase: "recommendation", title: "Recommendation" },
    ]);
  });
});
