import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import { z, type ZodType } from "zod";
import {
  exampleWalkthroughSchema,
  feedbackSchema,
  interviewerTurnSchema,
  validateExampleWalkthrough,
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

type Sleep = (delayMs: number) => Promise<void>;

export type GeminiClient = {
  models: {
    generateContent(request: GenerateContentParameters): Promise<{ text?: string }>;
  };
};

const geminiJsonSchemaKeywords = new Set([
  "$id",
  "$defs",
  "$ref",
  "$anchor",
  "type",
  "format",
  "title",
  "description",
  "enum",
  "items",
  "prefixItems",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "anyOf",
  "oneOf",
  "properties",
  "additionalProperties",
  "required",
  "propertyOrdering",
]);

function projectJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(projectJsonSchema);
  if (typeof value !== "object" || value === null) return value;

  const projected: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (!geminiJsonSchemaKeywords.has(key)) continue;

    if ((key === "properties" || key === "$defs") && typeof child === "object" && child) {
      projected[key] = Object.fromEntries(
        Object.entries(child).map(([name, schema]) => [name, projectJsonSchema(schema)]),
      );
    } else {
      projected[key] = projectJsonSchema(child);
    }
  }
  return projected;
}

function jsonSchemaForGemini(schema: ZodType) {
  const jsonSchema = z.toJSONSchema(schema, {
    target: "draft-7",
  });
  return projectJsonSchema(jsonSchema);
}

function createGeminiGenerate(apiKey: string, injectedClient?: GeminiClient): GeminiGenerate {
  const client = injectedClient ?? new GoogleGenAI({ apiKey });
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

function errorStatus(error: unknown) {
  if (typeof error !== "object" || error === null) return undefined;
  const status = (error as Record<string, unknown>).status;
  return typeof status === "number" ? status : undefined;
}

function isTransientAvailabilityError(error: unknown) {
  return [500, 502, 503, 504].includes(errorStatus(error) ?? 0);
}

const defaultSleep: Sleep = (delayMs) =>
  new Promise((resolve) => setTimeout(resolve, delayMs));

export function createGeminiProvider(
  apiKey: string,
  options: {
    model?: string;
    fallbackModel?: string;
    generate?: GeminiGenerate;
    client?: GeminiClient;
    retryDelayMs?: number;
    sleep?: Sleep;
  } = {},
): AiProvider {
  const model = options.model ?? (process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash");
  const fallbackModel = options.fallbackModel?.trim() || "gemini-3.1-flash-lite";
  const generate = options.generate ?? createGeminiGenerate(apiKey, options.client);
  const retryDelayMs = options.retryDelayMs ?? 1_000;
  const sleep = options.sleep ?? defaultSleep;

  async function generateWithRecovery(request: Omit<GeminiGenerationRequest, "model">) {
    try {
      return await generate({ ...request, model });
    } catch (error) {
      if (!isTransientAvailabilityError(error)) throw error;
    }

    await sleep(retryDelayMs);

    try {
      return await generate({ ...request, model });
    } catch (error) {
      if (!isTransientAvailabilityError(error) || fallbackModel === model) throw error;
    }

    return generate({ ...request, model: fallbackModel });
  }

  async function structured<T>(instructions: string, input: unknown, schema: ZodType<T>) {
    const text = await generateWithRecovery({ instructions, input, schema });
    return parseGeminiJson(text, schema);
  }

  return {
    nextInterviewTurn(context) {
      return structured(buildInterviewerPrompt(context), context, interviewerTurnSchema);
    },
    generateFeedback(context) {
      return structured(buildFeedbackPrompt(context), context, feedbackSchema);
    },
    async generateExampleWalkthrough(input) {
      const response = await structured(
        buildExamplePrompt(input.mode),
        input,
        exampleWalkthroughSchema,
      );
      return validateExampleWalkthrough(input.mode, response);
    },
  };
}
