# Complete Learn by Example Walkthrough Design

## Goal

Replace the section-by-section Learn by Example flow with one complete, coherent senior-PM answer that users can study as an ordered walkthrough.

## Scope

The walkthrough supports Product Sense and Analytical Thinking with Gemini. It preserves navigation, question selection, practice, history, and provider status behavior.

The previously requested per-section “Ask why” and changed-assumption controls are intentionally removed by the latest product decision. Every section still states its assumptions explicitly so users can see the premises behind the answer.

The application uses Gemini only. It never falls back to mock output or OpenAI. The confirmed Gemini project is on the Free tier with billing disabled; the selected model must remain free-tier eligible. This prevents application-generated API charges. The app documents that enabling Gemini billing or replacing the configured key with one from a paid project changes that guarantee.

No dependencies or environment changes are required.

## Experience

Selecting a question and choosing **Start guided answer** immediately requests the complete walkthrough. The answer appears as seven numbered cards in framework order. There is no Continue step.

Every section contains:

- a stable section number and title;
- a one-sentence conclusion;
- a polished first-person answer that could be spoken aloud;
- explicit assumptions;
- decision criteria;
- important tradeoffs;
- a concise educational rationale.

The UI renders generated content as plain text. Common Markdown markers are removed at the validated response boundary so formatting syntax is never visible.

While generation is in progress, the page shows a clear loading state. Validation, provider, and network failures retain the selected question and show a retry action with understandable copy. The interface never substitutes a scripted response after an API failure.

Quota responses are shown as a distinct state. When Gemini supplies a retry delay, the API returns a safe retry timestamp and the UI displays a local countdown without making further requests. When the error identifies a daily quota limit, the UI explains that the free quota resets at midnight Pacific and counts down to that boundary. Other 429 responses explain that the short-term free-tier quota is busy and offer a manual retry; the app does not automatically retry requests.

## Framework Order

Product Sense uses exactly:

1. Framing and game plan
2. Product motivation
3. User segmentation
4. Prioritized problem
5. Solutions and prioritization
6. Version one
7. Success metrics and risks

Analytical Thinking uses exactly:

1. Framing
2. Product and ecosystem rationale
3. North-star metric
4. Metric tree
5. Goal or diagnosis logic
6. Tradeoffs
7. Recommendation

Framework definitions are represented once in code and reused by validation, prompts, provider responses, and tests.

## AI Contract and Data Flow

The client sends one bounded `generate` request containing `mode` and `question`. The route calls one provider method and returns one `ExampleWalkthrough` containing exactly seven ordered sections.

The response contract uses bounded strings and arrays. It validates the walkthrough mode, exact section count, and mode-specific phase order before data reaches the UI. The provider prompt receives the complete framework order and instructs the model to plan one internally consistent response before returning structured output.

Gemini uses one compact prompt. It requires concrete choices, continuity of segment/problem/goal/metrics/assumptions, first-person spoken language, explicitly labelled assumptions, and no unsupported facts or hidden chain-of-thought. It avoids explanatory repetition and constrains each field so answer quality remains useful without excessive output tokens.

The target output budget is seven concise spoken sections, each roughly 80–180 words, plus short metadata lists and rationale. The prompt itself stays compact and includes only the active rubric labels and framework section contract.

## Free-tier Provider Safety

The provider selector rejects OpenAI and mock modes and requires `GEMINI_API_KEY`. It locks generation to Gemini 3.5 Flash, which is currently free-tier eligible. No grounding, tools, caching, batch, or premium model routes are used.

An API key inherits its project billing status, which cannot be discovered safely from a normal generation request. The zero-cost guarantee therefore relies on the verified Free-tier project configuration. If Gemini returns an error indicating that the free tier is unavailable in the key's region, the app explains that it cannot generate without enabling paid billing and makes no fallback request.

## Testing

Tests cover:

- exact seven-section Product Sense and Analytical Thinking order;
- rejection of incomplete or incorrectly ordered walkthroughs;
- prompt requirements for concrete spoken answers, continuity, assumptions, factual grounding, and concise output;
- Gemini structured-output schemas and free-tier model selection for complete walkthrough generation;
- rejection of OpenAI and mock provider modes;
- one-request client behavior with no Continue control;
- rendering every required field and stripping raw Markdown markers;
- loading, retry, generic API error, free-tier-unavailable, and quota countdown states;
- regression protection for practice, history, and existing AI contracts through the full suite.

Verification includes the complete test suite, lint, production build, and manual browser checks for one Product Sense and one Analytical Thinking question using the verified Gemini Free-tier key.

## Constraints

- Work only inside `/Users/user/codex/PM Practice tool/pm-interview-copilot`.
- Use the existing Next.js, React, TypeScript, Zod, and Gemini stack; do not add dependencies.
- Do not add dependencies or change environment configuration.
- Use only the verified Gemini Free-tier project and `gemini-3.5-flash`; never enable billing or call OpenAI.
- Do not expose credentials or hidden chain-of-thought.
- Do not fabricate market facts, statistics, citations, legal claims, or user research.
- Preserve existing uncommitted work and avoid unrelated refactoring.
