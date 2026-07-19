import { describe, expect, it } from "vitest";
import { buildInterviewerPrompt } from "./interviewer";

describe("buildInterviewerPrompt", () => {
  it("requires the next turn to ground itself in the latest candidate answer", () => {
    const prompt = buildInterviewerPrompt({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [
        { role: "interviewer", content: "Which segment would you prioritize?" },
        {
          role: "candidate",
          content: "I would prioritize university students because they research weekly.",
        },
      ],
    });

    expect(prompt).toContain("latest candidate answer");
    expect(prompt).toContain("specific claim, assumption, omission, or contradiction");
    expect(prompt).toContain("Do not ask a generic next-framework question");
  });
});
