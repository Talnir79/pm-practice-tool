import { AT_RUBRIC } from "@/src/rubrics/analytical-thinking";
import { PS_RUBRIC } from "@/src/rubrics/product-sense";
import type { AiProvider, InterviewContext } from "../types";
import type { ExampleSection, InterviewerTurn } from "../schemas";

const psTurns: Array<Pick<InterviewerTurn, "phase" | "message">> = [
  { phase: "assumptions", message: "Before we begin, what assumptions would you make, and what game plan will you use?" },
  { phase: "motivation", message: "Why should this product exist, and what mission will guide your choices?" },
  { phase: "segmentation", message: "Which ecosystem player and user segment will you prioritize, and why?" },
  { phase: "problem", message: "What problems does that segment face, and which one will you prioritize?" },
  { phase: "solution", message: "What distinct solutions would you consider, and which one wins on impact versus effort?" },
  { phase: "v1", message: "Describe a practical v1, including how users find it and the biggest risk you would mitigate." },
];

const atTurns: Array<Pick<InterviewerTurn, "phase" | "message">> = [
  { phase: "framing", message: "How would you clarify and frame the problem before choosing metrics or actions?" },
  { phase: "ecosystem", message: "Why does this product matter, and which ecosystem players must receive value?" },
  { phase: "metrics", message: "What north-star metric would you choose, how is it defined, and what are its drawbacks?" },
  { phase: "metrics", message: "Build the metric tree: which leading, lagging, and guardrail metrics connect to that outcome?" },
  { phase: "logic", message: "How would you set an influenceable goal or diagnose the result over the next three to six months?" },
  { phase: "tradeoffs", message: "What is the fundamental tradeoff, and what recommendation would you make?" },
];

function getTurns(mode: "ps" | "at") {
  return mode === "ps" ? psTurns : atTurns;
}

function candidateTurnCount(context: InterviewContext) {
  return context.transcript.filter((message) => message.role === "candidate").length;
}

export function createMockProvider(): AiProvider {
  return {
    async nextInterviewTurn(context) {
      const turns = getTurns(context.mode);
      const index = candidateTurnCount(context);
      if (index >= turns.length) {
        return {
          phase: "complete",
          message: "That completes the interview. End the session when you are ready for feedback.",
          progress: 100,
          waitingForUser: false,
          isComplete: true,
          responseType: "complete",
          rationaleCode: "all_sections_complete",
        };
      }
      return {
        ...turns[index],
        progress: Math.round((index / turns.length) * 100),
        waitingForUser: true,
        isComplete: false,
        responseType: index === 0 ? "open" : "advance",
        answerSignal:
          index === 0
            ? undefined
            : "Demo mode advances by section and does not analyze answer content.",
        rationaleCode: index === 0 ? "open_section" : "advance_section",
      };
    },

    async generateFeedback(context) {
      const rubric = context.mode === "ps" ? PS_RUBRIC : AT_RUBRIC;
      const candidateText = context.transcript
        .filter((message) => message.role === "candidate")
        .map((message) => message.content)
        .join(" ");
      const score = candidateText.length > 700 ? 4 : 3;
      return {
        overallScore: score,
        dimensions: rubric.dimensions.map((dimension) => ({
          id: dimension.id,
          label: dimension.label,
          score,
          observation:
            score === 4
              ? `The response gave a usable signal for ${dimension.label.toLowerCase()}.`
              : `The response touched on ${dimension.label.toLowerCase()} but needs a clearer decision and rationale.`,
        })),
        whatWorked: [
          "You kept the answer moving through a recognizable interview structure.",
          "You made a concrete choice instead of listing options indefinitely.",
        ],
        whatToImprove: [
          "Tie each priority to an explicit criterion and evidence from the chosen user context.",
          "Define the practical tradeoff before stating the recommendation.",
        ],
        nextActions: [
          "Practice a 45-second assumptions and game-plan opening.",
          "Use two explicit criteria every time you prioritize.",
          "End each section with one crisp conclusion sentence.",
        ],
      };
    },

    async nextExampleSection(input) {
      const turns = getTurns(input.mode);
      const index = Math.min(input.sectionIndex, turns.length - 1);
      const turn = turns[index];
      const assumption = input.changedAssumption
        ? `Updated assumption: ${input.changedAssumption}`
        : "Assume a focused first market and the company's existing distribution.";
      return {
        phase: turn.phase,
        title: turn.phase.replace(/\b\w/g, (letter) => letter.toUpperCase()),
        conclusion: `For “${input.question},” I would make one explicit choice in this section and connect it to the product mission.`,
        assumptions: [assumption],
        tradeoffs: ["Breadth of opportunity versus depth of the selected need"],
        rationale: "This keeps the answer focused while preserving room to adapt after interviewer feedback.",
        progress: Math.round(((index + 1) / turns.length) * 100),
        isComplete: index === turns.length - 1,
      } satisfies ExampleSection;
    },

    async answerExampleQuestion(input) {
      return {
        answer: `I chose that direction because it creates the clearest link between the user need and the product goal. For “${input.userQuestion},” a strong alternative would be valid if it improved that link without adding unnecessary scope.`,
      };
    },
  };
}
