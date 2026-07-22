# Final History Polish and Readable Countdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a natural-language quota countdown, close the two final History review gaps, verify the branch, and push it.

**Architecture:** Keep countdown formatting as a pure function in the existing ExampleCoach module. Resolve the late-feedback race with an exit ref, and complete existing History variant rendering without changing storage schemas or routes.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library.

## Global Constraints

- Do not add dependencies or change environment configuration.
- Do not change quota timing or retry behavior.
- Preserve the reviewed v2 history storage schema and migration behavior.
- Preserve unrelated work.
- Push only after tests, lint, build, and Git status checks pass.

---

### Task 1: Readable retry countdown

**Files:**
- Modify: `src/components/example/example-coach.tsx`
- Modify: `src/components/example/example-coach.test.tsx`

**Interfaces:**
- Produces: `formatRetryDuration(totalSeconds: number): string`.

- [ ] **Step 1: Add failing formatter and component assertions**

```ts
expect(formatRetryDuration(93_784)).toBe("1 day, 2 hours, 3 minutes, 4 seconds");
expect(formatRetryDuration(65_880)).toBe("18 hours, 18 minutes, 0 seconds");
expect(formatRetryDuration(3_661)).toBe("1 hour, 1 minute, 1 second");
expect(formatRetryDuration(45)).toBe("45 seconds");
expect(formatRetryDuration(0)).toBe("0 seconds");
```

Change the countdown component assertion from `Try again in 2s` to `Try again in 2 seconds`.

- [ ] **Step 2: Verify RED**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: FAIL because `formatRetryDuration` does not exist and the UI still appends `s`.

- [ ] **Step 3: Implement the pure formatter and use it**

```ts
export function formatRetryDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safeSeconds / 86_400);
  const hours = Math.floor((safeSeconds % 86_400) / 3_600);
  const minutes = Math.floor((safeSeconds % 3_600) / 60);
  const seconds = safeSeconds % 60;
  const units = [
    [days, "day"],
    [hours, "hour"],
    [minutes, "minute"],
    [seconds, "second"],
  ] as const;
  const first = units.findIndex(([value]) => value > 0);
  return units.slice(first < 0 ? 3 : first)
    .map(([value, label]) => `${value} ${label}${value === 1 ? "" : "s"}`)
    .join(", ");
}
```

Render `Try again in {formatRetryDuration(remainingSeconds)}`.

- [ ] **Step 4: Verify GREEN and commit**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: PASS.

Commit: `feat: clarify quota retry countdown`.

### Task 2: Final History review fixes

**Files:**
- Modify: `src/components/practice/interview-room.tsx`
- Modify: `src/components/practice/interview-room.test.tsx`
- Modify: `src/components/history/history-list.tsx`
- Modify: `src/components/history/history-list.test.tsx`

**Interfaces:**
- Consumes: existing v2 history activity variants and storage operations.
- Produces: late-feedback cancellation after Save & exit and complete activity context in History.

- [ ] **Step 1: Add failing race and context tests**

Add a deferred `/api/feedback` test that clicks **End interview**, then **Save & exit**, resolves feedback, and expects the stored activity to remain `in-progress`.

Add History assertions for:

```ts
expect(screen.getAllByText("Product Sense").length).toBeGreaterThan(0);
expect(screen.getByText("7 sections saved")).toBeInTheDocument();
expect(screen.getByText("1 min 15 sec")).toBeInTheDocument();
expect(screen.getByText("Where would you start?")).toBeInTheDocument();
```

- [ ] **Step 2: Verify RED**

Run: `./node_modules/.bin/vitest run src/components/practice/interview-room.test.tsx src/components/history/history-list.test.tsx`

Expected: FAIL because late feedback still completes an exited draft and required context is missing.

- [ ] **Step 3: Implement the minimal fixes**

Add `const exitRequested = useRef(false)`. Set it before saving/exiting. After the feedback response succeeds and before creating/saving completion, return when `exitRequested.current` is true.

Show the mode label on every History card, use `7 sections saved` for examples, and add elapsed time plus the saved transcript to `PracticeDraftDetail`. Reuse a small `formatElapsedTime` helper for the draft detail.

- [ ] **Step 4: Verify GREEN and commit**

Run: `./node_modules/.bin/vitest run src/components/practice/interview-room.test.tsx src/components/history/history-list.test.tsx`

Expected: PASS.

Commit: `fix: complete resumable history context`.

### Task 3: Final verification and push

**Files:**
- Verify: entire repository state.

**Interfaces:**
- Produces: verified remote branch.

- [ ] **Step 1: Run the full suite**

Run: `./node_modules/.bin/vitest run`

Expected: all tests pass.

- [ ] **Step 2: Run lint and production build**

Run: `./node_modules/.bin/eslint .`

Expected: exit code 0.

Run: `./node_modules/.bin/next build`

Expected: exit code 0 and all routes compile.

- [ ] **Step 3: Restore generated development declaration and inspect state**

Ensure `next-env.d.ts` retains `import "./.next/dev/types/routes.d.ts";`, run `git diff --check`, and verify `git status --short` is clean.

- [ ] **Step 4: Push**

Run: `git push`

Expected: `origin/feat/pm-interview-copilot` advances to the verified local HEAD.
