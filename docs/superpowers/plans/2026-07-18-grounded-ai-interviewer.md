# Grounded AI Interviewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make OpenAI interview turns respond to the candidate's actual answer, generate coherent full-section exemplar answers, and make voice permission failures actionable.

**Architecture:** Keep the existing server-only provider abstraction. Strengthen structured contracts and prompts so every OpenAI turn is transcript-grounded, pass previous example sections back to the provider for continuity, and render a polished answer plus visible reasoning summaries. Browser speech recognition remains local; denied and unsupported states receive explicit recovery guidance.

**Tech Stack:** Next.js App Router, TypeScript, OpenAI Responses API, Zod structured outputs, React, Vitest, Testing Library.

## Global Constraints

- `OPENAI_API_KEY` remains server-only and must never enter source control, browser storage, or client bundles.
- `OPENAI_MODEL` remains configurable and defaults to `gpt-5-mini`.
- Never request or display hidden chain-of-thought; show conclusions, assumptions, decision criteria, tradeoffs, and concise rationale.
- Keep deterministic mock mode available and label it clearly as a demo fallback.
- Do not upload or persist audio.

---

### Task 1: Transcript-grounded interviewer turns

**Files:**
- Modify: `src/ai/prompts/interviewer.ts`
- Modify: `src/ai/schemas.ts`
- Modify: `src/ai/providers/mock.ts`
- Modify: `src/components/practice/interview-room.tsx`
- Test: `src/ai/prompts/interviewer.test.ts`
- Test: `src/ai/providers/mock.test.ts`

**Interfaces:**
- Consumes: `InterviewContext` with `question`, `mode`, and ordered `transcript`.
- Produces: `InterviewerTurn` with `message`, `phase`, `progress`, `responseType`, and optional `answerSignal`.

- [ ] **Step 1: Write failing prompt and schema tests**

```ts
expect(buildInterviewerPrompt(context)).toContain("latest candidate answer");
expect(interviewerTurnSchema.parse(turn).responseType).toBe("probe");
```

- [ ] **Step 2: Run the focused tests and confirm failure**

Run: `node_modules/.bin/vitest run src/ai/prompts/interviewer.test.ts src/ai/providers/mock.test.ts`

Expected: FAIL because `responseType` and the grounding requirements do not exist.

- [ ] **Step 3: Implement the structured turn and prompt contract**

Add:

```ts
responseType: z.enum(["open", "probe", "advance", "clarify", "complete"]),
answerSignal: z.string().trim().min(1).max(220).optional(),
```

Require the model to inspect the latest candidate answer, identify one concrete covered or missing signal, and make the visible question reference that signal when probing. Do not expose scores during the interview.

- [ ] **Step 4: Update mock turns and the UI label**

Return valid `responseType` values from the mock provider and label mock sessions as `Demo mode — scripted prompts` so users do not mistake them for AI analysis.

- [ ] **Step 5: Run focused tests and commit**

Run: `node_modules/.bin/vitest run src/ai/prompts/interviewer.test.ts src/ai/providers/mock.test.ts`

Expected: PASS.

Commit: `feat: ground interviewer turns in candidate answers`

---

### Task 2: Complete, coherent Learn by Example answers

**Files:**
- Modify: `src/ai/schemas.ts`
- Modify: `src/ai/types.ts`
- Modify: `src/ai/prompts/example.ts`
- Modify: `src/ai/providers/mock.ts`
- Modify: `src/components/example/example-coach.tsx`
- Modify: `app/api/example/route.ts`
- Test: `src/ai/prompts/example.test.ts`
- Test: `src/ai/schemas.test.ts`
- Test: `src/ai/providers/mock.test.ts`

**Interfaces:**
- Consumes: question, mode, section index, changed assumption, and `previousSections: ExampleSection[]`.
- Produces: `ExampleSection` with `sectionAnswer`, `assumptions`, `decisionCriteria`, `tradeoffs`, `rationale`, `progress`, and `isComplete`.

- [ ] **Step 1: Write failing continuity and completeness tests**

```ts
expect(exampleSectionSchema.parse(section).sectionAnswer.length).toBeGreaterThan(80);
expect(buildExamplePrompt("ps")).toContain("complete candidate-quality answer");
```

- [ ] **Step 2: Run focused tests and confirm failure**

Run: `node_modules/.bin/vitest run src/ai/prompts/example.test.ts src/ai/schemas.test.ts src/ai/providers/mock.test.ts`

Expected: FAIL because the richer section fields and continuity input do not exist.

- [ ] **Step 3: Extend the validated example contract**

Add:

```ts
sectionAnswer: z.string().trim().min(40).max(1_800),
decisionCriteria: z.array(z.string().trim().min(1).max(180)).max(4),
```

Pass `previousSections` through the request schema and provider interface so each section builds on earlier decisions.

- [ ] **Step 4: Strengthen the example prompt and UI**

Require a polished spoken answer for the current section plus visible assumptions, criteria, tradeoffs, and rationale. Render `sectionAnswer` as the main exemplar and the other fields as a compact reasoning summary. Keep pause, continue, change assumption, and ask-why controls.

- [ ] **Step 5: Run focused tests and commit**

Run: `node_modules/.bin/vitest run src/ai/prompts/example.test.ts src/ai/schemas.test.ts src/ai/providers/mock.test.ts`

Expected: PASS.

Commit: `feat: generate complete guided example answers`

---

### Task 3: Actionable voice states and documentation

**Files:**
- Modify: `src/voice/use-speech-recognition.ts`
- Modify: `src/components/practice/interview-room.tsx`
- Modify: `app/globals.css`
- Modify: `README.md`
- Test: `src/voice/capabilities.test.ts`

**Interfaces:**
- Consumes: native `SpeechRecognition`/`webkitSpeechRecognition` events.
- Produces: `unsupported`, `requesting`, `listening`, `processing`, `denied`, and `error` UI states without losing typed text.

- [ ] **Step 1: Add failing voice-copy tests**

```ts
expect(getSpeechRecognitionErrorMessage("not-allowed")).toMatch(/Chrome|Safari|browser settings/i);
```

- [ ] **Step 2: Run the focused test and confirm failure**

Run: `node_modules/.bin/vitest run src/voice/capabilities.test.ts`

Expected: FAIL because the reusable error mapper does not exist.

- [ ] **Step 3: Implement explicit state copy**

Move recognition error mapping into a testable helper. Show requesting/listening/processing status beside the microphone button. For denied permission, explain that the user must allow microphone access in browser settings or open the hosted app in Chrome/Safari. Preserve the existing typed answer.

- [ ] **Step 4: Update documentation**

Document that the Codex in-app browser may deny microphone access, Chrome/Safari support varies, no audio is uploaded, and OpenAI mode requires a private server-side key.

- [ ] **Step 5: Run all verification and commit**

Run:

```bash
node_modules/.bin/vitest run
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint .
node_modules/.bin/next build
```

Expected: all commands exit 0.

Commit: `fix: make voice permission states actionable`

---

### Task 4: Live verification and GitHub handoff

**Files:**
- Verify only unless a regression is found.

**Interfaces:**
- Consumes: local mock mode and OpenAI-compatible server request shapes.
- Produces: verified practice, example, history, and voice fallback flows.

- [ ] **Step 1: Verify the live practice flow**

Start the app, submit two meaningfully different answers, and confirm the UI clearly labels scripted mock mode. With an API key configured privately by the user, confirm the next question references the latest answer.

- [ ] **Step 2: Verify Learn by Example**

Confirm each section contains a substantive candidate answer and reasoning summary, prior choices remain coherent, and ask-why answers use the current section.

- [ ] **Step 3: Verify voice fallback**

Confirm denied permission displays recovery instructions and typing remains usable.

- [ ] **Step 4: Push after user approval**

Push the verified commits to `origin/main`. Do not deploy until the user explicitly approves publishing the updated version.
