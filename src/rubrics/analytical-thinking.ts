import type { InterviewRubric } from "./types";

export const AT_RUBRIC: InterviewRubric = {
  mode: "at",
  label: "Analytical Thinking",
  sources: [
    {
      label: "Ben Erez Analytical Thinking framework",
      url: "https://docs.google.com/spreadsheets/d/13rY2E48My2ze8NMzdDRPqVF4T7UFfNz61SZT05cKex8/edit?gid=217460033#gid=217460033",
    },
  ],
  dimensions: [
    {
      id: "framing",
      label: "Framing & assumptions",
      description: "Clarifies the decision, timeframe, scope, and unknowns.",
      signals: ["Question type", "Scope", "Timeframe", "Explicit assumptions"],
    },
    {
      id: "rationale",
      label: "Product & ecosystem rationale",
      description: "Explains product value, maturity, business context, and ecosystem players.",
      signals: ["User value", "Company advantage", "Ecosystem health", "Mission"],
    },
    {
      id: "metric-choice",
      label: "Metric choice",
      description: "Defines a measurable behavior with population and timeframe.",
      signals: ["Behavior", "Population", "Time window", "Strengths and drawbacks"],
    },
    {
      id: "metric-tree",
      label: "Metric tree",
      description: "Connects inputs and actions to outcomes with causal logic.",
      signals: ["Inputs", "Conversion steps", "Outcome", "Causal explanation"],
    },
    {
      id: "metric-balance",
      label: "Leading, lagging & guardrails",
      description: "Balances growth with quality, ecosystem health, and risk.",
      signals: ["Leading indicators", "Lagging outcomes", "Countermetrics", "Guardrails"],
    },
    {
      id: "logic",
      label: "Goal or diagnosis logic",
      description: "Uses an influenceable, time-bound goal or a structured diagnosis path.",
      signals: ["Baselines", "Segments", "Prioritization", "Experiment or diagnosis sequence"],
    },
    {
      id: "tradeoffs",
      label: "Tradeoffs & recommendation",
      description: "States the fundamental tradeoff and makes a reversible recommendation.",
      signals: ["Shared goal", "Pros and cons", "Decision", "What changes the decision"],
    },
    {
      id: "clarity",
      label: "Communication clarity",
      description: "Communicates definitions, assumptions, and conclusions precisely.",
      signals: ["Definitions", "Waypointing", "Concise synthesis", "No metric ambiguity"],
    },
  ],
};
