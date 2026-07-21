# Gemini Overload Recovery Design

## Goal

Keep Learn by Example generation working when Gemini 3.5 Flash temporarily returns `503 UNAVAILABLE`, while preserving the app's Gemini-free-tier-only constraint and returning accurate error metadata if all recovery attempts fail.

## Root cause

The server log shows that `/api/example` receives an upstream `503 UNAVAILABLE` response stating that `gemini-3.5-flash` is experiencing high demand. `classifyExampleError` does not recognize that response, so the route converts it into a generic HTTP 502 and the UI displays “Gemini could not respond.”

## Provider behavior

The Gemini provider will use the configured `GEMINI_MODEL` as its primary model, defaulting to `gemini-3.5-flash`. When generation fails with a transient upstream availability error (`500`, `502`, `503`, or `504`), it will:

1. Wait briefly and retry the primary model once.
2. If the retry also has a transient availability failure, attempt `gemini-3.1-flash-lite` once as the free-tier fallback.
3. Return the first successful, schema-valid response.
4. Re-throw the final provider error if all attempts fail.

The provider will not retry or fall back for quota, authentication, region, invalid-request, parsing, or schema-validation failures. This avoids hiding actionable failures and prevents extra quota consumption for requests that cannot succeed.

The retry delay and sleep function will be injectable for deterministic unit tests. Production will use a short one-second delay before the primary retry.

## API and UI behavior

`classifyExampleError` will recognize Gemini `5xx` availability errors as an `overloaded` error kind. If provider recovery is exhausted, `/api/example` will return HTTP 503 with a safe message explaining that Gemini is temporarily busy, mark the response retryable, and provide a short `retryAt` timestamp.

The Learn by Example UI will render a specific “Gemini is busy” heading and use its existing countdown behavior before enabling manual regeneration. No provider details, API keys, prompts, or raw upstream error text will be sent to the browser.

## Testing

Regression coverage will verify:

- A transient primary-model failure is retried and can recover on the same model.
- Two transient primary-model failures trigger the free-tier fallback model.
- Non-transient failures do not retry or fall back.
- Exhausted availability failures are classified as `overloaded` and returned from `/api/example` as HTTP 503 with safe retry metadata.
- The UI displays the overload-specific message and countdown.

The focused tests will be run red before implementation, then the focused suite, full test suite, lint, and production build will be run after implementation.

## Non-goals

- Enabling a paid Gemini tier or a non-Gemini provider.
- Falling back on quota exhaustion or unsupported regions.
- Changing interview or feedback route behavior beyond shared provider-level transient recovery.
- Refactoring unrelated provider, history, or UI code.
