# Unified Resumable History Design

## Goal

Turn History into one local activity timeline containing completed practice interviews, unfinished resumable practice interviews, and completed Learn by Example walkthroughs. Users can resume an unfinished practice or delete any individual activity.

## Scope

The feature applies to Product Sense and Analytical Thinking. Practice interviews are autosaved from the moment they start and remain resumable until completed or deleted. A Learn by Example walkthrough is saved only after all seven validated sections have been generated successfully; examples are completed records and are not resumable.

History remains local to the current browser. There is no account, database, cloud synchronization, or cross-device state. The timeline retains the newest 50 activities across all activity types.

Existing completed practice history must remain available through an automatic migration. No dependencies or environment changes are required.

## Activity Model

Use one versioned `history:v2` local-storage document containing a discriminated union with three valid variants:

- `practice` + `in-progress`: the interview session, elapsed seconds, current progress and phase, transcript, and the current unsent typed answer;
- `practice` + `complete`: the completed interview session, elapsed seconds, transcript, and validated feedback scorecard;
- `example` + `complete`: the selected question, all seven validated walkthrough sections, provider label when available, creation time, and update time.

Every entry has a stable unique ID, mode, question, `startedAt`, and `updatedAt`. Entries are sorted by `updatedAt` descending and deduplicated by ID before the 50-entry limit is applied. Updating or completing a practice replaces the entry with the same ID instead of creating a duplicate. Each successful example generation creates a new entry, including when the same question was generated previously.

The reader validates the outer array and then validates entries individually. An invalid entry is ignored without hiding valid siblings. Malformed JSON produces an empty timeline and does not crash the page.

## Migration and Storage Operations

When `history:v2` does not exist, the loader reads valid entries from `history:v1`, converts each one to `practice` + `complete`, writes the resulting array to `history:v2`, and then treats v2 as authoritative. An existing v2 value, including an empty array, prevents old entries from being imported again. Clearing history removes both keys.

Storage exposes focused operations rather than allowing components to rewrite arrays directly:

- load and migrate activities;
- upsert a practice draft;
- complete an existing practice activity;
- append a completed example;
- load a resumable practice by ID;
- delete one activity by ID;
- clear all history.

Every write is guarded. A storage exception leaves the live activity usable and never clears unrelated browser storage.

## Practice Autosave and Resume

Starting a practice interview immediately creates its in-progress activity. The interview room keeps the draft current after interviewer and candidate turns, phase or progress changes, timer changes, pause changes that affect elapsed time, and debounced changes to the unsent typed answer. A final synchronous save runs on page hide when the browser permits it.

The visible Exit action becomes **Save & exit** and returns to practice setup without deleting the draft. Closing the tab or navigating elsewhere also leaves the saved draft in History.

History links an in-progress practice to `/practice?resume=<activity-id>`. The practice client reads the ID from the URL, loads only an in-progress practice activity, and initializes the interview room with its saved session, elapsed time, and unsent answer. The timer continues from the saved duration. A missing, invalid, deleted, or already completed ID falls back safely to the normal practice setup.

Finishing an interview replaces the in-progress variant with the completed variant and its feedback. The History card then changes from **Practice · In progress** to **Practice · Complete** without leaving a duplicate draft.

## Learn by Example Logging

The example client writes a completed example activity only after the API returns a valid complete walkthrough. Loading states, failed requests, quota failures, and validation errors do not create entries. Choosing another question does not delete a saved walkthrough.

The saved record contains the generated walkthrough itself, so History can render it without another provider request. History never automatically regenerates an example and reopening an entry does not consume quota.

## History Experience

History is a unified newest-first timeline. Every card identifies its activity with one of these labels:

- **Practice · In progress**;
- **Practice · Complete**;
- **Learn by Example**.

Cards also show the interview mode, question, date, and context appropriate to the variant. In-progress practice shows progress and elapsed time. Completed practice shows elapsed time and score. Learn by Example shows that seven sections were saved.

Selecting an in-progress practice shows its current progress, elapsed time, transcript, and a prominent **Resume practice** link. Selecting a completed practice preserves the existing scorecard and transcript. Selecting a Learn by Example activity renders all seven saved sections using the same plain-text presentation fields as the live example page.

Every selected activity has a **Delete** action with an inline confirmation. Confirming deletes only that ID and selects the next available activity; cancelling changes nothing. The existing **Clear history** action remains and continues to require confirmation. The empty state describes all activity types and offers links to Practice and Learn by Example.

## Error Handling

- Storage failures do not interrupt a live practice or generated example.
- A resume URL for an unavailable activity falls back to setup rather than showing a broken room.
- Individually invalid stored entries are skipped.
- Failed or partial example generations are never recorded.
- Deletion and clearing update the UI only when the storage operation succeeds.
- This version does not synchronize deletion or live drafts across multiple browser tabs.

## Testing

Storage tests cover v1 migration, mixed activity loading, per-entry corruption, ordering, deduplication, the 50-entry limit, draft upsert, completion replacement, example append, individual deletion, and clearing both app-owned keys.

Practice component tests cover immediate draft creation, autosave after state and draft changes, Save & exit, loading a valid resume ID, preserving elapsed time and unsent text, safe fallback for an unavailable ID, and replacing the draft on completion.

Learn by Example tests cover one saved activity after successful validated generation, separate entries for repeated successful generations, and no entry for loading or failed generation.

History component tests cover all three card variants, variant-specific details, resume navigation, example section rendering, individual delete confirmation/cancellation, clear-all behavior, and the expanded empty state.

Verification runs the focused red/green tests during implementation, then the complete Vitest suite, ESLint, the production build, and a manual browser flow that starts and exits a practice, resumes it from History, completes it, generates an example, opens the saved example, and deletes individual entries.

## Constraints

- Work only inside `/Users/user/codex/PM Practice tool/pm-interview-copilot`.
- Use the existing Next.js, React, TypeScript, Zod, and browser local-storage stack.
- Do not add dependencies or change environment configuration.
- Preserve existing completed practice history through migration.
- Keep at most 50 newest activities across all variants.
- Learn by Example entries are completed records; only practice interviews are resumable.
- Do not record failed or partial Learn by Example generations.
- Delete only app-owned local-storage data and preserve unrelated browser keys.
- Preserve unrelated work and avoid unrelated refactoring.
