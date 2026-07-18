import { describe, expect, it, vi } from "vitest";
import { createGeminiProvider, type GeminiGenerate } from "./gemini";

const validTurn = {
  phase: "assumptions",
  message: "What assumptions would you make first?",
  progress: 10,
  waitingForUser: true,
  isComplete: false,
  responseType: "open",
};

describe("Gemini AI provider", () => {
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
