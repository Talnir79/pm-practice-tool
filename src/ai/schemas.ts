import { z } from "zod";
import type { QuestionMode } from "@/src/questions/types";
import { getExampleFramework } from "./example-framework";
import { toPlainText } from "./plain-text";

export const interviewPhaseSchema = z.enum([
  "opening",
  "assumptions",
  "motivation",
  "segmentation",
  "problem",
  "solution",
  "v1",
  "framing",
  "ecosystem",
  "metrics",
  "logic",
  "tradeoffs",
  "north-star",
  "metric-tree",
  "recommendation",
  "complete",
]);

export const interviewerTurnSchema = z
  .object({
    phase: interviewPhaseSchema,
    message: z.string().trim().min(1).max(600),
    progress: z.number().int().min(0).max(100),
    waitingForUser: z.boolean(),
    isComplete: z.boolean(),
    responseType: z.enum(["open", "probe", "advance", "clarify", "complete"]),
    answerSignal: z.string().trim().min(1).max(220).optional(),
    rationaleCode: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const rubricScoreSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    label: z.string().trim().min(1).max(100),
    score: z.number().int().min(1).max(5),
    observation: z.string().trim().min(1).max(260),
  })
  .strict();

export const feedbackSchema = z
  .object({
    overallScore: z.number().int().min(1).max(5),
    dimensions: z.array(rubricScoreSchema).min(1).max(8),
    whatWorked: z.array(z.string().trim().min(1).max(220)).min(1).max(4),
    whatToImprove: z.array(z.string().trim().min(1).max(220)).min(1).max(4),
    nextActions: z.array(z.string().trim().min(1).max(180)).min(2).max(3),
  })
  .strict();

export const exampleSectionSchema = z
  .object({
    phase: interviewPhaseSchema,
    title: z.string().trim().min(1).max(100),
    conclusion: z.string().trim().min(1).max(300),
    sectionAnswer: z.string().trim().min(40).max(1_400),
    assumptions: z.array(z.string().trim().min(1).max(180)).min(1).max(3),
    decisionCriteria: z.array(z.string().trim().min(1).max(180)).min(1).max(3),
    tradeoffs: z.array(z.string().trim().min(1).max(180)).min(1).max(3),
    rationale: z.string().trim().min(1).max(400),
  })
  .strict();

export const exampleWalkthroughSchema = z
  .object({
    sections: z.array(exampleSectionSchema).length(7),
  })
  .strict();

function normalizeExampleSection(section: ExampleSection): ExampleSection {
  return {
    ...section,
    title: toPlainText(section.title),
    conclusion: toPlainText(section.conclusion),
    sectionAnswer: toPlainText(section.sectionAnswer),
    assumptions: section.assumptions.map(toPlainText),
    decisionCriteria: section.decisionCriteria.map(toPlainText),
    tradeoffs: section.tradeoffs.map(toPlainText),
    rationale: toPlainText(section.rationale),
  };
}

export function validateExampleWalkthrough(mode: QuestionMode, input: unknown): ExampleWalkthrough {
  const parsed = exampleWalkthroughSchema.parse(input);
  const framework = getExampleFramework(mode);
  const sections = parsed.sections.map((rawSection, index) => {
    const section = normalizeExampleSection(rawSection);
    const expected = framework[index];
    if (section.phase !== expected.phase) {
      throw new z.ZodError([
        {
          code: "custom",
          path: ["sections", index],
          message: `Section order mismatch: expected phase ${expected.phase}.`,
        },
      ]);
    }
    return { ...section, title: expected.title };
  });

  return { sections };
}

export type InterviewPhase = z.infer<typeof interviewPhaseSchema>;
export type InterviewerTurn = z.infer<typeof interviewerTurnSchema>;
export type Feedback = z.infer<typeof feedbackSchema>;
export type ExampleSection = z.infer<typeof exampleSectionSchema>;
export type ExampleWalkthrough = z.infer<typeof exampleWalkthroughSchema>;
