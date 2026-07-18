import { describe, expect, it } from "vitest";
import { feedbackSchema, interviewerTurnSchema } from "./schemas";

describe("AI contracts", () => {
  it("accepts a bounded interviewer turn", () => {
    expect(
      interviewerTurnSchema.parse({
        phase: "segmentation",
        message: "Which segment would you prioritize, and why?",
        progress: 42,
        waitingForUser: true,
        isComplete: false,
        responseType: "probe",
        rationaleCode: "missing_priority",
      }),
    ).toMatchObject({ phase: "segmentation" });
  });

  it("rejects feedback without specific next actions", () => {
    const result = feedbackSchema.safeParse({
      overallScore: 3,
      dimensions: [],
      whatWorked: [],
      whatToImprove: [],
      nextActions: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects scores outside the 1 to 5 range", () => {
    const result = feedbackSchema.safeParse({
      overallScore: 8,
      dimensions: [],
      whatWorked: ["Clear structure"],
      whatToImprove: ["Define the metric"],
      nextActions: ["Practice metric definitions", "State one guardrail"],
    });
    expect(result.success).toBe(false);
  });
});
