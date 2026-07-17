import { z } from "zod";
import type {
  ExampleAnswer,
  ExampleSection,
  Feedback,
  InterviewerTurn,
} from "./schemas";
import type { QuestionMode } from "@/src/questions/types";

export const transcriptMessageSchema = z
  .object({
    role: z.enum(["interviewer", "candidate"]),
    content: z.string().trim().min(1).max(5_000),
  })
  .strict();

export const interviewContextSchema = z
  .object({
    mode: z.enum(["ps", "at"]),
    question: z.string().trim().min(4).max(1_500),
    transcript: z.array(transcriptMessageSchema).max(40),
  })
  .strict();

export const feedbackRequestSchema = interviewContextSchema;

export const exampleRequestSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("next"),
      mode: z.enum(["ps", "at"]),
      question: z.string().trim().min(4).max(1_500),
      sectionIndex: z.number().int().min(0).max(12),
      changedAssumption: z.string().trim().min(1).max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("question"),
      mode: z.enum(["ps", "at"]),
      question: z.string().trim().min(4).max(1_500),
      currentSection: z.string().trim().min(1).max(2_000),
      userQuestion: z.string().trim().min(2).max(800),
    })
    .strict(),
]);

export type TranscriptMessage = z.infer<typeof transcriptMessageSchema>;
export type InterviewContext = z.infer<typeof interviewContextSchema>;
export type ExampleRequest = z.infer<typeof exampleRequestSchema>;

export interface AiProvider {
  nextInterviewTurn(context: InterviewContext): Promise<InterviewerTurn>;
  generateFeedback(context: InterviewContext): Promise<Feedback>;
  nextExampleSection(input: {
    mode: QuestionMode;
    question: string;
    sectionIndex: number;
    changedAssumption?: string;
  }): Promise<ExampleSection>;
  answerExampleQuestion(input: {
    mode: QuestionMode;
    question: string;
    currentSection: string;
    userQuestion: string;
  }): Promise<ExampleAnswer>;
}
