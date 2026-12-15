import { z } from "zod";
import type {
  ExampleWalkthrough,
  Feedback,
  InterviewerTurn,
} from "./schemas";
import type { QuestionMode } from "@/src/questions/types";
import { MAX_ANSWER_CHARS, MAX_TRANSCRIPT_MESSAGES } from "./limits";

export const transcriptMessageSchema = z
  .object({
    role: z.enum(["interviewer", "candidate"]),
    content: z.string().trim().min(1).max(MAX_ANSWER_CHARS),
  })
  .strict();

export const interviewContextSchema = z
  .object({
    mode: z.enum(["ps", "at"]),
    question: z.string().trim().min(4).max(1_500),
    transcript: z.array(transcriptMessageSchema).max(MAX_TRANSCRIPT_MESSAGES),
  })
  .strict();

export const feedbackRequestSchema = interviewContextSchema;

export const exampleRequestSchema = z
  .object({
    action: z.literal("generate"),
    mode: z.enum(["ps", "at"]),
    question: z.string().trim().min(4).max(1_500),
  })
  .strict();

export type TranscriptMessage = z.infer<typeof transcriptMessageSchema>;
export type InterviewContext = z.infer<typeof interviewContextSchema>;
export type ExampleRequest = z.infer<typeof exampleRequestSchema>;

export interface AiProvider {
  nextInterviewTurn(context: InterviewContext): Promise<InterviewerTurn>;
  generateFeedback(context: InterviewContext): Promise<Feedback>;
  generateExampleWalkthrough(input: {
    mode: QuestionMode;
    question: string;
  }): Promise<ExampleWalkthrough>;
}
