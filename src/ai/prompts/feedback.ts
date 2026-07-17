import { AT_RUBRIC } from "@/src/rubrics/analytical-thinking";
import { PS_RUBRIC } from "@/src/rubrics/product-sense";
import type { InterviewContext } from "../types";

export function buildFeedbackPrompt(context: InterviewContext): string {
  const rubric = context.mode === "ps" ? PS_RUBRIC : AT_RUBRIC;
  return `Evaluate this ${rubric.label} practice transcript as a rigorous PM interviewer.

Use only evidence in the transcript. Avoid generic praise and lengthy prose. Score every listed dimension from 1 to 5, add one concise observation per dimension, list specific evidence for what worked, identify concrete gaps, and provide exactly 2 or 3 practical next actions. Treat the result as practice guidance, not a hiring verdict. Do not expose hidden reasoning.

Dimensions:
${rubric.dimensions.map((dimension) => `- ${dimension.id} | ${dimension.label} | ${dimension.description} | Signals: ${dimension.signals.join(", ")}`).join("\n")}`;
}
