import type { QuestionMode } from "@/src/questions/types";

export const EXAMPLE_FRAMEWORKS = {
  ps: [
    { phase: "framing", title: "Framing and game plan" },
    { phase: "motivation", title: "Product motivation" },
    { phase: "segmentation", title: "User segmentation" },
    { phase: "problem", title: "Prioritized problem" },
    { phase: "solution", title: "Solutions and prioritization" },
    { phase: "v1", title: "Version one" },
    { phase: "metrics", title: "Success metrics and risks" },
  ],
  at: [
    { phase: "framing", title: "Framing" },
    { phase: "ecosystem", title: "Product and ecosystem rationale" },
    { phase: "north-star", title: "North-star metric" },
    { phase: "metric-tree", title: "Metric tree" },
    { phase: "logic", title: "Goal or diagnosis logic" },
    { phase: "tradeoffs", title: "Tradeoffs" },
    { phase: "recommendation", title: "Recommendation" },
  ],
} as const;

export function getExampleFramework(mode: QuestionMode) {
  return EXAMPLE_FRAMEWORKS[mode];
}
