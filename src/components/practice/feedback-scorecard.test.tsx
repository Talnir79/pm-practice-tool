import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeedbackScorecard } from "./feedback-scorecard";

describe("FeedbackScorecard", () => {
  it("renders scores, evidence, improvements, and next actions", () => {
    render(
      <FeedbackScorecard
        feedback={{
          overallScore: 4,
          dimensions: [
            {
              id: "segmentation",
              label: "Segmentation",
              score: 4,
              observation: "Prioritized by motivation.",
            },
          ],
          whatWorked: ["Compared three segments."],
          whatToImprove: ["Quantify underserved need."],
          nextActions: [
            "Practice reach versus need",
            "State a persona constraint",
          ],
        }}
      />,
    );

    expect(screen.getAllByText("4/5").length).toBeGreaterThan(0);
    expect(screen.getByText("What worked")).toBeInTheDocument();
    expect(screen.getByText("Quantify underserved need.")).toBeInTheDocument();
    expect(screen.getByText("Practice reach versus need")).toBeInTheDocument();
  });
});
