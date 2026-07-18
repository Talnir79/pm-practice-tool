import { describe, expect, it, vi } from "vitest";
import type { AiProvider } from "../types";
import {
  createGeminiProvider,
  type GeminiClient,
  type GeminiGenerate,
} from "./gemini";

const validTurn = {
  phase: "assumptions",
  message: "What assumptions would you make first?",
  progress: 10,
  waitingForUser: true,
  isComplete: false,
  responseType: "open",
};

const validFeedback = {
  overallScore: 4,
  dimensions: [
    {
      id: "structure",
      label: "Structure",
      score: 4,
      observation: "The answer followed a clear sequence.",
    },
  ],
  whatWorked: ["Clear prioritization"],
  whatToImprove: ["Quantify the target outcome"],
  nextActions: ["Define one north-star metric", "Name one guardrail"],
};

const validExampleSection = {
  phase: "assumptions",
  title: "Clarify the setting",
  conclusion: "Focus on university libraries first.",
  assumptions: ["Students need faster discovery"],
  tradeoffs: ["Depth over broad initial reach"],
  rationale: "A narrow segment makes the first release testable.",
  progress: 20,
  isComplete: false,
};

const validExampleAnswer = {
  answer: "This segment has frequent, observable research needs.",
};

type JsonSchema = Record<string, unknown>;

const operationCases: Array<{
  name: string;
  response: unknown;
  run: (provider: AiProvider) => Promise<unknown>;
  expectedSchema: JsonSchema;
}> = [
  {
    name: "interview turns",
    response: validTurn,
    run: (provider) =>
      provider.nextInterviewTurn({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [],
      }),
    expectedSchema: {
      type: "object",
      properties: {
        message: { type: "string" },
        progress: { type: "integer", minimum: 0, maximum: 100 },
        responseType: { enum: ["open", "probe", "advance", "clarify", "complete"] },
      },
      required: expect.arrayContaining(["phase", "message", "progress", "responseType"]),
      additionalProperties: false,
    },
  },
  {
    name: "feedback",
    response: validFeedback,
    run: (provider) =>
      provider.generateFeedback({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [{ role: "candidate", content: "I would focus on students." }],
      }),
    expectedSchema: {
      type: "object",
      properties: {
        dimensions: {
          type: "array",
          minItems: 1,
          maxItems: 8,
          items: {
            type: "object",
            properties: {
              score: { type: "integer", minimum: 1, maximum: 5 },
            },
          },
        },
        whatWorked: { type: "array", minItems: 1, maxItems: 4, items: { type: "string" } },
      },
      required: expect.arrayContaining(["overallScore", "dimensions", "nextActions"]),
    },
  },
  {
    name: "example sections",
    response: validExampleSection,
    run: (provider) =>
      provider.nextExampleSection({
        mode: "ps",
        question: "Design a product for libraries",
        sectionIndex: 0,
      }),
    expectedSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        assumptions: { type: "array", maxItems: 4, items: { type: "string" } },
        progress: { type: "integer", minimum: 0, maximum: 100 },
      },
      required: expect.arrayContaining(["phase", "title", "assumptions", "rationale"]),
    },
  },
  {
    name: "example follow-up answers",
    response: validExampleAnswer,
    run: (provider) =>
      provider.answerExampleQuestion({
        mode: "ps",
        question: "Design a product for libraries",
        currentSection: JSON.stringify(validExampleSection),
        userQuestion: "Why this segment?",
      }),
    expectedSchema: {
      type: "object",
      properties: { answer: { type: "string" } },
      required: ["answer"],
      additionalProperties: false,
    },
  },
];

describe("Gemini AI provider", () => {
  it.each(operationCases)(
    "sends a supported response JSON schema for $name",
    async ({ response, run, expectedSchema }) => {
      const generateContent = vi
        .fn<GeminiClient["models"]["generateContent"]>()
        .mockResolvedValueOnce({ text: JSON.stringify(response) });
      const client: GeminiClient = { models: { generateContent } };
      const provider = createGeminiProvider("test-key", {
        model: "gemini-test",
        client,
      });

      await run(provider);

      const request = generateContent.mock.calls.at(-1)?.[0];
      expect(request).toMatchObject({
        model: "gemini-test",
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: expectedSchema,
        },
      });
      expect(JSON.stringify(request.config.responseJsonSchema)).not.toMatch(
        /"(?:minLength|maxLength)"/,
      );
    },
  );

  it("requests structured JSON and validates an interview turn", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(JSON.stringify(validTurn));
    const provider = createGeminiProvider("test-key", {
      model: "gemini-test",
      generate,
    });

    const result = await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [],
    });

    expect(result).toEqual(validTurn);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-test",
        input: expect.objectContaining({ mode: "ps" }),
      }),
    );
  });

  it("rejects JSON that violates the existing response schema", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(
      JSON.stringify({ ...validTurn, progress: 101 }),
    );
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [],
      }),
    ).rejects.toThrow();
  });

  it("rejects an empty Gemini response", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue("");
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "at",
        question: "Set goals for Stories",
        transcript: [],
      }),
    ).rejects.toThrow("Gemini returned no text");
  });
});
