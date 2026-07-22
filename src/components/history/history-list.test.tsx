import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ExampleWalkthrough, Feedback } from "@/src/ai/schemas";
import {
  HISTORY_KEY,
  loadHistory,
  type CompletedExampleActivity,
  type CompletedPracticeActivity,
  type HistoryActivity,
  type PracticeDraftActivity,
} from "@/src/history/storage";
import type { Question } from "@/src/questions/types";
import { HistoryList } from "./history-list";

const question: Question = {
  id: "ps-1",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  sourceUrl: "https://example.test/questions",
};

const feedback: Feedback = {
  overallScore: 4,
  dimensions: [{ id: "problem", label: "Problem", score: 4, observation: "Clear and focused." }],
  whatWorked: ["Made a clear decision."],
  whatToImprove: ["Use more evidence."],
  nextActions: ["Practice prioritization.", "Define a v1."],
};

const walkthrough: ExampleWalkthrough = {
  sections: [
    ["framing", "Framing and game plan"],
    ["motivation", "Product motivation"],
    ["segmentation", "User segmentation"],
    ["problem", "Prioritized problem"],
    ["solution", "Solutions and prioritization"],
    ["v1", "Version one"],
    ["metrics", "Success metrics and risks"],
  ].map(([phase, title]) => ({
    phase: phase as ExampleWalkthrough["sections"][number]["phase"],
    title,
    conclusion: `Conclusion for ${title}.`,
    sectionAnswer: "This is a sufficiently detailed saved example answer that explains the decision clearly.",
    assumptions: ["The target user has a recurring need."],
    decisionCriteria: ["Prefer meaningful user value."],
    tradeoffs: ["Start narrow to learn quickly."],
    rationale: "This choice keeps the first version focused and measurable.",
  })),
};

const draftActivity: PracticeDraftActivity = {
  activityType: "practice",
  status: "in-progress",
  id: "session-1",
  mode: "ps",
  question,
  messages: [{ id: "message-1", role: "interviewer", content: "Where would you start?" }],
  startedAt: 1_000,
  updatedAt: 3_000,
  elapsedSeconds: 75,
  progress: 40,
  currentPhase: "segmentation",
  draftAnswer: "I would start with frequent library users.",
};

const completedActivity: CompletedPracticeActivity = {
  activityType: "practice",
  status: "complete",
  id: "session-2",
  mode: "ps",
  question: { ...question, id: "ps-2", prompt: "Improve library discovery" },
  messages: [
    { id: "message-2", role: "interviewer", content: "What is the problem?" },
    { id: "message-3", role: "candidate", content: "Discovery is fragmented." },
  ],
  startedAt: 1_000,
  updatedAt: 2_000,
  elapsedSeconds: 120,
  progress: 100,
  currentPhase: "complete",
  feedback,
};

const exampleActivity: CompletedExampleActivity = {
  activityType: "example",
  status: "complete",
  id: "example-1",
  mode: "ps",
  question: { ...question, id: "ps-3", prompt: "Create a library study tool" },
  walkthrough,
  providerMode: "gemini",
  startedAt: 1_000,
  updatedAt: 1_500,
};

function seedActivities(activities: HistoryActivity[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(activities));
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("HistoryList", () => {
  it("renders practice drafts, completed practices, and saved examples", async () => {
    seedActivities([draftActivity, completedActivity, exampleActivity]);
    render(<HistoryList />);

    expect(await screen.findByText("Practice · In progress")).toBeInTheDocument();
    expect(screen.getByText("Practice · Complete")).toBeInTheDocument();
    expect(screen.getByText("Learn by Example")).toBeInTheDocument();
    expect(screen.getByText("40% complete")).toBeInTheDocument();
    expect(screen.getAllByText("Product Sense")).toHaveLength(3);
    expect(screen.getByText(/7 sections saved/)).toBeInTheDocument();
    expect(screen.getByText(/1 min 15 sec/)).toBeInTheDocument();
    expect(screen.getByText("Where would you start?")).toBeInTheDocument();
  });

  it("links an unfinished practice to its resume URL", async () => {
    seedActivities([draftActivity]);
    render(<HistoryList />);

    expect(await screen.findByRole("link", { name: /resume practice/i }))
      .toHaveAttribute("href", "/practice?resume=session-1");
  });

  it("renders completed practice scorecard and transcript", async () => {
    seedActivities([completedActivity]);
    render(<HistoryList />);

    expect(await screen.findByText("Session scorecard")).toBeInTheDocument();
    expect(screen.getByText("Overall")).toBeInTheDocument();
    expect(screen.getByText("Transcript")).toBeInTheDocument();
    expect(screen.getByText("Discovery is fragmented.")).toBeInTheDocument();
  });

  it("renders every saved example walkthrough section and its details", async () => {
    seedActivities([exampleActivity]);
    render(<HistoryList />);

    await screen.findByText("Framing and game plan");
    for (const section of walkthrough.sections) {
      expect(screen.getByText(section.title)).toBeInTheDocument();
    }
    expect(screen.getAllByText("Model answer")).toHaveLength(7);
    expect(screen.getAllByText("Assumptions")).toHaveLength(7);
    expect(screen.getAllByText("Decision criteria")).toHaveLength(7);
    expect(screen.getAllByText("Tradeoffs")).toHaveLength(7);
    expect(screen.getAllByText("Rationale")).toHaveLength(7);
  });

  it("confirms and deletes only the selected activity", async () => {
    const user = userEvent.setup();
    seedActivities([draftActivity, exampleActivity]);
    localStorage.setItem("other-app", "keep");
    render(<HistoryList />);

    await user.click(await screen.findByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete/i }));

    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]?.id).toBe("example-1");
    expect(localStorage.getItem("other-app")).toBe("keep");
  });

  it("keeps an activity when individual deletion is cancelled", async () => {
    const user = userEvent.setup();
    seedActivities([draftActivity]);
    render(<HistoryList />);

    await user.click(await screen.findByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(loadHistory(localStorage)).toHaveLength(1);
  });

  it("clears all history only after confirmation", async () => {
    const user = userEvent.setup();
    seedActivities([draftActivity, exampleActivity]);
    localStorage.setItem("other-app", "keep");
    render(<HistoryList />);

    await user.click(await screen.findByRole("button", { name: /clear history/i }));
    expect(loadHistory(localStorage)).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /yes, clear/i }));

    expect(loadHistory(localStorage)).toEqual([]);
    expect(localStorage.getItem("other-app")).toBe("keep");
  });

  it("offers Practice and Learn by Example when history is empty", async () => {
    render(<HistoryList />);

    expect(await screen.findByRole("link", { name: /practice/i })).toHaveAttribute("href", "/practice");
    expect(screen.getByRole("link", { name: /learn by example/i })).toHaveAttribute("href", "/example");
  });
});
