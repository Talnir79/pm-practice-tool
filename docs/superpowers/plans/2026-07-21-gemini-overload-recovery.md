# Gemini Overload Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recover Learn by Example generation from transient Gemini capacity errors and report a truthful, retryable 503 when recovery is exhausted.

**Architecture:** Keep recovery inside the Gemini provider so every Gemini workflow benefits from the same bounded behavior: retry the configured primary model once, then try the free-tier Flash-Lite fallback only for transient upstream availability errors. Extend the existing error classifier and Example API/UI contract with an `overloaded` kind for the final failure path.

**Tech Stack:** Next.js 16 route handlers, TypeScript, React 19, `@google/genai`, Zod, Vitest, Testing Library.

## Global Constraints

- Remain Gemini-free-tier-only; do not call OpenAI or a paid-only Gemini capability.
- Primary model is `GEMINI_MODEL`, defaulting to `gemini-3.5-flash`.
- Free-tier fallback model is `gemini-3.1-flash-lite`.
- Retry/fallback only transient upstream availability errors (`500`, `502`, `503`, or `504`); never retry quota, authentication, region, request, JSON, or schema failures.
- Do not expose raw provider errors, prompts, request data, or API keys to the browser.
- Preserve unrelated user files, including the untracked `graphify-out/` directory.

---

### Task 1: Provider-level retry and free-tier fallback

**Files:**
- Modify: `src/ai/providers/gemini.test.ts`
- Modify: `src/ai/providers/gemini.ts`
- Modify: `src/ai/provider.ts`

**Interfaces:**
- Consumes: `GeminiGenerate(request: GeminiGenerationRequest): Promise<string>` and provider `GEMINI_MODEL` configuration.
- Produces: `createGeminiProvider(apiKey, { model?, fallbackModel?, generate?, client?, retryDelayMs?, sleep? })` with bounded transient recovery.

- [ ] **Step 1: Write failing provider recovery tests**

Add tests that inject `generate` and `sleep`:

```ts
it("retries the primary model once after a transient availability error", async () => {
  const generate = vi.fn<GeminiGenerate>()
    .mockRejectedValueOnce(Object.assign(new Error("UNAVAILABLE"), { status: 503 }))
    .mockResolvedValueOnce(JSON.stringify(validTurn));
  const sleep = vi.fn().mockResolvedValue(undefined);
  const provider = createGeminiProvider("test-key", {
    model: "gemini-primary",
    fallbackModel: "gemini-fallback",
    retryDelayMs: 1_000,
    sleep,
    generate,
  });

  await provider.nextInterviewTurn({ mode: "ps", question: "Design a library product", transcript: [] });

  expect(generate).toHaveBeenCalledTimes(2);
  expect(generate.mock.calls.map(([request]) => request.model)).toEqual([
    "gemini-primary",
    "gemini-primary",
  ]);
  expect(sleep).toHaveBeenCalledWith(1_000);
});

it("uses the free-tier fallback after two transient primary failures", async () => {
  const unavailable = () => Object.assign(new Error("UNAVAILABLE"), { status: 503 });
  const generate = vi.fn<GeminiGenerate>()
    .mockRejectedValueOnce(unavailable())
    .mockRejectedValueOnce(unavailable())
    .mockResolvedValueOnce(JSON.stringify(validTurn));
  const provider = createGeminiProvider("test-key", {
    model: "gemini-primary",
    fallbackModel: "gemini-3.1-flash-lite",
    retryDelayMs: 0,
    sleep: vi.fn().mockResolvedValue(undefined),
    generate,
  });

  await provider.nextInterviewTurn({ mode: "ps", question: "Design a library product", transcript: [] });

  expect(generate.mock.calls.map(([request]) => request.model)).toEqual([
    "gemini-primary",
    "gemini-primary",
    "gemini-3.1-flash-lite",
  ]);
});

it("does not retry a non-transient provider failure", async () => {
  const generate = vi.fn<GeminiGenerate>()
    .mockRejectedValueOnce(Object.assign(new Error("PERMISSION_DENIED"), { status: 403 }));
  const provider = createGeminiProvider("test-key", {
    generate,
    sleep: vi.fn().mockResolvedValue(undefined),
  });

  await expect(provider.nextInterviewTurn({
    mode: "ps",
    question: "Design a library product",
    transcript: [],
  })).rejects.toMatchObject({ status: 403 });
  expect(generate).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `./node_modules/.bin/vitest run src/ai/providers/gemini.test.ts`

Expected: FAIL because `fallbackModel`, `retryDelayMs`, and `sleep` do not exist and the provider calls `generate` only once.

- [ ] **Step 3: Implement bounded recovery**

In `src/ai/providers/gemini.ts`, add:

```ts
type Sleep = (delayMs: number) => Promise<void>;

function errorStatus(error: unknown) {
  if (typeof error !== "object" || error === null) return undefined;
  const status = (error as Record<string, unknown>).status;
  return typeof status === "number" ? status : undefined;
}

function isTransientAvailabilityError(error: unknown) {
  return [500, 502, 503, 504].includes(errorStatus(error) ?? 0);
}

const defaultSleep: Sleep = (delayMs) =>
  new Promise((resolve) => setTimeout(resolve, delayMs));
```

Extend options with `fallbackModel?: string`, `retryDelayMs?: number`, and `sleep?: Sleep`. Resolve the primary model from `options.model ?? (process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash")`, default fallback to `gemini-3.1-flash-lite`, and wrap only the `generate` call:

```ts
async function generateWithRecovery(request: Omit<GeminiGenerationRequest, "model">) {
  try {
    return await generate({ ...request, model });
  } catch (error) {
    if (!isTransientAvailabilityError(error)) throw error;
  }

  await sleep(retryDelayMs);

  try {
    return await generate({ ...request, model });
  } catch (error) {
    if (!isTransientAvailabilityError(error) || fallbackModel === model) throw error;
  }

  return generate({ ...request, model: fallbackModel });
}
```

Parse and validate only after `generateWithRecovery` returns, so malformed JSON and schema failures are never retried. In `src/ai/provider.ts`, remove the hard-coded `{ model: "gemini-3.5-flash" }` argument so `GEMINI_MODEL` is honored.

- [ ] **Step 4: Run the focused provider tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/ai/providers/gemini.test.ts src/ai/provider.test.ts`

Expected: all tests PASS.

- [ ] **Step 5: Commit provider recovery**

```bash
git add src/ai/providers/gemini.ts src/ai/providers/gemini.test.ts src/ai/provider.ts
git commit -m "fix: recover from Gemini capacity errors"
```

### Task 2: Accurate exhausted-capacity API response

**Files:**
- Modify: `src/ai/quota.test.ts`
- Modify: `src/ai/quota.ts`
- Modify: `app/api/example/route.test.ts`
- Modify: `app/api/example/route.ts`

**Interfaces:**
- Consumes: provider errors with numeric `status` values.
- Produces: `ExampleErrorKind` including `overloaded`; exhausted capacity response `{ errorKind: "overloaded", retryable: true, retryAt }` with HTTP 503.

- [ ] **Step 1: Write failing classifier and route tests**

Add a classifier test:

```ts
it("recognizes temporary Gemini capacity failures", () => {
  expect(classifyExampleError(
    Object.assign(new Error("UNAVAILABLE: high demand"), { status: 503 }),
    now,
  )).toEqual({ kind: "overloaded", retryAt: now.getTime() + 30_000 });
});
```

Add a route test that rejects generation with status 503 and expects:

```ts
expect(response.status).toBe(503);
expect(await response.json()).toEqual({
  error: "Gemini is temporarily busy. Try again when the timer ends.",
  errorKind: "overloaded",
  retryable: true,
  retryAt: expect.any(Number),
});
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `./node_modules/.bin/vitest run src/ai/quota.test.ts app/api/example/route.test.ts`

Expected: FAIL because 503 is classified as `generic` and the route returns 502.

- [ ] **Step 3: Implement overload classification and response**

Add `"overloaded"` to `ExampleErrorKind`. Before the generic return in `classifyExampleError`, return `{ kind: "overloaded", retryAt: now.getTime() + 30_000 }` for status `500`, `502`, `503`, or `504`.

In `app/api/example/route.ts`, add an overload branch before the generic response:

```ts
if (classified.kind === "overloaded") {
  return NextResponse.json(
    {
      error: "Gemini is temporarily busy. Try again when the timer ends.",
      errorKind: classified.kind,
      retryable: true,
      retryAt: classified.retryAt,
    },
    { status: 503 },
  );
}
```

- [ ] **Step 4: Run focused tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/ai/quota.test.ts app/api/example/route.test.ts`

Expected: all tests PASS.

- [ ] **Step 5: Commit API classification**

```bash
git add src/ai/quota.ts src/ai/quota.test.ts app/api/example/route.ts app/api/example/route.test.ts
git commit -m "fix: classify Gemini overload responses"
```

### Task 3: Overload-specific UI state

**Files:**
- Modify: `src/components/example/example-coach.test.tsx`
- Modify: `src/components/example/example-coach.tsx`

**Interfaces:**
- Consumes: Example API `errorKind: "overloaded"`, `retryable`, and `retryAt`.
- Produces: “Gemini is busy” heading plus the existing countdown and disabled retry button.

- [ ] **Step 1: Write the failing UI test**

Mock a 503 response with `errorKind: "overloaded"` and `retryAt: Date.now() + 2_000`; assert the alert contains “Gemini is busy,” the countdown is visible, and Regenerate is disabled until the timer expires.

- [ ] **Step 2: Run the focused UI test and verify RED**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: FAIL because `overloaded` is not in the client union and the heading remains “Gemini could not respond.”

- [ ] **Step 3: Implement the overload UI copy**

Add `"overloaded"` to the client `ExampleErrorKind` union and choose the heading explicitly:

```ts
function errorHeading(kind: ExampleErrorKind) {
  if (kind === "daily-quota") return "Free quota used for today";
  if (kind === "overloaded") return "Gemini is busy";
  return "Gemini could not respond";
}
```

Render `<h2>{errorHeading(error.kind)}</h2>` and retain the existing retry countdown and button behavior.

- [ ] **Step 4: Run the focused UI tests and verify GREEN**

Run: `./node_modules/.bin/vitest run src/components/example/example-coach.test.tsx`

Expected: all tests PASS.

- [ ] **Step 5: Commit the UI state**

```bash
git add src/components/example/example-coach.tsx src/components/example/example-coach.test.tsx
git commit -m "fix: explain temporary Gemini overloads"
```

### Task 4: Full verification and live smoke test

**Files:**
- Verify only; no planned production-file changes.

**Interfaces:**
- Consumes: completed Tasks 1–3.
- Produces: fresh evidence that tests, lint, build, and the original route behavior succeed.

- [ ] **Step 1: Run the full automated verification**

```bash
./node_modules/.bin/vitest run
./node_modules/.bin/eslint .
./node_modules/.bin/next build
```

Expected: all commands exit 0 with no test failures, lint errors, or build errors.

- [ ] **Step 2: Run a live `/api/example` smoke test**

Start the installed Next development server, POST the original example payload, and inspect the server log. Expected: HTTP 200 with a validated seven-section walkthrough when either model has capacity; otherwise HTTP 503 with `errorKind: "overloaded"`, never the previous generic 502.

- [ ] **Step 3: Inspect final scope**

Run: `git status --short && git diff --check HEAD~3..HEAD`

Expected: only the planned files and the pre-existing untracked `graphify-out/` are present; no whitespace errors.
