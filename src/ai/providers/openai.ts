import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import {
  feedbackSchema,
  interviewerTurnSchema,
} from "../schemas";
import type { AiProvider } from "../types";
import { buildInterviewerPrompt } from "../prompts/interviewer";
import { buildFeedbackPrompt } from "../prompts/feedback";

export function createOpenAiProvider(apiKey: string): AiProvider {
  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || "gpt-5-mini";

  return {
    async nextInterviewTurn(context) {
      const response = await client.responses.parse({
        model,
        instructions: buildInterviewerPrompt(context),
        input: JSON.stringify(context),
        text: { format: zodTextFormat(interviewerTurnSchema, "interviewer_turn") },
      });
      if (!response.output_parsed) throw new Error("OpenAI returned no parsed interviewer turn.");
      return interviewerTurnSchema.parse(response.output_parsed);
    },

    async generateFeedback(context) {
      const response = await client.responses.parse({
        model,
        instructions: buildFeedbackPrompt(context),
        input: JSON.stringify(context),
        text: { format: zodTextFormat(feedbackSchema, "interview_feedback") },
      });
      if (!response.output_parsed) throw new Error("OpenAI returned no parsed feedback.");
      return feedbackSchema.parse(response.output_parsed);
    },

    async generateExampleWalkthrough() {
      throw new Error("OpenAI example generation is disabled. Gemini Free tier only.");
    },
  };
}
