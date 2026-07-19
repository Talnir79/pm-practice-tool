# Gemini Provider Design

## Goal

Allow the PM Interview Practice Copilot to use Gemini for interview turns, answer review, final feedback, and example coaching without removing the existing OpenAI or deterministic mock providers.

## Provider selection

The server selects a provider using `AI_PROVIDER`:

- `gemini` requires `GEMINI_API_KEY` and uses `GEMINI_MODEL`, defaulting to `gemini-3.5-flash`.
- `openai` requires `OPENAI_API_KEY` and continues using `OPENAI_MODEL`.
- `mock` explicitly selects the local deterministic provider.
- When `AI_PROVIDER` is absent, preserve backward compatibility by selecting OpenAI when `OPENAI_API_KEY` exists and otherwise selecting mock mode.

If the explicitly selected provider is missing its required key, the server must fail with a clear configuration error rather than silently switching providers.

## Architecture

Add a Gemini implementation of the existing `AiProvider` interface. The Next.js API routes and client UI will continue depending only on `AiProvider`, so they do not need provider-specific logic.

The Gemini provider will use Google's current `@google/genai` JavaScript SDK. Each operation will:

1. Build the existing interviewer, feedback, or example prompt.
2. Send the prompt and serialized context to Gemini.
3. Request a JSON response matching the operation's contract.
4. Parse the returned JSON and validate it with the existing Zod schema.
5. Return only validated data to the route.

## Configuration

The local environment example and README will document:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash
```

Secrets remain server-side and excluded from Git. The user's existing OpenAI configuration remains usable by changing `AI_PROVIDER` to `openai`.

## UI behavior

Provider mode returned by API routes will expand from `openai | mock` to `gemini | openai | mock`. The practice and example screens will display `Gemini connected`, `OpenAI connected`, or the existing demo-mode label.

## Error handling

Provider configuration errors and upstream API failures remain server-side. Routes return safe user-facing messages, while development logs retain enough provider and status information to diagnose authentication, quota, model-access, and malformed-response failures without logging API keys or full interview transcripts.

## Testing

Tests will cover:

- Explicit Gemini, OpenAI, and mock provider selection.
- Backward-compatible selection when `AI_PROVIDER` is absent.
- Clear failure when an explicitly selected provider lacks its key.
- Gemini JSON parsing and Zod validation using an injected fake generation client; unit tests will not make network requests or contain real API keys.
- Existing route, provider, schema, lint, and build checks continue to pass.

## Out of scope

- Removing OpenAI support.
- Changing interview prompts or rubric definitions.
- Rewriting the UI or API routes around Gemini-specific concepts.
- Automatic provider failover after quota or upstream errors.
