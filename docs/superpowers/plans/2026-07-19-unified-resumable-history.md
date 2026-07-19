# Unified Resumable History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one local History timeline for resumable practice drafts, completed practice interviews, completed Learn by Example walkthroughs, and per-entry deletion.

**Architecture:** Replace the completed-practice-only v1 reader with a versioned v2 discriminated-union store and a one-time v1 migration. Practice and Example components write through focused storage functions; History renders each union variant and uses URL-based practice resume IDs.

**Tech Stack:** Next.js 16, React 19, TypeScript 5.9, Zod 4, browser localStorage, Vitest, Testing Library.

## Global Constraints

- Work only inside `/Users/user/codex/PM Practice tool/pm-interview-copilot`.
- Do not add dependencies or change environment configuration.
- Preserve existing completed practice history through migration.
- Keep at most 50 newest activities across all variants.
- Learn by Example entries are completed records; only practice interviews are resumable.
- Do not record failed or partial Learn by Example generations.
- Delete only app-owned local-storage data and preserve unrelated browser keys.
- Preserve unrelated work and avoid unrelated refactoring.
- After all verification succeeds, push the current branch to its configured remote as explicitly requested by the user.

---

### Task 1: Versioned activity storage and migration

**Files:**
- Modify: `src/history/storage.ts`
- Modify: `src/history/storage.test.ts`

**Interfaces:**
- Consumes: `InterviewSession`, `ExampleWalkthrough`, `ProviderMode`, and browser-compatible `StorageLike`.
- Produces: `HistoryActivity`, `PracticeDraftActivity`, `CompletedPracticeActivity`, `CompletedExampleActivity`, `loadHistory`, `savePracticeDraft`, `saveCompletedPractice`, `saveCompletedExample`, `loadPracticeDraft`, `deleteHistoryEntry`, and `clearHistory`.

- [ ] **Step 1: Replace the existing storage tests with failing union and migration tests**

Add factories for an active session, completed session, and walkthrough, then specify the API exactly:

```ts
it("migrates valid v1 practice entries once", () => {
  localStorage.setItem(LEGACY_HISTORY_KEY, JSON.stringify([legacyCompleted]));
  expect(loadHistory(localStorage)[0]).toMatchObject({
    activityType: "practice",
    status: "complete",
    id: "session-1",
  });
  expect(localStorage.getItem(HISTORY_KEY)).not.toBeNull();
});

it("keeps valid siblings when one v2 entry is invalid", () => {
  localStorage.setItem(HISTORY_KEY, JSON.stringify([
    completedPracticeActivity,
    { id: "broken", activityType: "example" },
  ]));
  expect(loadHistory(localStorage).map((item) => item.id)).toEqual(["session-1"]);
});

it("upserts a draft and replaces it on completion", () => {
  expect(savePracticeDraft(localStorage, activeSession, 42, "unfinished text")).toBe(true);
  expect(loadPracticeDraft(localStorage, activeSession.id)).toMatchObject({
    elapsedSeconds: 42,
    draftAnswer: "unfinished text",
  });
  expect(saveCompletedPractice(localStorage, completedSession)).toBe(true);
  expect(loadHistory(localStorage)).toHaveLength(1);
  expect(loadHistory(localStorage)[0]).toMatchObject({ status: "complete" });
});

it("stores separate completed examples and deletes one by id", () => {
  saveCompletedExample(localStorage, question, walkthrough, "gemini", "example-1", 2_000);
  saveCompletedExample(localStorage, question, walkthrough, "gemini", "example-2", 3_000);
  expect(deleteHistoryEntry(localStorage, "example-1")).toBe(true);
  expect(loadHistory(localStorage).map((item) => item.id)).toEqual(["example-2"]);
});

it("clears both app history versions and preserves unrelated keys", () => {
  localStorage.setItem(LEGACY_HISTORY_KEY, "[]");
  localStorage.setItem(HISTORY_KEY, "[]");
  localStorage.setItem("other-app", "keep");
  expect(clearHistory(localStorage)).toBe(true);
  expect(localStorage.getItem(LEGACY_HISTORY_KEY)).toBeNull();
  expect(localStorage.getItem(HISTORY_KEY)).toBeNull();
  expect(localStorage.getItem("other-app")).toBe("keep");
});
```

Also cover newest-first ordering, ID deduplication, the shared 50-entry limit, malformed JSON, and an existing empty v2 value preventing a repeated v1 import.

- [ ] **Step 2: Run the focused storage test and verify RED**

Run: `./node_modules/.bin/vitest run src/history/storage.test.ts`

Expected: FAIL because the v2 constants, union fields, and focused write/delete functions do not exist.

- [ ] **Step 3: Implement the v2 union schemas and focused storage functions**

Use these public shapes and signatures:

```ts
export const LEGACY_HISTORY_KEY = "pm-interview-copilot:history:v1";
export const HISTORY_KEY = "pm-interview-copilot:history:v2";

export type PracticeDraftActivity = {
  activityType: "practice";
  status: "in-progress";
  id: string;
  mode: QuestionMode;
  question: Question;
  messages: SessionMessage[];
  startedAt: number;
  updatedAt: number;
  elapsedSeconds: number;
  progress: number;
  currentPhase: string;
  draftAnswer: string;
};

export type CompletedPracticeActivity = Omit<PracticeDraftActivity, "status" | "draftAnswer"> & {
  status: "complete";
  feedback: Feedback;
};

export type CompletedExampleActivity = {
  activityType: "example";
  status: "complete";
  id: string;
  mode: QuestionMode;
  question: Question;
  walkthrough: ExampleWalkthrough;
  providerMode?: ProviderMode;
  startedAt: number;
  updatedAt: number;
};

export type HistoryActivity =
  | PracticeDraftActivity
  | CompletedPracticeActivity
  | CompletedExampleActivity;

export function loadHistory(storage: StorageLike): HistoryActivity[];
export function savePracticeDraft(
  storage: StorageLike,
  session: InterviewSession,
  elapsedSeconds: number,
  draftAnswer: string,
): boolean;
export function saveCompletedPractice(storage: StorageLike, session: InterviewSession): boolean;
export function saveCompletedExample(
  storage: StorageLike,
  question: Question,
  walkthrough: ExampleWalkthrough,
  providerMode?: ProviderMode,
  id?: string,
  now?: number,
): boolean;
export function loadPracticeDraft(storage: StorageLike, id: string): PracticeDraftActivity | undefined;
export function deleteHistoryEntry(storage: StorageLike, id: string): boolean;
export function clearHistory(storage: StorageLike): boolean;
```

Implement an internal `writeActivities` that deduplicates by ID, sorts by `updatedAt` descending, slices to 50, validates, and catches storage exceptions. Parse v2 entries individually. If v2 is absent, parse valid legacy entries individually, add `activityType: "practice"` and `updatedAt: startedAt + elapsedSeconds * 1000`, write v2 even when migration produces `[]`, and return it.

- [ ] **Step 4: Run the focused storage test and verify GREEN**

Run: `./node_modules/.bin/vitest run src/history/storage.test.ts`

Expected: PASS with all storage tests green.

- [ ] **Step 5: Commit the storage contract**

```bash
git add src/history/storage.ts src/history/storage.test.ts
git commit -m "feat: add versioned activity history storage"
```

### Task 2: Practice autosave and URL resume

**Files:**
- Modify: `src/components/practice/practice-experience.tsx`
- Modify: `src/components/practice/interview-room.tsx`
- Create: `src/components/practice/practice-experience.test.tsx`
- Create: `src/components/practice/interview-room.test.tsx`

**Interfaces:**
- Consumes: `savePracticeDraft`, `saveCompletedPractice`, and `loadPracticeDraft` from Task 1.
- Produces: `InterviewRoom` props `initialElapsedSeconds` and `initialDraft`; `/practice?resume=<id>` hydration; automatic draft persistence.

- [ ] **Step 1: Write failing resume and autosave component tests**

In `practice-experience.test.tsx`, seed localStorage and render with a resume query:

```ts
it("loads an in-progress practice from the resume query", async () => {
  savePracticeDraft(localStorage, activeSession, 125, "my unfinished answer");
  window.history.replaceState({}, "", "/practice?resume=session-1");
  render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);
  expect(await screen.findByRole("heading", { name: question.prompt })).toBeInTheDocument();
  expect(screen.getByDisplayValue("my unfinished answer")).toBeInTheDocument();
  expect(screen.getByText("02:05")).toBeInTheDocument();
});

it("falls back to setup for a missing resume id", () => {
  window.history.replaceState({}, "", "/practice?resume=missing");
  render(<PracticeExperience questions={[question]} categories={categories} companies={[]} />);
  expect(screen.getByRole("button", { name: /start interview/i })).toBeInTheDocument();
});
```

In `interview-room.test.tsx`, mock the opening request and fake timers:

```ts
it("autosaves elapsed time and unsent text", async () => {
  vi.useFakeTimers();
  renderRoom({ initialElapsedSeconds: 40, initialDraft: "" });
  fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "draft text" } });
  await act(async () => vi.advanceTimersByTimeAsync(1_000));
  expect(loadPracticeDraft(localStorage, "session-1")).toMatchObject({
    elapsedSeconds: 41,
    draftAnswer: "draft text",
  });
});

it("saves and exits without deleting the draft", async () => {
  renderRoom({ initialElapsedSeconds: 20, initialDraft: "partial" });
  await userEvent.click(screen.getByRole("button", { name: /save & exit/i }));
  expect(loadPracticeDraft(localStorage, "session-1")).toBeDefined();
  expect(onPracticeAnother).toHaveBeenCalled();
});
```

Add a completion test asserting the same ID changes to `status: "complete"` and only one activity remains.

- [ ] **Step 2: Run the focused practice tests and verify RED**

Run: `./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx src/components/practice/interview-room.test.tsx`

Expected: FAIL because resume initialization, initial elapsed/draft props, autosave, and Save & exit do not exist.

- [ ] **Step 3: Implement resume hydration and autosave**

In `PracticeExperience`, hydrate once on mount from `new URLSearchParams(window.location.search).get("resume")`; convert the draft activity back to an `InterviewSession` and retain `{ elapsedSeconds, draftAnswer }` in the local active state. Starting a new interview uses zero elapsed time and an empty draft.

Change `InterviewRoom` to accept and initialize these values:

```ts
initialElapsedSeconds?: number;
initialDraft?: string;
```

Initialize `draft` and `elapsedSeconds` from the props. Add one effect that calls `savePracticeDraft(window.localStorage, session, elapsedSeconds, draft)` whenever those values change while the session is active. Add a `pagehide` listener that writes the latest values from refs. Change **Exit interview** to **Save & exit**, save synchronously before invoking `onPracticeAnother`, and replace `saveSession` with `saveCompletedPractice` after feedback succeeds.

Do not request a new opening turn when a resumed session already has messages. Remove the `resume` query from browser history after a valid draft is loaded so subsequent setup navigation cannot reopen it accidentally.

- [ ] **Step 4: Run the focused practice tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx src/components/practice/interview-room.test.tsx`

Expected: PASS with resume, autosave, exit, and completion tests green.

- [ ] **Step 5: Commit resumable practice**

```bash
git add src/components/practice/practice-experience.tsx src/components/practice/interview-room.tsx src/components/practice/practice-experience.test.tsx src/components/practice/interview-room.test.tsx
git commit -m "feat: autosave and resume practice interviews"
```

### Task 3: Save successful Learn by Example walkthroughs

**Files:**
- Modify: `src/components/example/example-coach.tsx`
- Modify: `src/components/example/example-coach.test.tsx`

**Interfaces:**
- Consumes: `saveCompletedExample` from Task 1.
- Produces: one completed example activity for each successful validated generation.

- [ ] **Step 1: Add failing persistence assertions to ExampleCoach tests**

Extend the successful-generation test and add a failure regression:

```ts
expect(loadHistory(localStorage)).toHaveLength(1);
expect(loadHistory(localStorage)[0]).toMatchObject({
  activityType: "example",
  status: "complete",
  mode: "ps",
  question: { id: question.id },
  walkthrough,
});

it("does not save a failed example request", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
    error: "Gemini could not generate this answer.",
    errorKind: "generic",
    retryable: true,
  }, 502)));
  render(<ExampleCoach questions={[question]} />);
  fireEvent.click(screen.getByRole("button", { name: /start guided answer/i }));
  await screen.findByRole("alert");
  expect(loadHistory(localStorage)).toEqual([]);
});
```

Clear localStorage in test setup and assert that two separate successful generations create two IDs.

- [ ] **Step 2: Run the focused example test and verify RED**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: FAIL because successful walkthroughs are not written to History.

- [ ] **Step 3: Save only after a successful complete response**

After `response.ok` and `result.data` are confirmed, call:

```ts
setProviderMode(result.providerMode);
setWalkthrough(result.data);
saveCompletedExample(
  window.localStorage,
  target,
  result.data,
  result.providerMode,
);
```

Do not call storage from loading, catch, error-response, or retry-countdown paths.

- [ ] **Step 4: Run the focused example test and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: PASS with success, repeated generation, loading, failure, and quota tests green.

- [ ] **Step 5: Commit example history logging**

```bash
git add src/components/example/example-coach.tsx src/components/example/example-coach.test.tsx
git commit -m "feat: save generated examples to history"
```

### Task 4: Unified History UI and individual deletion

**Files:**
- Modify: `src/components/history/history-list.tsx`
- Create: `src/components/history/history-list.test.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `HistoryActivity`, `loadHistory`, `deleteHistoryEntry`, and `clearHistory` from Task 1.
- Produces: variant cards/details, `/practice?resume=<id>` links, per-entry confirmation, and unified empty state.

- [ ] **Step 1: Write failing History rendering and deletion tests**

Seed all three variants and assert their labels and details:

```ts
it("renders practice drafts, completed practices, and saved examples", async () => {
  seedActivities([draftActivity, completedActivity, exampleActivity]);
  render(<HistoryList />);
  expect(await screen.findByText("Practice · In progress")).toBeInTheDocument();
  expect(screen.getByText("Practice · Complete")).toBeInTheDocument();
  expect(screen.getByText("Learn by Example")).toBeInTheDocument();
});

it("links an unfinished practice to its resume URL", async () => {
  seedActivities([draftActivity]);
  render(<HistoryList />);
  expect(await screen.findByRole("link", { name: /resume practice/i }))
    .toHaveAttribute("href", "/practice?resume=session-1");
});

it("confirms and deletes only the selected activity", async () => {
  seedActivities([draftActivity, exampleActivity]);
  render(<HistoryList />);
  await userEvent.click(await screen.findByRole("button", { name: /delete/i }));
  await userEvent.click(screen.getByRole("button", { name: /yes, delete/i }));
  expect(loadHistory(localStorage)).toHaveLength(1);
  expect(localStorage.getItem("other-app")).toBe("keep");
});
```

Also assert completed scorecard/transcript rendering, all seven example section titles, delete cancellation, clear-all confirmation, and Practice plus Learn by Example links in the empty state.

- [ ] **Step 2: Run the focused History test and verify RED**

Run: `./node_modules/.bin/vitest run src/components/history/history-list.test.tsx`

Expected: FAIL because the component only supports completed practice entries and has no individual delete action.

- [ ] **Step 3: Refactor HistoryList around the discriminated union**

Keep selection by stable ID and derive the selected activity from the current `items` array. Render variant-specific card metadata and split detail rendering into focused local components:

```tsx
function HistoryDetail({ item }: { item: HistoryActivity }) {
  if (item.activityType === "example") return <ExampleHistoryDetail item={item} />;
  if (item.status === "in-progress") return <PracticeDraftDetail item={item} />;
  return <CompletedPracticeDetail item={item} />;
}
```

`PracticeDraftDetail` includes `href={`/practice?resume=${encodeURIComponent(item.id)}`}`. `ExampleHistoryDetail` maps all walkthrough sections and renders conclusion, model answer, assumptions, decision criteria, tradeoffs, and rationale. The delete confirmation calls `deleteHistoryEntry`, removes only the selected ID from component state after success, and selects the next newest remaining item. Clear-all keeps its existing separate confirmation.

Update empty-state copy to mention saved practices and examples and include links to `/practice` and `/example`. Add focused CSS for activity badges, card controls, resume/delete actions, in-progress progress display, and saved example sections while reusing existing visual tokens and responsive breakpoints.

- [ ] **Step 4: Run the focused History test and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/history/history-list.test.tsx`

Expected: PASS with all variant, resume, delete, clear, and empty-state tests green.

- [ ] **Step 5: Commit the unified History UI**

```bash
git add src/components/history/history-list.tsx src/components/history/history-list.test.tsx app/globals.css
git commit -m "feat: show and manage all history activities"
```

### Task 5: Full regression verification and push

**Files:**
- Verify: all modified source, test, and documentation files

**Interfaces:**
- Consumes: the complete feature from Tasks 1–4.
- Produces: a verified branch pushed to its configured upstream.

- [ ] **Step 1: Run the full automated test suite**

Run: `./node_modules/.bin/vitest run`

Expected: all test files and tests PASS with zero failures.

- [ ] **Step 2: Run lint**

Run: `./node_modules/.bin/eslint .`

Expected: exit code 0 with no lint errors.

- [ ] **Step 3: Run the production build**

Run: `./node_modules/.bin/next build`

Expected: exit code 0 and all application routes compile successfully.

- [ ] **Step 4: Perform the browser acceptance flow**

Run the local app and verify: start a practice; enter unsent text; choose Save & exit; open History; resume the same ID with transcript, elapsed time, progress, and draft intact; complete it and confirm no duplicate; generate one example; open its seven saved sections from History without a network request; cancel one deletion; confirm another deletion; clear history and confirm unrelated localStorage remains.

- [ ] **Step 5: Review the final diff and repository state**

Run: `git diff HEAD~4 --check`

Expected: no whitespace errors.

Run: `git status --short`

Expected: no unintended or uncommitted files.

- [ ] **Step 6: Push the verified branch**

Run: `git push`

Expected: the configured upstream branch advances to the final verified commit.
