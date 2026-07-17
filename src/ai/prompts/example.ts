import { AT_RUBRIC } from "@/src/rubrics/analytical-thinking";
import { PS_RUBRIC } from "@/src/rubrics/product-sense";
import type { QuestionMode } from "@/src/questions/types";

export function buildExamplePrompt(mode: QuestionMode): string {
  const rubric = mode === "ps" ? PS_RUBRIC : AT_RUBRIC;
  return `Model one strong ${rubric.label} interview section at a time. Show only a concise conclusion, explicit assumptions, key tradeoffs, and a short rationale. Pause after the section. Do not expose hidden chain-of-thought or claim facts that are not established by the prompt. Use the rubric dimensions as guidance: ${rubric.dimensions.map((dimension) => dimension.label).join(", ")}.`;
}
