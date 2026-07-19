# Complete Example Walkthrough Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate and render one complete seven-section senior-PM example using the verified Gemini Free-tier project only.

**Architecture:** A framework module defines each mode's exact seven-section order. One request returns a bounded walkthrough; schemas validate order and normalize generated text to plain text. The Gemini-only route returns safe quota metadata, and React shows all sections at once with manual retry/countdown states.

**Tech Stack:** Next.js, React, TypeScript, Zod, `@google/genai`, Vitest, Testing Library.

## Global Constraints

- Work only in `/Users/user/codex/PM Practice tool/pm-interview-copilot`.
- Do not add packages or edit `.env.local`.
- Require `GEMINI_API_KEY`, use literal `gemini-3.5-flash`, and reject OpenAI/mock selection.
- No automatic retries, mock fallbacks, OpenAI calls, grounding, tools, caching, or batch mode.
- Preserve existing dirty changes unless the final feature supersedes them.

---

### Task 1: Framework and walkthrough contract

**Files:** Create `src/ai/example-framework.ts`, `src/ai/example-framework.test.ts`, `src/ai/plain-text.ts`, `src/ai/plain-text.test.ts`; modify `src/ai/schemas.ts`, `src/ai/schemas.test.ts`.

**Produces:** `getExampleFramework(mode)`, `toPlainText(value)`, `ExampleWalkthrough`, and `validateExampleWalkthrough(mode, value)`.

- [ ] **Step 1: Write the failing order test**

```ts
expect(getExampleFramework("ps").map((item) => item.phase)).toEqual([
  "framing", "motivation", "segmentation", "problem", "solution", "v1", "metrics",
]);
expect(getExampleFramework("at").map((item) => item.phase)).toEqual([
  "framing", "ecosystem", "north-star", "metric-tree", "logic", "tradeoffs", "recommendation",
]);
```

- [ ] **Step 2: Verify RED** — run `pnpm test:run src/ai/example-framework.test.ts`; expect a missing-module failure.

- [ ] **Step 3: Implement the framework and schemas**

Create the exact titles specified in the approved design. Replace one-section completion fields with `exampleWalkthroughSchema = z.object({ sections: z.array(exampleSectionSchema).length(7) }).strict()`. Each section includes `phase`, `title`, `conclusion`, `sectionAnswer` (max 1,400), `assumptions`, `decisionCriteria`, `tradeoffs`, and `rationale`; each list has 1–3 entries. Validate every returned index against the selected framework.

- [ ] **Step 4: Write the failing sanitization and order checks**

```ts
expect(toPlainText("**Choose one**\n- Keep it narrow")).toBe("Choose one\nKeep it narrow");
expect(validateExampleWalkthrough("ps", outOfOrderWalkthrough).success).toBe(false);
```

- [ ] **Step 5: Implement plain-text normalization and verify GREEN** — strip emphasis, headings, and list prefixes at schema preprocessing; run `pnpm test:run src/ai/plain-text.test.ts src/ai/schemas.test.ts src/ai/example-framework.test.ts`; expect PASS.

- [ ] **Step 6: Commit** — stage the Task 1 files and commit `feat: validate complete example walkthroughs`.

### Task 2: Gemini-only whole-answer generation

**Files:** Modify `src/ai/types.ts`, `src/ai/prompts/example.ts`, `src/ai/prompts/example.test.ts`, `src/ai/providers/gemini.ts`, `src/ai/providers/gemini.test.ts`, `src/ai/providers/openai.ts`, `src/ai/providers/mock.ts`, `src/ai/provider.ts`, `src/ai/provider.test.ts`, and `src/ai/provider-mode.ts`.

**Produces:** Strict `{ action: "generate", mode, question }` requests and `generateExampleWalkthrough({ mode, question })`.

- [ ] **Step 1: Write failing prompt/selector tests**

```ts
const prompt = buildExamplePrompt("ps");
expect(prompt).toContain("Return all 7 sections");
expect(prompt).toContain("80-180 words");
expect(prompt).toContain("Do not invent facts");
process.env.AI_PROVIDER = "openai";
expect(() => getAiProvider()).toThrow("Gemini Free tier only");
```

- [ ] **Step 2: Verify RED** — run `pnpm test:run src/ai/prompts/example.test.ts src/ai/provider.test.ts`; expect failures against the current one-section prompt and selector.

- [ ] **Step 3: Implement the compact prompt and provider contract**

The prompt must require all seven exact framework sections, concrete first-person decisions, 80–180 word spoken answers, 1–3 assumptions/criteria/tradeoffs, continuity of segment/problem/goal/metrics, plain text, no fabricated facts, and no hidden reasoning. Gemini returns `exampleWalkthroughSchema` and calls `validateExampleWalkthrough`. Update inactive OpenAI/mock implementations only enough to compile after the interface changes; they remain unselectable.

`getAiProvider()` requires `GEMINI_API_KEY`, rejects any `AI_PROVIDER` other than `gemini`, uses the literal `gemini-3.5-flash`, and does not read OpenAI keys or model overrides.

- [ ] **Step 4: Verify GREEN** — run `pnpm test:run src/ai/prompts/example.test.ts src/ai/provider.test.ts src/ai/providers/gemini.test.ts`; expect PASS and a Gemini schema containing `sections`.

- [ ] **Step 5: Commit** — stage Task 2 files and commit `feat: generate examples with Gemini free tier`.

### Task 3: Safe quota/API errors

**Files:** Create `src/ai/quota.ts`, `src/ai/quota.test.ts`, `app/api/example/route.test.ts`; modify `app/api/example/route.ts`.

**Produces:** `classifyExampleError(error, now?)` and route errors `{ error, retryable, errorKind, retryAt? }`.

- [ ] **Step 1: Write failing classifier tests**

```ts
expect(classifyExampleError(Object.assign(new Error('429 retryDelay: "45s"'), { status: 429 }))).toMatchObject({
  kind: "quota", retryAt: expect.any(Number),
});
expect(classifyExampleError(Object.assign(new Error("GenerateRequestsPerDayPerProjectPerModel-FreeTier"), { status: 429 }))).toMatchObject({
  kind: "daily-quota", retryAt: expect.any(Number),
});
```

- [ ] **Step 2: Verify RED** — run `pnpm test:run src/ai/quota.test.ts`; expect a missing-module failure.

- [ ] **Step 3: Implement safe classification and mapping**

Inspect only status and bounded redacted message text. Parse one `retryDelay` for 429 responses; calculate next midnight Pacific only when the message includes `PerDay`; detect free-tier-unavailable from `FAILED_PRECONDITION` plus `free tier`. Do not return upstream messages or issue retries. The route validates the `generate` request, calls Gemini once, and returns 429 quota, 400 free-tier-unavailable, or 502 generic error responses.

- [ ] **Step 4: Write route tests and verify GREEN**

```ts
expect(await response.json()).toMatchObject({
  errorKind: "quota", retryAt: expect.any(Number), retryable: true,
});
```

Run `pnpm test:run src/ai/quota.test.ts app/api/example/route.test.ts`; expect PASS.

- [ ] **Step 5: Commit** — stage Task 3 files and commit `feat: explain Gemini free tier limits`.

### Task 4: Complete study UI

**Files:** Modify `src/components/example/example-coach.tsx`, `app/globals.css`; create `src/components/example/example-coach.test.tsx`.

**Produces:** One-click full walkthrough, no Continue/Ask-why/assumption controls, and manual retry/countdown state.

- [ ] **Step 1: Write the failing UI test**

```tsx
await user.click(screen.getByRole("button", { name: /start guided answer/i }));
expect(await screen.findByText("Success metrics and risks")).toBeInTheDocument();
expect(screen.queryByRole("button", { name: /continue/i })).not.toBeInTheDocument();
expect(fetch).toHaveBeenCalledTimes(1);
```

Add checks for every section field, Markdown-free text, generic retry, daily-quota copy, and disabled retry during a quota countdown.

- [ ] **Step 2: Verify RED** — run `pnpm test:run src/components/example/example-coach.test.tsx`; expect the current opening/Continue flow to fail.

- [ ] **Step 3: Implement the complete view**

On Start, immediately POST `{ action: "generate", mode, question }`. Replace section-by-section state and all learning tools with a walkthrough state and safe error state. Map the returned seven sections to numbered cards with title, conclusion, model answer, assumptions, decision criteria, tradeoffs, and rationale. Preserve the question on errors.

For `retryAt`, run only a browser-local one-second interval, disable manual retry while time remains, and clear it on unmount. Do not poll or automatically retry. Add focused styles for the loading panel, error panel, timer, and complete cards.

- [ ] **Step 4: Verify GREEN** — run `pnpm test:run src/components/example/example-coach.test.tsx`; expect complete rendering, one request, no Continue, clean text, retry, and countdown checks to pass.

- [ ] **Step 5: Commit** — stage Task 4 files and commit `feat: show complete example walkthroughs`.

### Task 5: Full verification and push

**Files:** Modify only files named in a demonstrated failing check.

- [ ] **Step 1: Run automated verification** — run `pnpm test:run`, `pnpm lint`, and `pnpm build`; each must exit 0.

- [ ] **Step 2: Manually verify Gemini** — run `pnpm dev`; in the browser, generate one Product Sense and one Analytical Thinking answer with the verified Free-tier key. Confirm seven ordered cards, Gemini label, no raw Markdown, no Continue/Ask-why/assumption controls, and safe quota UI if it occurs.

- [ ] **Step 3: Inspect and deliver** — run `git diff --check` and `git status --short`; stage only intended feature files, commit `feat: complete senior PM example walkthroughs`, then run `git push origin feat/pm-interview-copilot`.
