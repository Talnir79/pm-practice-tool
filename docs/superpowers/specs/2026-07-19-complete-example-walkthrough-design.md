# Complete Learn by Example Walkthrough Design

## Goal

Replace the section-by-section Learn by Example flow with one complete, coherent senior-PM answer that users can study as an ordered walkthrough.

## Scope

The walkthrough supports Product Sense and Analytical Thinking with the existing Gemini, OpenAI, and mock providers. It preserves navigation, question selection, practice, history, and provider status behavior.

The previously requested per-section “Ask why” and changed-assumption controls are intentionally removed by the latest product decision. Every section still states its assumptions explicitly so users can see the premises behind the answer.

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

While generation is in progress, the page shows a clear loading state. Validation, provider, and network failures retain the selected question and show a retry action with understandable copy.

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

Framework definitions are represented once in code and reused by validation, prompts, mock responses, and tests.

## AI Contract and Data Flow

The client sends one bounded `generate` request containing `mode` and `question`. The route calls one provider method and returns one `ExampleWalkthrough` containing exactly seven ordered sections.

The response contract uses bounded strings and arrays. It validates the walkthrough mode, exact section count, and mode-specific phase order before data reaches the UI. The provider prompt receives the complete framework order and instructs the model to plan one internally consistent response before returning structured output.

OpenAI and Gemini share one compact prompt. It requires concrete choices, continuity of segment/problem/goal/metrics/assumptions, first-person spoken language, explicitly labelled assumptions, and no unsupported facts or hidden chain-of-thought. It avoids explanatory repetition and constrains each field so answer quality remains useful without excessive output tokens.

The target output budget is seven concise spoken sections, each roughly 80–180 words, plus short metadata lists and rationale. The prompt itself stays compact and includes only the active rubric labels and framework section contract.

## Mock Provider

Mock mode returns deterministic seven-section walkthroughs for both interview modes. Each walkthrough demonstrates cross-section continuity and satisfies the same schema as remote providers. It remains useful for development and browser verification without credentials.

## Testing

Tests cover:

- exact seven-section Product Sense and Analytical Thinking order;
- rejection of incomplete or incorrectly ordered walkthroughs;
- prompt requirements for concrete spoken answers, continuity, assumptions, factual grounding, and concise output;
- provider structured-output schemas for complete walkthrough generation;
- coherent mock walkthroughs in both modes;
- one-request client behavior with no Continue control;
- rendering every required field and stripping raw Markdown markers;
- loading, retry, and API error states;
- regression protection for practice, history, provider selection, and existing AI contracts through the full suite.

Verification includes the complete test suite, lint, production build, and manual browser checks for one Product Sense and one Analytical Thinking question in mock mode.

## Constraints

- Work only inside `/Users/user/codex/PM Practice tool/pm-interview-copilot`.
- Use the existing Next.js, React, TypeScript, Zod, Gemini, OpenAI, and mock stack.
- Do not add dependencies or change environment configuration.
- Do not expose credentials or hidden chain-of-thought.
- Do not fabricate market facts, statistics, citations, legal claims, or user research.
- Preserve existing uncommitted work and avoid unrelated refactoring.
