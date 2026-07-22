# Task 2 Report: Practice autosave and URL resume

## Scope delivered

- Loads a saved in-progress practice activity from `/practice?resume=<id>`.
- Restores its session transcript, elapsed time, and unsent answer; removes a valid `resume` query after hydration.
- Starts new interviews at zero elapsed time with an empty draft.
- Autosaves active practice state whenever the session, timer, or draft changes and synchronously on `pagehide`.
- Replaces **Exit interview** with **Save & exit**, saving before returning to setup.
- Saves feedback-complete interviews with `saveCompletedPractice`, which replaces the same draft ID rather than creating a second activity.
- Keeps the existing opening-turn guard: resumed sessions with messages do not request another opening turn.

## TDD evidence

### Baseline

Command:

```text
npm run test:run
```

Result before changes:

```text
Test Files  18 passed (18)
Tests  79 passed (79)
```

### RED

Tests were added first in the two requested new component test files. Then this focused command was run before production changes:

```text
./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx src/components/practice/interview-room.test.tsx
```

Observed result:

```text
Test Files  2 failed (2)
Tests  3 failed | 2 passed (5)
```

The failures were the intended missing behaviors:

- no stored draft after advancing the timer with unsent text;
- no **Save & exit** button;
- a valid resume URL rendered setup instead of the saved interview.

### GREEN

After the minimal implementation, the same focused command passed:

```text
Test Files  2 passed (2)
Tests  5 passed (5)
```

The focused tests cover resume hydration, missing-ID fallback, timer/draft autosave, Save & exit retention, and completion replacing the one activity with the same session ID.

## Final verification

```text
npm run test:run
Test Files  20 passed (20)
Tests  84 passed (84)

npm run lint
exit 0

git diff --check
exit 0
```

## Files changed

- `src/components/practice/practice-experience.tsx`
- `src/components/practice/interview-room.tsx`
- `src/components/practice/practice-experience.test.tsx`
- `src/components/practice/interview-room.test.tsx`
- `.superpowers/sdd/task-2-report.md`

## Self-review

- Uses only `loadPracticeDraft`, `savePracticeDraft`, and `saveCompletedPractice`; no storage schema or migration code changed, so completed-practice migration and the global 50-item limit remain governed by the reviewed storage layer.
- `loadPracticeDraft` only returns in-progress practice activities, so examples and completed practices are never resumed.
- Resume hydration happens once on mount, removes `resume` only after finding a valid draft, and retains other query parameters/hash fragments.
- Autosave is limited to active sessions. Completion writes the completed variant, replacing the shared ID and preventing duplicate draft/complete activities.
- The pagehide handler reads an effect-maintained ref containing the latest session, draft, and elapsed values.
- No dependencies or environment configuration changed. The code and test diff is limited to the Task 2 practice flow.

## Concerns

None. Browser-visible behavior is covered by component tests; no external API calls are needed for resume or autosave.

## Review follow-up: stale completion ref and resume opening request

### RED

Tests were added before the production fix:

- `src/components/practice/interview-room.test.tsx` dispatches `pagehide` from the completed-record storage write, at the boundary before the completion handler returns, and asserts that the same session remains `status: "complete"`.
- `src/components/practice/practice-experience.test.tsx` resumes a seeded draft with existing messages and explicitly asserts that `fetch` is not called for a duplicate opening turn.

Focused command:

```text
./node_modules/.bin/vitest run src/components/practice/practice-experience.test.tsx src/components/practice/interview-room.test.tsx
```

Observed RED:

```text
Test Files  1 failed | 1 passed (2)
Tests  1 failed | 6 passed (7)
```

The failing completion-boundary assertion observed `status: "in-progress"` instead of `status: "complete"`, demonstrating that `pagehide` overwrote the completed record with a draft.

### Fix

- `updateSession` now updates `latestPractice.current.session` synchronously before scheduling React state and parent updates.
- Completion calls `updateSession(completed)` before `saveCompletedPractice`, so the `pagehide` handler observes a complete session and cannot write an active draft over it.
- The existing effect continues to refresh the ref with the latest session, draft, and elapsed time after committed state changes.

### GREEN

The same focused command after the fix:

```text
Test Files  2 passed (2)
Tests  7 passed (7)
```

### Final verification

```text
npm run test:run
Test Files  20 passed (20)
Tests  86 passed (86)

npm run lint
exit 0

git diff --check
exit 0
```

Review concerns: None.
