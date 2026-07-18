import { GoogleGenAI } from "@google/genai";
import { z, type ZodType } from "zod";
import {
  exampleAnswerSchema,
  exampleSectionSchema,
  feedbackSchema,
  interviewerTurnSchema,
} from "../schemas";
import type { AiProvider } from "../types";
import { buildInterviewerPrompt } from "../prompts/interviewer";
import { buildFeedbackPrompt } from "../prompts/feedback";
import { buildExamplePrompt } from "../prompts/example";

type GeminiGenerationRequest = {
  model: string;
  instructions: string;
  input: unknown;
  schema: ZodType;
};

export type GeminiGenerate = (request: GeminiGenerationRequest) => Promise<string>;

function jsonSchemaForGemini(schema: ZodType) {
  const jsonSchema = z.toJSONSchema(schema, {
    target: "draft-7",
  });
  delete jsonSchema.$schema;
  return jsonSchema;
}

function createGeminiGenerate(apiKey: string): GeminiGenerate {
  const client = new GoogleGenAI({ apiKey });
  return async ({ model, instructions, input, schema }) => {
    const response = await client.models.generateContent({
      model,
      contents: JSON.stringify(input),
      config: {
        systemInstruction: instructions,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchemaForGemini(schema),
      },
    });
    if (!response.text) throw new Error("Gemini returned no text.");
    return response.text;
  };
}

function parseGeminiJson<T>(text: string, schema: ZodType<T>): T {
  if (!text.trim()) throw new Error("Gemini returned no text.");
  return schema.parse(JSON.parse(text));
}

export function createGeminiProvider(
  apiKey: string,
  options: { model?: string; generate?: GeminiGenerate } = {},
): AiProvider {
  const model = options.model ?? (process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash");
  const generate = options.generate ?? createGeminiGenerate(apiKey);

  async function structured<T>(instructions: string, input: unknown, schema: ZodType<T>) {
    const text = await generate({ model, instructions, input, schema });
    return parseGeminiJson(text, schema);
  }

  return {
    nextInterviewTurn(context) {
      return structured(buildInterviewerPrompt(context), context, interviewerTurnSchema);
    },
    generateFeedback(context) {
      return structured(buildFeedbackPrompt(context), context, feedbackSchema);
    },
    nextExampleSection(input) {
      return structured(buildExamplePrompt(input.mode), input, exampleSectionSchema);
    },
    answerExampleQuestion(input) {
      return structured(
        `${buildExamplePrompt(input.mode)} Answer the user's question about the current example in under 120 words.`,
        input,
        exampleAnswerSchema,
      );
    },
  };
}
