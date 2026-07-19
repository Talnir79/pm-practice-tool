import { describe, expect, it } from "vitest";
import {
  exampleSectionSchema,
  exampleWalkthroughSchema,
  feedbackSchema,
  interviewerTurnSchema,
  validateExampleWalkthrough,
} from "./schemas";

const sectionDetails = {
  conclusion: "Make one concrete choice and carry it through the answer.",
  sectionAnswer:
    "I would make one concrete choice, state the assumption behind it, and connect it directly to the decision established in the previous section so the complete response remains coherent and easy to follow aloud.",
  assumptions: ["The interviewer accepts a focused first market."],
  decisionCriteria: ["User value", "Strategic fit"],
  tradeoffs: ["Depth over initial breadth"],
  rationale: "The choice is specific, testable, and connected to the answer's goal.",
};

const productSenseSections = [
  { phase: "framing", title: "Framing and game plan" },
  { phase: "motivation", title: "Product motivation" },
  { phase: "segmentation", title: "User segmentation" },
  { phase: "problem", title: "Prioritized problem" },
  { phase: "solution", title: "Solutions and prioritization" },
  { phase: "v1", title: "Version one" },
  { phase: "metrics", title: "Success metrics and risks" },
].map((section) => ({ ...section, ...sectionDetails }));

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

  it("accepts a substantive example section with visible decision rationale", () => {
    const parsed = exampleSectionSchema.parse({
      phase: "segmentation",
      title: "Choose a segment",
      conclusion: "Prioritize university students who conduct research weekly.",
      sectionAnswer:
        "I would segment library users by the job they are trying to complete and prioritize university students who conduct research every week because their need is frequent, time-sensitive, and poorly served by fragmented discovery tools.",
      assumptions: ["Start with English-language university libraries."],
      decisionCriteria: ["Frequency of need", "Severity of friction"],
      tradeoffs: ["Narrow initial reach in exchange for a stronger repeated need."],
      rationale: "This segment offers a clear problem signal and a practical initial distribution path.",
    });

    expect(parsed.sectionAnswer.length).toBeGreaterThan(80);
    expect(parsed.decisionCriteria).toContain("Frequency of need");
  });

  it("accepts exactly seven ordered sections as one walkthrough", () => {
    expect(exampleWalkthroughSchema.parse({ sections: productSenseSections }).sections)
      .toHaveLength(7);
    expect(validateExampleWalkthrough("ps", { sections: productSenseSections }).sections[6].title)
      .toBe("Success metrics and risks");
  });

  it("rejects an incomplete walkthrough", () => {
    expect(() => exampleWalkthroughSchema.parse({ sections: productSenseSections.slice(0, 6) }))
      .toThrow();
  });

  it("rejects sections that do not follow the selected framework", () => {
    const outOfOrder = [productSenseSections[1], productSenseSections[0], ...productSenseSections.slice(2)];
    expect(() => validateExampleWalkthrough("ps", { sections: outOfOrder })).toThrow(/section order/i);
  });

  it("uses the canonical framework title when the model paraphrases a heading", () => {
    const paraphrased = productSenseSections.map((section, index) =>
      index === 0 ? { ...section, title: "Framing" } : section,
    );

    const parsed = validateExampleWalkthrough("ps", { sections: paraphrased });

    expect(parsed.sections[0].title).toBe("Framing and game plan");
  });

  it("normalizes model Markdown before exposing walkthrough text", () => {
    const withMarkdown = productSenseSections.map((section, index) =>
      index === 0
        ? { ...section, conclusion: "**Choose a focused scope.**", assumptions: ["- Start narrow"] }
        : section,
    );
    const parsed = validateExampleWalkthrough("ps", { sections: withMarkdown });
    expect(parsed.sections[0].conclusion).toBe("Choose a focused scope.");
    expect(parsed.sections[0].assumptions).toEqual(["Start narrow"]);
  });
});
