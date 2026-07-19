import { AT_RUBRIC } from "@/src/rubrics/analytical-thinking";
import { PS_RUBRIC } from "@/src/rubrics/product-sense";
import type { QuestionMode } from "@/src/questions/types";
import { getExampleFramework } from "../example-framework";

export function buildExamplePrompt(mode: QuestionMode): string {
  const rubric = mode === "ps" ? PS_RUBRIC : AT_RUBRIC;
  const framework = getExampleFramework(mode)
    .map((section, index) => `${index + 1}. ${section.title} [phase: ${section.phase}]`)
    .join("; ");
  return `Write one complete ${rubric.label} senior PM interview answer. Return all 7 sections in this exact order: ${framework}.
For every section, make a concrete first-person decision. Return its exact title and phase, a one-sentence conclusion, a polished spoken answer of 80-180 words, 1-3 explicit assumptions, 1-3 decision criteria, 1-3 important tradeoffs, and a concise educational rationale.
Keep the segment, problem, goal, metrics, and assumptions consistent across sections. Reuse earlier decisions explicitly; do not describe what a candidate would discuss. Do not invent facts, statistics, citations, research, legal claims, or external evidence. Label interview assumptions as assumptions. Use plain text only. Do not expose hidden chain-of-thought.
Rubric signals: ${rubric.dimensions.map((dimension) => dimension.label).join(", ")}.`;
}
