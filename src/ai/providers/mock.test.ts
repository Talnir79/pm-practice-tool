import { describe, expect, it } from "vitest";
import { feedbackSchema, interviewerTurnSchema } from "../schemas";
import { createMockProvider } from "./mock";

describe("mock AI provider", () => {
  const provider = createMockProvider();

  it("opens Product Sense with assumptions and a game plan", async () => {
    const turn = await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [],
    });

    expect(interviewerTurnSchema.parse(turn)).toMatchObject({
      phase: "assumptions",
      responseType: "open",
      waitingForUser: true,
      isComplete: false,
    });
    expect(turn.message).toMatch(/assumptions/i);
  });

  it("opens Analytical Thinking with problem framing", async () => {
    const turn = await provider.nextInterviewTurn({
      mode: "at",
      question: "Set goals for Stories",
      transcript: [],
    });

    expect(turn.phase).toBe("framing");
    expect(turn.responseType).toBe("open");
    expect(turn.message).toMatch(/frame|clarify/i);
  });

  it("returns schema-valid concise feedback", async () => {
    const feedback = await provider.generateFeedback({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [
        { role: "interviewer", content: "Which segment would you choose?" },
        { role: "candidate", content: "I would focus on university students." },
      ],
    });

    expect(feedbackSchema.parse(feedback).nextActions).toHaveLength(3);
  });

  it("does not substitute scripted content for a generated walkthrough", async () => {
    await expect(provider.generateExampleWalkthrough({
      mode: "ps",
      question: "Design a product for libraries",
    })).rejects.toThrow(/disabled/i);
  });
});
