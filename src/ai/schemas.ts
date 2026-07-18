import { z } from "zod";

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
    conclusion: z.string().trim().min(1).max(800),
    assumptions: z.array(z.string().trim().min(1).max(180)).max(4),
    tradeoffs: z.array(z.string().trim().min(1).max(180)).max(4),
    rationale: z.string().trim().min(1).max(500),
    progress: z.number().int().min(0).max(100),
    isComplete: z.boolean(),
  })
  .strict();

export const exampleAnswerSchema = z
  .object({
    answer: z.string().trim().min(1).max(700),
  })
  .strict();

export type InterviewPhase = z.infer<typeof interviewPhaseSchema>;
export type InterviewerTurn = z.infer<typeof interviewerTurnSchema>;
export type Feedback = z.infer<typeof feedbackSchema>;
export type ExampleSection = z.infer<typeof exampleSectionSchema>;
export type ExampleAnswer = z.infer<typeof exampleAnswerSchema>;
