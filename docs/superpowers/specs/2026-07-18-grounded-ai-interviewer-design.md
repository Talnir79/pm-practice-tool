# Grounded AI Interviewer and Example Coach

## Goal

Replace the deterministic-feeling mock behavior with transcript-grounded OpenAI behavior while preserving a safe local mock fallback. Improve voice error handling so permission and browser support states are understandable.

## Interview practice

The server sends the question, mode, rubric, current phase, and complete transcript to the provider. The interviewer prompt requires the next turn to reference the candidate's latest answer when relevant, identify a concrete signal or gap, and ask exactly one focused follow-up or advance when the section is sufficiently covered. Responses remain schema-validated and concise; hidden chain-of-thought is never requested or rendered.

The UI continues to show one interviewer turn at a time. OpenAI mode is indicated clearly. If no key is configured, mock mode remains available and is labeled as such rather than implying adaptive model analysis.

## Learn by Example

The example provider generates a complete answer through explicit sections. Each section contains a conclusion, assumptions, evidence or user signal, tradeoffs, and a concise rationale. The UI pauses after each section and supports continue, change an assumption, and ask why. The model may explain a decision in visible summary form, but it must not expose private chain-of-thought.

## Voice

Browser speech recognition remains optional. The hook exposes unsupported, requesting, listening, processing, denied, and error states. The UI explains microphone denial and preserves the typed composer. No audio is uploaded or stored; only browser-produced text is used.

## Configuration and safety

The OpenAI API key is read only in server route handlers from `OPENAI_API_KEY`. `OPENAI_MODEL` remains configurable, defaulting to `gpt-5-mini`. Mock mode is selected automatically when the key is absent. No key is embedded in client bundles, prompts, source control, or browser storage.

## Validation

Add tests for transcript-grounded prompt requirements, schema-valid example sections, mock fallback labeling, and voice state/error mapping. Run the complete Vitest, TypeScript, ESLint, and production build checks, then manually verify a real-provider-compatible request shape using mock mode and the browser voice fallback.
