import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Question } from "@/src/questions/types";
import { loadHistory } from "@/src/history/storage";
import { ExampleCoach, formatRetryDuration } from "./example-coach";

const question: Question = {
  id: "ps-library",
  prompt: "Design a product for libraries",
  mode: "ps",
  category: "Design a product",
  sourceCategory: "Product Sense",
  company: "Example",
  sourceUrl: "https://example.test/questions",
};

const sectionDetails = {
  conclusion: "Prioritize one clear choice and carry it through the answer.",
  sectionAnswer:
    "I would prioritize university students who conduct research every week, then keep that segment and its discovery problem consistent through the solution, release, and measurement choices.",
  assumptions: ["The interviewer accepts a university-focused first market."],
  decisionCriteria: ["Frequency of need", "Severity of friction"],
  tradeoffs: ["Depth of need over broad initial reach"],
  rationale: "The choice is concrete, testable, and connected to a repeated user problem.",
};

const walkthrough = {
  sections: [
    { phase: "framing", title: "Framing and game plan" },
    { phase: "motivation", title: "Product motivation" },
    { phase: "segmentation", title: "User segmentation" },
    { phase: "problem", title: "Prioritized problem" },
    { phase: "solution", title: "Solutions and prioritization" },
    { phase: "v1", title: "Version one" },
    { phase: "metrics", title: "Success metrics and risks" },
  ].map((section) => ({ ...section, ...sectionDetails })),
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

beforeEach(() => localStorage.clear());

describe("ExampleCoach", () => {
  it("formats retry durations with readable calendar units", () => {
    expect(formatRetryDuration(93_784)).toBe("1 day, 2 hours, 3 minutes, 4 seconds");
    expect(formatRetryDuration(65_880)).toBe("18 hours, 18 minutes, 0 seconds");
    expect(formatRetryDuration(3_661)).toBe("1 hour, 1 minute, 1 second");
    expect(formatRetryDuration(45)).toBe("45 seconds");
    expect(formatRetryDuration(0)).toBe("0 seconds");
  });

  it("requests, renders, and saves each successful complete answer", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: walkthrough, providerMode: "gemini" }))
      .mockResolvedValueOnce(jsonResponse({ data: walkthrough, providerMode: "gemini" }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(screen.getByRole("button", { name: /start guided answer/i }));

    expect(await screen.findByText("Success metrics and risks")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(7);
    expect(screen.getAllByText("Model answer")).toHaveLength(7);
    expect(screen.getAllByText("Assumptions")).toHaveLength(7);
    expect(screen.getAllByText("Decision criteria")).toHaveLength(7);
    expect(screen.getAllByText("Tradeoffs")).toHaveLength(7);
    expect(screen.getAllByText("Rationale")).toHaveLength(7);
    expect(screen.queryByRole("button", { name: /continue/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/ask the copilot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/change an assumption/i)).not.toBeInTheDocument();
    expect(screen.getByText("Gemini Free tier connected")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(loadHistory(localStorage)).toHaveLength(1);
    expect(loadHistory(localStorage)[0]).toMatchObject({
      activityType: "example",
      status: "complete",
      mode: "ps",
      question: { id: question.id },
      walkthrough,
    });

    await user.click(screen.getByRole("button", { name: /choose another question/i }));
    await user.click(screen.getByRole("button", { name: /start guided answer/i }));
    await screen.findByText("Success metrics and risks");

    const savedExamples = loadHistory(localStorage);
    expect(savedExamples).toHaveLength(2);
    expect(savedExamples[0]?.id).not.toBe(savedExamples[1]?.id);

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody).toEqual({
      action: "generate",
      mode: "ps",
      question: "Design a product for libraries",
    });
  });

  it("generates and saves a typed custom question in the selected mode", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: walkthrough, providerMode: "gemini" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(
      screen.getByRole("button", { name: "Analytical Thinking" }),
    );
    await user.click(screen.getByRole("button", { name: "Write your own" }));
    const start = screen.getByRole("button", { name: /start guided answer/i });
    expect(start).toBeDisabled();
    await user.type(
      screen.getByRole("textbox", { name: "Your question" }),
      "  Define success for airport pickup  ",
    );
    await user.click(start);

    await screen.findByText("Success metrics and risks");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      action: "generate",
      mode: "at",
      question: "Define success for airport pickup",
    });
    expect(loadHistory(localStorage)[0]).toMatchObject({
      activityType: "example",
      mode: "at",
      question: {
        prompt: "Define success for airport pickup",
        category: "Custom question",
      },
    });
  });

  it("keeps custom text when returning to setup", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ data: walkthrough, providerMode: "gemini" }),
        ),
    );
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(screen.getByRole("button", { name: "Write your own" }));
    await user.type(
      screen.getByRole("textbox", { name: "Your question" }),
      "Design a better school lunch",
    );
    await user.click(
      screen.getByRole("button", { name: /start guided answer/i }),
    );
    await screen.findByText("Success metrics and risks");
    await user.click(
      screen.getByRole("button", { name: /choose another question/i }),
    );

    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue(
      "Design a better school lunch",
    );
  });

  it("shows a loading state while the complete answer is generated", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(screen.getByRole("button", { name: /start guided answer/i }));

    expect(screen.getByText(/generating your complete answer/i)).toBeInTheDocument();
    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("keeps the question and allows a manual retry after an API failure", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        error: "Gemini could not generate this answer. Please try again.",
        errorKind: "generic",
        retryable: true,
      }, 502))
      .mockResolvedValueOnce(jsonResponse({ data: walkthrough, providerMode: "gemini" }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(screen.getByRole("button", { name: /start guided answer/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Gemini could not generate");
    expect(loadHistory(localStorage)).toEqual([]);
    expect(screen.getByRole("heading", { name: question.prompt })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /regenerate answer/i }));
    expect(await screen.findByText("Success metrics and risks")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(loadHistory(localStorage)).toHaveLength(1);
  });

  it("does not save a failed example request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      error: "Gemini could not generate this answer.",
      errorKind: "generic",
      retryable: true,
    }, 502)));
    const user = userEvent.setup();
    render(<ExampleCoach questions={[question]} />);

    await user.click(screen.getByRole("button", { name: /start guided answer/i }));
    await screen.findByRole("alert");

    expect(loadHistory(localStorage)).toEqual([]);
  });

  it("explains temporary overload and counts down before retrying", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-19T12:00:00.000Z"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      error: "Gemini is temporarily busy. Try again when the timer ends.",
      errorKind: "overloaded",
      retryable: true,
      retryAt: Date.now() + 2_000,
    }, 503)));
    render(<ExampleCoach questions={[question]} />);

    fireEvent.click(screen.getByRole("button", { name: /start guided answer/i }));
    await act(async () => Promise.resolve());
    await act(async () => Promise.resolve());

    const retry = screen.getByRole("button", { name: /regenerate answer/i });
    expect(screen.getByRole("heading", { name: "Gemini is busy" })).toBeInTheDocument();
    expect(screen.getByText("Try again in 2 seconds")).toBeInTheDocument();
    expect(retry).toBeDisabled();

    await act(async () => vi.advanceTimersByTimeAsync(2_000));
    expect(retry).toBeEnabled();
  });

  it("counts down locally before enabling a quota retry", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-19T12:00:00.000Z"));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      error: "Gemini's free quota is temporarily unavailable. Try again when the timer ends.",
      errorKind: "quota",
      retryable: true,
      retryAt: Date.now() + 2_000,
    }, 429));
    vi.stubGlobal("fetch", fetchMock);
    render(<ExampleCoach questions={[question]} />);

    fireEvent.click(screen.getByRole("button", { name: /start guided answer/i }));
    await act(async () => Promise.resolve());
    await act(async () => Promise.resolve());

    const retry = screen.getByRole("button", { name: /regenerate answer/i });
    expect(retry).toBeDisabled();
    expect(screen.getByText("Try again in 2 seconds")).toBeInTheDocument();
    expect(loadHistory(localStorage)).toEqual([]);

    await act(async () => vi.advanceTimersByTimeAsync(2_000));
    expect(retry).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(loadHistory(localStorage)).toEqual([]);
  });
});
