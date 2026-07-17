# PM Interview Practice Copilot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a polished local-first PS/AT mock interview app that conducts adaptive section-by-section interviews through typed or spoken answers and returns concise rubric feedback.

**Architecture:** A Next.js App Router project keeps the OpenAI API key in server-only route handlers while client components manage the conversational UI, browser speech APIs, and local history. Domain behavior is isolated in typed modules for questions, rubrics, schemas, prompts, providers, interview state, and storage so it can be tested without the browser or network.

**Tech Stack:** Next.js, React, strict TypeScript, Zod, OpenAI SDK, Vitest, React Testing Library, ESLint, pnpm, Web Speech APIs.

## Global Constraints

- Work only inside `pm-interview-copilot/`; do not modify `compound-engineering-plugin/`.
- No authentication, payments, database, deployment setup, dark mode, PDF upload, Template Coach, or unrelated features.
- Keep `OPENAI_API_KEY` server-only and automatically use a deterministic mock provider when it is absent.
- Store completed history in browser `localStorage` only.
- Do not request, store, or display hidden chain-of-thought.
- Keep rubric definitions and prompt templates in dedicated editable source files.
- Preserve the last valid local question snapshot when a refresh fails.

---

### Task 1: Project scaffold and test harness

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `eslint.config.mjs`
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Create: `.gitignore`
- Create: `.env.example`

**Interfaces:**
- Consumes: the bundled Node and pnpm executables.
- Produces: `pnpm dev`, `pnpm lint`, `pnpm test`, `pnpm test:run`, and `pnpm build` commands plus the `@/*` source alias.

- [ ] **Step 1: Add the minimal Next.js and Vitest package manifest**

```json
{
  "name": "pm-interview-copilot",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "test": "vitest",
    "test:run": "vitest run"
  },
  "dependencies": {
    "next": "latest",
    "openai": "latest",
    "react": "latest",
    "react-dom": "latest",
    "zod": "latest"
  },
  "devDependencies": {
    "@eslint/eslintrc": "latest",
    "@testing-library/jest-dom": "latest",
    "@testing-library/react": "latest",
    "@testing-library/user-event": "latest",
    "@types/node": "latest",
    "@types/react": "latest",
    "@types/react-dom": "latest",
    "eslint": "latest",
    "eslint-config-next": "latest",
    "jsdom": "latest",
    "typescript": "latest",
    "vitest": "latest"
  }
}
```

- [ ] **Step 2: Add strict compiler, lint, Next, test, environment, and ignore configuration**

Use strict TypeScript with `@/* -> ./*`, JSDOM tests with `vitest.setup.ts`, Next Core Web Vitals lint rules, `OPENAI_API_KEY=` and `OPENAI_MODEL=gpt-5-mini` in `.env.example`, and ignore `.next`, `node_modules`, coverage, `.env*` except `.env.example`, and generated question temp files.

- [ ] **Step 3: Install dependencies and verify the empty harness**

Run: `/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/pnpm install`

Run: `/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback/pnpm test:run --passWithNoTests`

Expected: dependency installation succeeds and Vitest exits with zero failures.

- [ ] **Step 4: Commit the scaffold**

```bash
git add package.json pnpm-lock.yaml tsconfig.json next.config.ts eslint.config.mjs vitest.config.ts vitest.setup.ts .gitignore .env.example
git commit -m "chore: scaffold interview copilot"
```

### Task 2: Question domain, source snapshot, and randomization

**Files:**
- Create: `src/questions/types.ts`
- Create: `src/questions/random.ts`
- Create: `src/questions/questions.json`
- Create: `src/questions/source.ts`
- Create: `src/questions/random.test.ts`
- Create: `scripts/import-questions.mjs`

**Interfaces:**
- Produces: `Question`, `QuestionMode`, `QuestionFilters`, `filterQuestions(questions, filters)`, and `pickRandomQuestion(questions, filters, previousId, random?)`.
- Produces: a source-attributed JSON snapshot and a safe `pnpm import:questions` refresh command.

- [ ] **Step 1: Write failing randomization tests**

```ts
import { describe, expect, it } from "vitest";
import { filterQuestions, pickRandomQuestion } from "./random";
import type { Question } from "./types";

const questions: Question[] = [
  { id: "ps-1", prompt: "Design a library product", mode: "ps", category: "Design", sourceCategory: "Product Sense", company: "Meta", sourceUrl: "https://docs.google.com/" },
  { id: "ps-2", prompt: "Improve podcasts", mode: "ps", category: "Improve", sourceCategory: "Product Sense", company: "Netflix", sourceUrl: "https://docs.google.com/" },
  { id: "at-1", prompt: "Set goals for Stories", mode: "at", category: "Goal setting", sourceCategory: "Execution", company: "Meta", sourceUrl: "https://docs.google.com/" }
];

describe("question selection", () => {
  it("filters by mode, category, and company", () => {
    expect(filterQuestions(questions, { mode: "ps", category: "Design", company: "Meta" })).toEqual([questions[0]]);
  });

  it("does not immediately repeat when another option exists", () => {
    expect(pickRandomQuestion(questions, { mode: "ps" }, "ps-1", () => 0)?.id).toBe("ps-2");
  });

  it("returns undefined for an empty result", () => {
    expect(pickRandomQuestion(questions, { mode: "at", company: "Netflix" }, undefined, () => 0)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `pnpm test:run src/questions/random.test.ts`

Expected: FAIL because `./random` and `./types` do not exist.

- [ ] **Step 3: Implement the question types and selection functions**

```ts
export type QuestionMode = "ps" | "at";
export interface Question { id: string; prompt: string; mode: QuestionMode; category: string; sourceCategory: string; company?: string; sourceUrl: string; }
export interface QuestionFilters { mode: QuestionMode; category?: string; company?: string; }

export function filterQuestions(questions: Question[], filters: QuestionFilters): Question[] {
  return questions.filter((question) => question.mode === filters.mode && (!filters.category || question.category === filters.category) && (!filters.company || question.company === filters.company));
}

export function pickRandomQuestion(questions: Question[], filters: QuestionFilters, previousId?: string, random: () => number = Math.random): Question | undefined {
  const eligible = filterQuestions(questions, filters);
  const pool = eligible.length > 1 ? eligible.filter((question) => question.id !== previousId) : eligible;
  return pool[Math.floor(random() * pool.length)];
}
```

- [ ] **Step 4: Import and normalize the readable source into `questions.json`**

The importer validates the seven expected headers, normalizes an explicit allowlist of PS and AT source categories, discards empty and unrelated rows, generates stable hash-based IDs, writes only after successful validation, and prints row totals. The committed JSON stores the source sheet URL on every record.

- [ ] **Step 5: Run question tests and importer validation**

Run: `pnpm test:run src/questions/random.test.ts`

Expected: 3 passing tests.

- [ ] **Step 6: Commit question data and behavior**

```bash
git add package.json scripts/import-questions.mjs src/questions
git commit -m "feat: add source-backed interview questions"
```

### Task 3: Rubrics and validated AI contracts

**Files:**
- Create: `src/rubrics/types.ts`
- Create: `src/rubrics/product-sense.ts`
- Create: `src/rubrics/analytical-thinking.ts`
- Create: `src/ai/schemas.ts`
- Create: `src/ai/schemas.test.ts`

**Interfaces:**
- Produces: `PS_RUBRIC`, `AT_RUBRIC`, `interviewerTurnSchema`, `feedbackSchema`, `exampleSectionSchema`, and inferred contract types.

- [ ] **Step 1: Write failing schema tests**

```ts
import { describe, expect, it } from "vitest";
import { feedbackSchema, interviewerTurnSchema } from "./schemas";

describe("AI contracts", () => {
  it("accepts a bounded interviewer turn", () => {
    expect(interviewerTurnSchema.parse({ phase: "segmentation", message: "Which segment would you prioritize, and why?", progress: 42, waitingForUser: true, isComplete: false, rationaleCode: "missing_priority" })).toMatchObject({ phase: "segmentation" });
  });

  it("rejects feedback without specific next actions", () => {
    const result = feedbackSchema.safeParse({ overallScore: 3, dimensions: [], whatWorked: [], whatToImprove: [], nextActions: [] });
    expect(result.success).toBe(false);
  });

  it("rejects scores outside the 1 to 5 range", () => {
    const result = feedbackSchema.safeParse({ overallScore: 8, dimensions: [], whatWorked: ["Clear structure"], whatToImprove: ["Define the metric"], nextActions: ["Practice metric definitions", "State one guardrail"] });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run schema tests and verify RED**

Run: `pnpm test:run src/ai/schemas.test.ts`

Expected: FAIL because `src/ai/schemas.ts` does not exist.

- [ ] **Step 3: Implement dedicated rubrics and strict Zod schemas**

Scores are integers from 1 to 5. Feedback requires 1–8 dimension rows, 1–4 evidence-based worked/improve items, and 2–3 next actions. Interview turns use a bounded message, progress from 0–100, and an explicit waiting/completion state.

- [ ] **Step 4: Run schema tests and verify GREEN**

Run: `pnpm test:run src/ai/schemas.test.ts`

Expected: 3 passing tests.

- [ ] **Step 5: Commit contracts and rubrics**

```bash
git add src/ai src/rubrics
git commit -m "feat: define interview rubrics and AI contracts"
```

### Task 4: Prompts, providers, and server routes

**Files:**
- Create: `src/ai/types.ts`
- Create: `src/ai/prompts/interviewer.ts`
- Create: `src/ai/prompts/feedback.ts`
- Create: `src/ai/prompts/example.ts`
- Create: `src/ai/providers/mock.ts`
- Create: `src/ai/providers/openai.ts`
- Create: `src/ai/provider.ts`
- Create: `src/ai/providers/mock.test.ts`
- Create: `app/api/interview/route.ts`
- Create: `app/api/feedback/route.ts`
- Create: `app/api/example/route.ts`

**Interfaces:**
- Produces: `AiProvider` with `nextInterviewTurn`, `generateFeedback`, `nextExampleSection`, and `answerExampleQuestion`.
- Produces: `getAiProvider()` that selects OpenAI only when `OPENAI_API_KEY` exists.
- Routes accept bounded Zod-validated payloads and return validated contract JSON.

- [ ] **Step 1: Write failing deterministic mock-provider tests**

Test that PS starts with assumptions, AT starts with framing, repeated calls advance to the requested phase, and generated feedback has exactly 2–3 actions and validates against `feedbackSchema`.

- [ ] **Step 2: Run mock-provider tests and verify RED**

Run: `pnpm test:run src/ai/providers/mock.test.ts`

Expected: FAIL because the provider modules do not exist.

- [ ] **Step 3: Implement prompt templates and providers**

The OpenAI provider uses `responses.parse` with Zod-backed structured outputs and a configurable `OPENAI_MODEL` default. Prompts include the selected rubric and bounded transcript, ask one question per turn, forbid coaching during practice, and request no hidden reasoning. The mock provider uses the same schemas.

- [ ] **Step 4: Implement thin validated route handlers**

Each route validates input, calls one provider method, parses output again, and returns `{ data, providerMode }`. Errors return a stable `{ error, retryable }` body without raw provider output or secrets.

- [ ] **Step 5: Run provider and schema tests**

Run: `pnpm test:run src/ai`

Expected: all AI contract and provider tests pass.

- [ ] **Step 6: Commit AI integration**

```bash
git add app/api src/ai
git commit -m "feat: add adaptive interviewer providers"
```

### Task 5: Practice experience and feedback rendering

**Files:**
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/practice/page.tsx`
- Create: `src/components/app-shell.tsx`
- Create: `src/components/practice/setup-panel.tsx`
- Create: `src/components/practice/interview-room.tsx`
- Create: `src/components/practice/feedback-scorecard.tsx`
- Create: `src/components/practice/feedback-scorecard.test.tsx`
- Create: `src/interview/session.ts`
- Create: `src/interview/session.test.ts`

**Interfaces:**
- Produces: `InterviewSession`, `createInterviewSession`, `appendCandidateTurn`, `appendInterviewerTurn`, and `completeInterview`.
- Produces: `FeedbackScorecard({ feedback })` rendering all validated scorecard sections.

- [ ] **Step 1: Write the failing feedback-rendering test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeedbackScorecard } from "./feedback-scorecard";

it("renders scores, evidence, improvements, and next actions", () => {
  render(<FeedbackScorecard feedback={{ overallScore: 4, dimensions: [{ id: "segmentation", label: "Segmentation", score: 4, observation: "Prioritized by motivation." }], whatWorked: ["Compared three segments."], whatToImprove: ["Quantify underserved need."], nextActions: ["Practice reach versus need", "State a persona constraint"] }} />);
  expect(screen.getByText("4/5")).toBeInTheDocument();
  expect(screen.getByText("What worked")).toBeInTheDocument();
  expect(screen.getByText("Quantify underserved need.")).toBeInTheDocument();
  expect(screen.getByText("Practice reach versus need")).toBeInTheDocument();
});
```

- [ ] **Step 2: Write failing interview-session state tests**

Test initial question state, alternating interviewer/candidate turns, completion, and preserving transcript when a route retry fails.

- [ ] **Step 3: Run the focused tests and verify RED**

Run: `pnpm test:run src/components/practice/feedback-scorecard.test.tsx src/interview/session.test.ts`

Expected: FAIL because components and session functions do not exist.

- [ ] **Step 4: Implement session state, setup, interview room, and scorecard**

The client renders one persistent question, timer, progress, transcript, composer, retry-safe errors, end-interview control, and final scorecard. It sends candidate turns to `/api/interview` and the complete transcript to `/api/feedback`.

- [ ] **Step 5: Run practice tests and verify GREEN**

Run: `pnpm test:run src/components/practice src/interview`

Expected: all practice tests pass.

- [ ] **Step 6: Commit the practice flow**

```bash
git add app src/components src/interview
git commit -m "feat: build conversational practice flow"
```

### Task 6: Voice input, example mode, and local history

**Files:**
- Create: `src/voice/types.ts`
- Create: `src/voice/use-speech-recognition.ts`
- Create: `src/voice/use-speech-synthesis.ts`
- Create: `src/voice/capabilities.test.ts`
- Create: `app/example/page.tsx`
- Create: `src/components/example/example-coach.tsx`
- Create: `src/history/storage.ts`
- Create: `src/history/storage.test.ts`
- Create: `app/history/page.tsx`
- Create: `src/components/history/history-list.tsx`

**Interfaces:**
- Produces: browser-safe voice hooks with explicit capability and permission/error states.
- Produces: `loadHistory`, `saveSession`, and `clearHistory` using a versioned `pm-interview-copilot:history:v1` key.
- Produces: guided example UI with continue, change-assumption, and ask-question actions.

- [ ] **Step 1: Write failing capability and history tests**

Test unsupported speech detection, prefixed recognition detection, malformed history recovery, valid session persistence, and clearing only the app history key.

- [ ] **Step 2: Run focused tests and verify RED**

Run: `pnpm test:run src/voice src/history`

Expected: FAIL because voice and history modules do not exist.

- [ ] **Step 3: Implement voice adapters and history storage**

Recognition retains editable interim/final text, exposes denied/error states, and never removes typed content. Speech synthesis cancels the current utterance before reading another. Storage uses Zod parsing and catches quota/security failures.

- [ ] **Step 4: Implement Learn by Example and History screens**

Example mode pauses after every validated section and shows concise conclusions, assumptions, tradeoffs, and rationale. History displays completed sessions and uses an inline confirmation before clearing.

- [ ] **Step 5: Run focused tests and verify GREEN**

Run: `pnpm test:run src/voice src/history`

Expected: all voice and history tests pass.

- [ ] **Step 6: Commit voice, example, and history flows**

```bash
git add app/example app/history src/voice src/history src/components/example src/components/history
git commit -m "feat: add voice examples and local history"
```

### Task 7: Visual polish, accessibility, documentation, and final verification

**Files:**
- Create: `app/globals.css`
- Create: `README.md`
- Modify: `app/layout.tsx`
- Modify: `src/components/**/*.tsx`

**Interfaces:**
- Consumes: all prior screens and components.
- Produces: responsive, keyboard-accessible layouts and complete setup/limitations documentation.

- [ ] **Step 1: Add the visual system and responsive states**

Define warm off-white, ink, blue-violet, mint, and coral design tokens; use subtle grain-free gradients, soft borders, generous spacing, visible focus rings, reduced-motion rules, mobile composer ergonomics, and a centered desktop workspace. Keep contrast WCAG-readable and avoid dark mode.

- [ ] **Step 2: Add README setup and source documentation**

Document bundled or system Node 20+, `pnpm install`, `pnpm dev`, `OPENAI_API_KEY`, `OPENAI_MODEL`, automatic mock mode, source-access results, question refresh behavior, browser voice support, local-only history, no uploads, and known limitations.

- [ ] **Step 3: Run formatting-independent code quality checks**

Run: `pnpm lint`

Expected: zero ESLint errors.

Run: `pnpm test:run`

Expected: all tests pass with zero failures.

Run: `pnpm build`

Expected: Next.js production build completes successfully.

- [ ] **Step 4: Inspect the app at mobile and desktop widths**

Run `pnpm dev`, verify `/practice`, `/example`, and `/history` at approximately 390px and 1440px, exercise mock interview completion, voice unsupported state, history save/clear, keyboard focus, and console logs. Fix any observed issue through a failing test when behavior is involved.

- [ ] **Step 5: Commit polish and documentation**

```bash
git add app src README.md
git commit -m "feat: polish and document interview copilot"
```

- [ ] **Step 6: Record final evidence**

Run: `git status --short`

Expected: no uncommitted files.

Record exact versions, commands, test counts, build result, source-access outcomes, and any remaining blocker for the final handoff.
