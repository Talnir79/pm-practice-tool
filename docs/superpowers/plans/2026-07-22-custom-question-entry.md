# Custom Question Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a validated Write your own question path to Practice and Learn by Example while preserving the current question-bank flows and History behavior.

**Architecture:** A small question-domain helper creates normal `Question` records for typed prompts, and shared presentational controls render the question-source switch and textarea. `PracticeExperience` and `ExampleCoach` each own their setup state and resolve either a bank question or a custom question before entering their unchanged session/generation pipelines.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library, CSS.

## Global Constraints

- Preserve the existing Product Sense / Analytical Thinking picker in both flows.
- Preserve current question-bank filters, dropdowns, random selection, API calls, retry behavior, and History schema.
- Custom prompts MUST contain 4–1,500 trimmed characters before starting.
- Custom questions MUST be saved and resumable through the existing History functions.
- Custom setup text remains in component state when switching sources or returning from a generated example; it is not persisted across page reloads.
- Do not add automatic PS/AT detection, backend schema changes, dependencies, or unrelated refactors.
- Preserve the untracked `graphify-out/` directory.

---

### Task 1: Shared custom-question domain helper

**Files:**
- Create: `src/questions/custom.ts`
- Create: `src/questions/custom.test.ts`

**Interfaces:**
- Consumes: `Question`, `QuestionMode` from `src/questions/types.ts`.
- Produces: `QuestionSource = "bank" | "custom"`, `CUSTOM_QUESTION_MIN_LENGTH`, `CUSTOM_QUESTION_MAX_LENGTH`, `isValidCustomQuestion(prompt)`, and `createCustomQuestion(mode, prompt, id?)`.

- [ ] **Step 1: Write the failing helper tests**

Create `src/questions/custom.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  createCustomQuestion,
  isValidCustomQuestion,
} from "./custom";

describe("custom questions", () => {
  it("creates a trimmed local question in the selected mode", () => {
    expect(createCustomQuestion("at", "  Define success for a library app  ", "question-1"))
      .toEqual({
        id: "custom-question-1",
        prompt: "Define success for a library app",
        mode: "at",
        category: "Custom question",
        sourceCategory: "Custom question",
        sourceUrl: "local://custom-question",
      });
  });

  it("accepts only 4 to 1500 trimmed characters", () => {
    expect(isValidCustomQuestion(" abc ")).toBe(false);
    expect(isValidCustomQuestion(" abcd ")).toBe(true);
    expect(isValidCustomQuestion("x".repeat(1_500))).toBe(true);
    expect(isValidCustomQuestion("x".repeat(1_501))).toBe(false);
  });

  it("rejects invalid custom prompts", () => {
    expect(() => createCustomQuestion("ps", "abc", "question-1"))
      .toThrow("Custom question must be between 4 and 1,500 characters");
  });
});
```

- [ ] **Step 2: Run the helper test and verify RED**

Run: `./node_modules/.bin/vitest run src/questions/custom.test.ts`

Expected: FAIL because `src/questions/custom.ts` does not exist.

- [ ] **Step 3: Implement the helper**

Create `src/questions/custom.ts`:

```ts
import type { Question, QuestionMode } from "./types";

export type QuestionSource = "bank" | "custom";

export const CUSTOM_QUESTION_MIN_LENGTH = 4;
export const CUSTOM_QUESTION_MAX_LENGTH = 1_500;

export function isValidCustomQuestion(prompt: string) {
  const length = prompt.trim().length;
  return length >= CUSTOM_QUESTION_MIN_LENGTH && length <= CUSTOM_QUESTION_MAX_LENGTH;
}

export function createCustomQuestion(
  mode: QuestionMode,
  prompt: string,
  id: string = crypto.randomUUID(),
): Question {
  const trimmedPrompt = prompt.trim();
  if (!isValidCustomQuestion(trimmedPrompt)) {
    throw new Error("Custom question must be between 4 and 1,500 characters.");
  }

  return {
    id: `custom-${id}`,
    prompt: trimmedPrompt,
    mode,
    category: "Custom question",
    sourceCategory: "Custom question",
    sourceUrl: "local://custom-question",
  };
}
```

- [ ] **Step 4: Run the helper test and verify GREEN**

Run: `./node_modules/.bin/vitest run src/questions/custom.test.ts`

Expected: 3 tests PASS.

- [ ] **Step 5: Commit the helper**

```bash
git add src/questions/custom.ts src/questions/custom.test.ts
git commit -m "feat: add custom question model"
```

### Task 2: Shared question-source setup controls

**Files:**
- Create: `src/components/question-source-controls.tsx`
- Create: `src/components/question-source-controls.test.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `QuestionSource`, `CUSTOM_QUESTION_MAX_LENGTH` from `src/questions/custom.ts`.
- Produces: `QuestionSourcePicker({ value, onChange })` and `CustomQuestionField({ value, onChange })`.

- [ ] **Step 1: Write the failing controls test**

Create `src/components/question-source-controls.test.tsx` with focused tests that render the source picker and custom field, then verify:

- Clicking `Write your own` calls `onChange("custom")`.
- The active source exposes `aria-pressed="true"`.
- The textarea has the accessible name `Your question`, enforces `maxLength={1500}`, renders its current count, and reports edited text through `onChange`.

- [ ] **Step 2: Run the controls test and verify RED**

Run: `./node_modules/.bin/vitest run src/components/question-source-controls.test.tsx`

Expected: FAIL because `src/components/question-source-controls.tsx` does not exist.

- [ ] **Step 3: Add the shared presentational controls**

Create `src/components/question-source-controls.tsx`:

```tsx
import {
  CUSTOM_QUESTION_MAX_LENGTH,
  type QuestionSource,
} from "@/src/questions/custom";

export function QuestionSourcePicker({
  value,
  onChange,
}: {
  value: QuestionSource;
  onChange: (source: QuestionSource) => void;
}) {
  return (
    <div className="question-source-picker" aria-label="Question source">
      <SourceButton active={value === "bank"} label="Question bank" onClick={() => onChange("bank")} />
      <SourceButton active={value === "custom"} label="Write your own" onClick={() => onChange("custom")} />
    </div>
  );
}

export function CustomQuestionField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="custom-question-field">
      Your question
      <textarea
        maxLength={CUSTOM_QUESTION_MAX_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type the interview question you want to practice…"
        value={value}
      />
      <span>{value.length.toLocaleString()} / 1,500 characters · Minimum 4</span>
    </label>
  );
}

function SourceButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      aria-pressed={active}
      className={active ? "question-source-option question-source-option--active" : "question-source-option"}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}
```

Add focused styles to `app/globals.css` beside the setup controls:

```css
.question-source-picker { display: flex; gap: 8px; margin: 0 0 22px; }
.question-source-option { background: transparent; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); cursor: pointer; font-size: 12px; font-weight: 800; padding: 10px 16px; }
.question-source-option:hover { background: white; color: var(--ink); }
.question-source-option--active { background: var(--accent-soft); border-color: var(--accent); color: var(--accent-dark); }
.custom-question-field { color: var(--muted); display: grid; font-size: 12px; font-weight: 750; gap: 8px; }
.custom-question-field textarea { min-height: 116px; padding: 14px; resize: vertical; width: 100%; }
.custom-question-field > span { font-size: 11px; font-weight: 500; text-align: right; }
```

- [ ] **Step 4: Run the controls test and lint, then verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/question-source-controls.test.tsx && ./node_modules/.bin/eslint src/components/question-source-controls.tsx src/components/question-source-controls.test.tsx src/questions/custom.ts`

Expected: focused tests PASS and lint exits 0 with no findings.

- [ ] **Step 5: Commit the controls**

```bash
git add src/components/question-source-controls.tsx src/components/question-source-controls.test.tsx app/globals.css
git commit -m "feat: add custom question controls"
```

### Task 3: Practice custom-question flow

**Files:**
- Modify: `src/components/practice/setup-panel.tsx`
- Modify: `src/components/practice/practice-experience.tsx`
- Modify: `src/components/practice/practice-experience.test.tsx`

**Interfaces:**
- Consumes: shared controls, `QuestionSource`, `createCustomQuestion`, and `isValidCustomQuestion`.
- Produces: Practice setup that starts either a random bank question or the typed custom question.

- [ ] **Step 1: Write the failing Practice integration tests**

Update `practice-experience.test.tsx` to import `userEvent` and add:

```tsx
it("starts a practice interview with a typed custom question", async () => {
  const user = userEvent.setup();
  render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);

  await user.click(screen.getByRole("button", { name: "Write your own" }));
  const start = screen.getByRole("button", { name: /start interview/i });
  expect(start).toBeDisabled();

  await user.type(screen.getByRole("textbox", { name: "Your question" }), "  Improve a city bus app  ");
  expect(start).toBeEnabled();
  await user.click(start);

  expect(screen.getByRole("heading", { name: "Improve a city bus app" })).toBeInTheDocument();
});

it("preserves custom text while switching question sources", async () => {
  const user = userEvent.setup();
  render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);

  await user.click(screen.getByRole("button", { name: "Write your own" }));
  await user.type(screen.getByRole("textbox", { name: "Your question" }), "Improve airport pickup");
  await user.click(screen.getByRole("button", { name: "Question bank" }));
  expect(screen.getByLabelText("Category")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Write your own" }));

  expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue("Improve airport pickup");
});
```

- [ ] **Step 2: Run Practice tests and verify RED**

Run: `./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx`

Expected: FAIL because the Write your own control and custom field do not exist.

- [ ] **Step 3: Extend `SetupPanel`**

Add props for `questionSource`, `customQuestion`, `customQuestionValid`, `onQuestionSourceChange`, and `onCustomQuestionChange`. Render `QuestionSourcePicker` after the mode picker. Render the existing `.filter-grid` only for `bank`; otherwise render `CustomQuestionField`.

For the footer, render `Your question is ready` when custom input is valid and `Write at least 4 characters` when it is not. Disable Start when custom input is invalid or when bank mode has zero eligible questions. Render the existing no-match alert only in bank mode.

- [ ] **Step 4: Resolve the selected Practice question**

In `PracticeExperience`, add:

```ts
const [questionSource, setQuestionSource] = useState<QuestionSource>("bank");
const [customQuestion, setCustomQuestion] = useState("");
const customQuestionValid = isValidCustomQuestion(customQuestion);
```

Change `startInterview` to:

```ts
const question = questionSource === "custom"
  ? createCustomQuestion(filters.mode, customQuestion)
  : pickRandomQuestion(questions, filters, previousId);
```

Pass the new state and callbacks to `SetupPanel`. Only assign `previousId` for a resolved question; all session creation and resume behavior remains unchanged.

- [ ] **Step 5: Run Practice tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx src/interview/session.test.ts src/history/storage.test.ts`

Expected: all focused tests PASS.

- [ ] **Step 6: Commit the Practice flow**

```bash
git add src/components/practice/setup-panel.tsx src/components/practice/practice-experience.tsx src/components/practice/practice-experience.test.tsx
git commit -m "feat: practice custom questions"
```

### Task 4: Learn by Example custom-question flow

**Files:**
- Modify: `src/components/example/example-coach.tsx`
- Modify: `src/components/example/example-coach.test.tsx`

**Interfaces:**
- Consumes: shared controls, `QuestionSource`, `createCustomQuestion`, and `isValidCustomQuestion`.
- Produces: Learn by Example setup that generates and saves either the selected bank question or the typed custom question.

- [ ] **Step 1: Write the failing Learn by Example tests**

Add:

```tsx
it("generates and saves a typed custom question in the selected mode", async () => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: walkthrough, providerMode: "gemini" }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<ExampleCoach questions={[question]} />);

  await user.click(screen.getByRole("button", { name: "Analytical Thinking" }));
  await user.click(screen.getByRole("button", { name: "Write your own" }));
  const start = screen.getByRole("button", { name: /start guided answer/i });
  expect(start).toBeDisabled();
  await user.type(screen.getByRole("textbox", { name: "Your question" }), "  Define success for airport pickup  ");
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
    question: { prompt: "Define success for airport pickup", category: "Custom question" },
  });
});

it("keeps custom text when returning to setup", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ data: walkthrough, providerMode: "gemini" })));
  const user = userEvent.setup();
  render(<ExampleCoach questions={[question]} />);

  await user.click(screen.getByRole("button", { name: "Write your own" }));
  await user.type(screen.getByRole("textbox", { name: "Your question" }), "Design a better school lunch");
  await user.click(screen.getByRole("button", { name: /start guided answer/i }));
  await screen.findByText("Success metrics and risks");
  await user.click(screen.getByRole("button", { name: /choose another question/i }));

  expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue("Design a better school lunch");
});
```

- [ ] **Step 2: Run Example tests and verify RED**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: FAIL because the Write your own control and custom field do not exist.

- [ ] **Step 3: Implement Example source state and resolution**

Add `questionSource`, `customQuestion`, and `customQuestionValid` state to `ExampleCoach`. Render `QuestionSourcePicker` after the mode picker and conditionally render the current dropdown or `CustomQuestionField`.

Resolve the start target with:

```ts
const target = questionSource === "custom"
  ? createCustomQuestion(mode, customQuestion)
  : selected;
```

Return early if no target. Disable Start when custom input is invalid or no bank question exists. Do not clear custom source or text in `chooseAnotherQuestion`, so returning to setup preserves the draft. Keep `generateWalkthrough`, retries, History saving, and bank selection unchanged.

- [ ] **Step 4: Run Example tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx src/history/storage.test.ts`

Expected: all focused tests PASS.

- [ ] **Step 5: Commit the Example flow**

```bash
git add src/components/example/example-coach.tsx src/components/example/example-coach.test.tsx
git commit -m "feat: example custom questions"
```

### Task 5: Full verification and browser QA

**Files:**
- Verify only; no planned production changes.

**Interfaces:**
- Consumes: completed Tasks 1–4.
- Produces: fresh evidence for behavior, accessibility, responsive setup layout, tests, lint, and build.

- [ ] **Step 1: Run automated verification**

```bash
./node_modules/.bin/vitest run
./node_modules/.bin/eslint .
./node_modules/.bin/next build
```

Expected: all commands exit 0 with no test failures, lint errors, or build errors.

- [ ] **Step 2: Verify Practice in the browser**

At `http://127.0.0.1:3000/practice`, switch to Write your own, confirm the Start button is disabled below four trimmed characters, enter a valid question, start, and verify the active interview heading uses the trimmed custom prompt.

- [ ] **Step 3: Verify Learn by Example in the browser**

At `http://127.0.0.1:3000/example`, switch to Analytical Thinking and Write your own, enter a valid question, and verify generation starts with the custom heading. Return to setup and confirm the custom text remains.

- [ ] **Step 4: Verify final scope**

Run: `git status --short && git diff --check`

Expected: only the pre-existing untracked `graphify-out/` remains; no whitespace errors.
