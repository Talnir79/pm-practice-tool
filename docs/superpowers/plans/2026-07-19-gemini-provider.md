# Gemini Provider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Gemini as an explicitly selectable AI backend for every PM Interview Copilot AI workflow while preserving OpenAI and mock modes.

**Architecture:** A new Gemini adapter implements the existing `AiProvider` interface and uses an injected text-generation seam for deterministic unit tests. Provider selection stays centralized in `src/ai/provider.ts`; a client-safe provider-mode module supplies shared response types and display labels. Existing routes remain provider-agnostic and continue validating all model output with the current Zod schemas.

**Tech Stack:** Next.js, TypeScript, Vitest, Zod 4, Google GenAI JavaScript SDK (`@google/genai`), existing OpenAI SDK.

## Global Constraints

- Preserve OpenAI and deterministic mock providers.
- Use `AI_PROVIDER=gemini` for explicit Gemini selection; do not silently fail over between remote providers.
- Default `GEMINI_MODEL` to `gemini-3.5-flash`.
- Keep all API keys server-side and excluded from Git.
- Validate every Gemini JSON response with the existing Zod schema before returning it.
- Do not overwrite or revert the user's existing uncommitted example-coach, schema, prompt, mock-provider, or stylesheet changes.
- Unit tests must not make network requests or contain real API keys.

---

## File structure

- Create `src/ai/providers/gemini.ts`: Gemini SDK adapter and `AiProvider` implementation.
- Create `src/ai/providers/gemini.test.ts`: response parsing, schema validation, and request-shape tests using an injected generator.
- Create `src/ai/provider-mode.ts`: client-safe `ProviderMode` type and connection-label helper.
- Create `src/ai/provider.test.ts`: environment-based provider-selection tests.
- Modify `src/ai/provider.ts`: select Gemini, OpenAI, or mock mode explicitly.
- Create `src/ai/errors.ts`: safe diagnostic extraction that excludes secrets and transcripts.
- Create `src/ai/errors.test.ts`: diagnostic redaction and field-selection tests.
- Modify `app/api/interview/route.ts`, `app/api/feedback/route.ts`, and `app/api/example/route.ts`: log sanitized upstream failures before returning safe messages.
- Modify `src/components/practice/interview-room.tsx`: accept and display Gemini mode.
- Modify `src/components/example/example-coach.tsx`: retain returned provider mode and display its label without disturbing current example-flow work.
- Modify `.env.example` and `README.md`: document provider selection and Gemini setup.
- Modify `package.json` and `pnpm-lock.yaml`: add `@google/genai`.

---

### Task 1: Gemini provider adapter

**Files:**
- Create: `src/ai/providers/gemini.ts`
- Create: `src/ai/providers/gemini.test.ts`
- Modify: `package.json`
- Modify: `pnpm-lock.yaml`

**Interfaces:**
- Consumes: `AiProvider` from `src/ai/types.ts`; all four Zod response schemas; existing prompt builders.
- Produces: `createGeminiProvider(apiKey: string, options?: { model?: string; generate?: GeminiGenerate }): AiProvider` and exported test seam `GeminiGenerate`.

- [ ] **Step 1: Install the current Google GenAI SDK**

Run:

```bash
corepack pnpm add @google/genai
```

Expected: `package.json` lists `@google/genai` in dependencies and the lockfile resolves it without changing unrelated dependency ranges.

- [ ] **Step 2: Write the failing Gemini-provider tests**

Create `src/ai/providers/gemini.test.ts`:

```typescript
import { describe, expect, it, vi } from "vitest";
import { createGeminiProvider, type GeminiGenerate } from "./gemini";

const validTurn = {
  phase: "assumptions",
  message: "What assumptions would you make first?",
  progress: 10,
  waitingForUser: true,
  isComplete: false,
  responseType: "open",
};

describe("Gemini AI provider", () => {
  it("requests structured JSON and validates an interview turn", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(JSON.stringify(validTurn));
    const provider = createGeminiProvider("test-key", {
      model: "gemini-test",
      generate,
    });

    const result = await provider.nextInterviewTurn({
      mode: "ps",
      question: "Design a product for libraries",
      transcript: [],
    });

    expect(result).toEqual(validTurn);
    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-test",
        input: expect.objectContaining({ mode: "ps" }),
      }),
    );
  });

  it("rejects JSON that violates the existing response schema", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue(
      JSON.stringify({ ...validTurn, progress: 101 }),
    );
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "ps",
        question: "Design a product for libraries",
        transcript: [],
      }),
    ).rejects.toThrow();
  });

  it("rejects an empty Gemini response", async () => {
    const generate = vi.fn<GeminiGenerate>().mockResolvedValue("");
    const provider = createGeminiProvider("test-key", { generate });

    await expect(
      provider.nextInterviewTurn({
        mode: "at",
        question: "Set goals for Stories",
        transcript: [],
      }),
    ).rejects.toThrow("Gemini returned no text");
  });
});
```

- [ ] **Step 3: Run the focused test and verify RED**

Run:

```bash
corepack pnpm test:run src/ai/providers/gemini.test.ts
```

Expected: FAIL because `src/ai/providers/gemini.ts` and `createGeminiProvider` do not exist yet.

- [ ] **Step 4: Implement the Gemini adapter**

Create `src/ai/providers/gemini.ts`:

```typescript
import { GoogleGenAI } from "@google/genai";
import { z, type ZodType } from "zod";
import {
  exampleAnswerSchema,
  exampleSectionSchema,
  feedbackSchema,
  interviewerTurnSchema,
} from "../schemas";
import type { AiProvider } from "../types";
import { buildInterviewerPrompt } from "../prompts/interviewer";
import { buildFeedbackPrompt } from "../prompts/feedback";
import { buildExamplePrompt } from "../prompts/example";

type GeminiGenerationRequest = {
  model: string;
  instructions: string;
  input: unknown;
  schema: ZodType;
};

export type GeminiGenerate = (request: GeminiGenerationRequest) => Promise<string>;

function jsonSchemaForGemini(schema: ZodType) {
  const { $schema: _draft, ...jsonSchema } = z.toJSONSchema(schema, {
    target: "draft-7",
  });
  return jsonSchema;
}

function createGeminiGenerate(apiKey: string): GeminiGenerate {
  const client = new GoogleGenAI({ apiKey });
  return async ({ model, instructions, input, schema }) => {
    const response = await client.models.generateContent({
      model,
      contents: JSON.stringify(input),
      config: {
        systemInstruction: instructions,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchemaForGemini(schema),
      },
    });
    if (!response.text) throw new Error("Gemini returned no text.");
    return response.text;
  };
}

function parseGeminiJson<T>(text: string, schema: ZodType<T>): T {
  if (!text.trim()) throw new Error("Gemini returned no text.");
  return schema.parse(JSON.parse(text));
}

export function createGeminiProvider(
  apiKey: string,
  options: { model?: string; generate?: GeminiGenerate } = {},
): AiProvider {
  const model = options.model ?? (process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash");
  const generate = options.generate ?? createGeminiGenerate(apiKey);

  async function structured<T>(instructions: string, input: unknown, schema: ZodType<T>) {
    const text = await generate({ model, instructions, input, schema });
    return parseGeminiJson(text, schema);
  }

  return {
    nextInterviewTurn(context) {
      return structured(buildInterviewerPrompt(context), context, interviewerTurnSchema);
    },
    generateFeedback(context) {
      return structured(buildFeedbackPrompt(context), context, feedbackSchema);
    },
    nextExampleSection(input) {
      return structured(buildExamplePrompt(input.mode), input, exampleSectionSchema);
    },
    answerExampleQuestion(input) {
      return structured(
        `${buildExamplePrompt(input.mode)} Answer the user's question about the current example in under 120 words.`,
        input,
        exampleAnswerSchema,
      );
    },
  };
}
```

- [ ] **Step 5: Run focused tests and type-aware lint**

Run:

```bash
corepack pnpm test:run src/ai/providers/gemini.test.ts
corepack pnpm lint
```

Expected: Gemini-provider tests PASS; lint reports no new errors. If the intentionally discarded `$schema` binding triggers lint, replace the destructuring with `const jsonSchema = z.toJSONSchema(...); delete jsonSchema.$schema; return jsonSchema;` and rerun.

- [ ] **Step 6: Commit the adapter**

```bash
git add package.json pnpm-lock.yaml src/ai/providers/gemini.ts src/ai/providers/gemini.test.ts
git commit -m "feat: add Gemini AI provider"
```

---

### Task 2: Explicit provider selection and shared mode labels

**Files:**
- Create: `src/ai/provider-mode.ts`
- Create: `src/ai/provider.test.ts`
- Modify: `src/ai/provider.ts`

**Interfaces:**
- Consumes: `createGeminiProvider`, `createOpenAiProvider`, and `createMockProvider`.
- Produces: `ProviderMode = "gemini" | "openai" | "mock"`, `providerModeLabel(mode)`, and `getAiProvider()` with explicit environment selection.

- [ ] **Step 1: Write failing selection-policy tests**

Create `src/ai/provider.test.ts`:

```typescript
import { afterEach, describe, expect, it } from "vitest";
import { getAiProvider } from "./provider";
import { providerModeLabel } from "./provider-mode";

const names = ["AI_PROVIDER", "GEMINI_API_KEY", "OPENAI_API_KEY"] as const;
const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const name of names) {
    const value = original[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("AI provider selection", () => {
  it("selects Gemini explicitly", () => {
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("gemini");
  });

  it("selects OpenAI explicitly", () => {
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("openai");
  });

  it("selects mock explicitly", () => {
    process.env.AI_PROVIDER = "mock";
    expect(getAiProvider().mode).toBe("mock");
  });

  it("preserves OpenAI then mock fallback when selection is absent", () => {
    delete process.env.AI_PROVIDER;
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("openai");
    delete process.env.OPENAI_API_KEY;
    expect(getAiProvider().mode).toBe("mock");
  });

  it("rejects an explicitly selected provider without its key", () => {
    process.env.AI_PROVIDER = "gemini";
    delete process.env.GEMINI_API_KEY;
    expect(() => getAiProvider()).toThrow("GEMINI_API_KEY");
  });

  it("rejects an unknown provider", () => {
    process.env.AI_PROVIDER = "unknown";
    expect(() => getAiProvider()).toThrow("Unsupported AI_PROVIDER");
  });

  it("labels each provider clearly", () => {
    expect(providerModeLabel("gemini")).toBe("Gemini connected");
    expect(providerModeLabel("openai")).toBe("OpenAI connected");
    expect(providerModeLabel("mock")).toBe("Demo mode — scripted prompts");
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
corepack pnpm test:run src/ai/provider.test.ts
```

Expected: FAIL because explicit Gemini selection currently resolves to OpenAI or mock.

- [ ] **Step 3: Add the shared provider-mode module**

Create `src/ai/provider-mode.ts`:

```typescript
export type ProviderMode = "gemini" | "openai" | "mock";

export function providerModeLabel(mode: ProviderMode) {
  if (mode === "gemini") return "Gemini connected";
  if (mode === "openai") return "OpenAI connected";
  return "Demo mode — scripted prompts";
}
```

- [ ] **Step 4: Implement explicit provider selection**

Replace `src/ai/provider.ts` with:

```typescript
import type { AiProvider } from "./types";
import type { ProviderMode } from "./provider-mode";
import { createGeminiProvider } from "./providers/gemini";
import { createMockProvider } from "./providers/mock";
import { createOpenAiProvider } from "./providers/openai";

export type { ProviderMode } from "./provider-mode";

function requiredKey(name: "GEMINI_API_KEY" | "OPENAI_API_KEY") {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for the selected AI provider.`);
  return value;
}

export function getAiProvider(): { provider: AiProvider; mode: ProviderMode } {
  const selected = process.env.AI_PROVIDER?.trim().toLowerCase();

  if (!selected) {
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    return openAiKey
      ? { provider: createOpenAiProvider(openAiKey), mode: "openai" }
      : { provider: createMockProvider(), mode: "mock" };
  }

  if (selected === "gemini") {
    return { provider: createGeminiProvider(requiredKey("GEMINI_API_KEY")), mode: "gemini" };
  }
  if (selected === "openai") {
    return { provider: createOpenAiProvider(requiredKey("OPENAI_API_KEY")), mode: "openai" };
  }
  if (selected === "mock") {
    return { provider: createMockProvider(), mode: "mock" };
  }

  throw new Error(`Unsupported AI_PROVIDER "${selected}". Use gemini, openai, or mock.`);
}
```

- [ ] **Step 5: Run selection and existing provider tests**

Run:

```bash
corepack pnpm test:run src/ai/provider.test.ts src/ai/providers/gemini.test.ts src/ai/providers/mock.test.ts
```

Expected: all tests PASS without network requests.

- [ ] **Step 6: Commit provider selection**

```bash
git add src/ai/provider.ts src/ai/provider-mode.ts src/ai/provider.test.ts
git commit -m "feat: select AI provider explicitly"
```

---

### Task 3: Safe upstream diagnostics

**Files:**
- Create: `src/ai/errors.ts`
- Create: `src/ai/errors.test.ts`
- Modify: `app/api/interview/route.ts`
- Modify: `app/api/feedback/route.ts`
- Modify: `app/api/example/route.ts`

**Interfaces:**
- Produces: `aiErrorDetails(error: unknown): { name: string; message: string; status?: number; code?: string }` and `logAiError(scope: string, error: unknown): void`.

- [ ] **Step 1: Write failing diagnostic-safety tests**

Create `src/ai/errors.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { aiErrorDetails } from "./errors";

describe("AI error diagnostics", () => {
  it("keeps useful upstream fields and drops secrets and request bodies", () => {
    const error = Object.assign(new Error("Quota exceeded for AIza0123456789abcdefghijk"), {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      apiKey: "secret-key",
      request: { transcript: "private answer" },
    });

    expect(aiErrorDetails(error)).toEqual({
      name: "Error",
      message: "Quota exceeded for [REDACTED]",
      status: 429,
      code: "RESOURCE_EXHAUSTED",
    });
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
corepack pnpm test:run src/ai/errors.test.ts
```

Expected: FAIL because `src/ai/errors.ts` does not exist.

- [ ] **Step 3: Implement sanitized diagnostics**

Create `src/ai/errors.ts`:

```typescript
type ErrorRecord = Record<string, unknown>;

function safeMessage(message: string) {
  return message
    .replace(/\b(?:AIza|sk-)[A-Za-z0-9_-]{12,}\b/g, "[REDACTED]")
    .slice(0, 300);
}

export function aiErrorDetails(error: unknown) {
  const record = typeof error === "object" && error !== null ? (error as ErrorRecord) : {};
  return {
    name: error instanceof Error ? error.name : "UnknownError",
    message: error instanceof Error ? safeMessage(error.message) : "Unknown AI provider error",
    ...(typeof record.status === "number" ? { status: record.status } : {}),
    ...(typeof record.code === "string" ? { code: record.code } : {}),
  };
}

export function logAiError(scope: string, error: unknown) {
  console.error(`[AI:${scope}] request failed`, aiErrorDetails(error));
}
```

- [ ] **Step 4: Log safe route diagnostics**

In each route, import `logAiError` and change `catch {` to `catch (error) {`, then call it before returning the existing safe JSON response:

```typescript
import { logAiError } from "@/src/ai/errors";

// interview route
logAiError("interview", error);

// feedback route
logAiError("feedback", error);

// example route
logAiError("example", error);
```

Do not change the existing response bodies or status codes in this task.

- [ ] **Step 5: Run diagnostics and route-adjacent tests**

Run:

```bash
corepack pnpm test:run src/ai/errors.test.ts
corepack pnpm lint
```

Expected: PASS and no lint errors.

- [ ] **Step 6: Commit diagnostics**

```bash
git add src/ai/errors.ts src/ai/errors.test.ts app/api/interview/route.ts app/api/feedback/route.ts app/api/example/route.ts
git commit -m "fix: retain safe AI failure diagnostics"
```

---

### Task 4: Surface Gemini connection mode in the UI

**Files:**
- Modify: `src/components/practice/interview-room.tsx`
- Modify: `src/components/example/example-coach.tsx`

**Interfaces:**
- Consumes: `ProviderMode` and `providerModeLabel()` from `src/ai/provider-mode.ts`.

- [ ] **Step 1: Update the practice-room provider type and label**

In `src/components/practice/interview-room.tsx`:

```typescript
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";

type ApiResult<T> = { data: T; providerMode: ProviderMode };

const [providerMode, setProviderMode] = useState<ProviderMode>("mock");
```

Replace the current ternary label with:

```tsx
{providerModeLabel(providerMode)}
```

- [ ] **Step 2: Retain and display mode in the example coach**

In `src/components/example/example-coach.tsx`, carefully merge around the user's current edits:

```typescript
import { providerModeLabel, type ProviderMode } from "@/src/ai/provider-mode";

type ApiResponse<T> = { data: T; providerMode: ProviderMode; error?: string };

const [providerMode, setProviderMode] = useState<ProviderMode>("mock");
```

After each successful `/api/example` response, add:

```typescript
setProviderMode(result.providerMode);
```

Render this near the example header without changing the existing control flow:

```tsx
<p className="mode-note"><span className="status-dot" />{providerModeLabel(providerMode)}</p>
```

- [ ] **Step 3: Verify components**

Run:

```bash
corepack pnpm test:run
corepack pnpm lint
```

Expected: all tests PASS and lint reports no errors. Review `git diff` to confirm unrelated user changes in `example-coach.tsx` were preserved.

- [ ] **Step 4: Commit only the provider-mode UI hunks**

Because `example-coach.tsx` already has user edits, stage interactively or use a temporary patch index so the commit contains only Gemini-mode hunks. Never discard the remaining working-tree changes.

```bash
git add src/components/practice/interview-room.tsx src/ai/provider.test.ts
git add -p src/components/example/example-coach.tsx
git commit -m "feat: display active AI provider"
```

---

### Task 5: Configuration documentation and end-to-end verification

**Files:**
- Modify: `.env.example`
- Modify: `README.md`

**Interfaces:**
- Documents: `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENAI_API_KEY`, and `OPENAI_MODEL`.

- [ ] **Step 1: Update the environment template**

Replace `.env.example` with:

```dotenv
AI_PROVIDER=

GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash

OPENAI_API_KEY=
OPENAI_MODEL=gpt-5-mini
```

- [ ] **Step 2: Update the README configuration section**

Replace the OpenAI-only configuration section with a provider-neutral section that includes this working Gemini example:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash
```

Document these exact behaviors:

- `AI_PROVIDER` accepts `gemini`, `openai`, or `mock`.
- Explicit remote selection requires the matching key and fails clearly when it is missing.
- If `AI_PROVIDER` is absent, the legacy behavior remains: use OpenAI when `OPENAI_API_KEY` exists, otherwise mock.
- Both remote providers run only in Next.js server route handlers; keys are never returned to the browser.
- Gemini output and OpenAI output are both validated with the existing Zod schemas.

- [ ] **Step 3: Run the full verification suite**

Run each command separately:

```bash
corepack pnpm test:run
corepack pnpm lint
corepack pnpm build
```

Expected: all tests pass, ESLint exits 0, and Next.js reports a successful production build.

- [ ] **Step 4: Perform a real Gemini smoke test**

Ask the user to ensure `.env.local` contains these non-secret selector lines alongside their existing key:

```dotenv
AI_PROVIDER=gemini
GEMINI_MODEL=gemini-3.5-flash
```

Restart the development server:

```bash
corepack pnpm dev
```

Open a practice interview and confirm:

- The first interviewer turn succeeds.
- The status reads `Gemini connected`.
- Sending one candidate answer produces a context-aware follow-up.
- Ending the interview returns a validated feedback scorecard.

If a request fails, inspect the terminal's sanitized `[AI:<scope>] request failed` entry; do not paste or log the API key.

- [ ] **Step 5: Commit documentation**

```bash
git add .env.example README.md
git commit -m "docs: document Gemini provider setup"
```

- [ ] **Step 6: Inspect final scope**

Run:

```bash
git status --short
git diff --check
```

Expected: only the user's pre-existing unrelated changes remain uncommitted; no whitespace errors are reported.
