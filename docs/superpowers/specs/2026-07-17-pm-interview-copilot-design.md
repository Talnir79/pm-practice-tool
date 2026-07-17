# PM Interview Practice Copilot Design

## Product goal

Build a polished personal web app for practicing Product Sense (PS) and Analytical Thinking (AT) interviews. The core experience is an adaptive mock interviewer: it presents a question, listens to typed or spoken answers, advances one interview section at a time, asks targeted follow-ups, and ends with a concise rubric-based scorecard.

The app is intentionally local and personal. It has no authentication, payments, database, deployment configuration, dark mode, PDF upload, or unrelated coaching features.

## Workspace and project boundary

The workspace root contains an unrelated `compound-engineering-plugin` repository. The new app lives in `pm-interview-copilot/` as an independent Git repository. No files in the unrelated repository are changed.

## Technology

- Next.js with the App Router and strict TypeScript
- React for the interactive interview UI
- Zod for request and AI-response validation
- OpenAI server SDK behind a provider abstraction
- Browser Web Speech APIs for speech recognition and text-to-speech
- Browser `localStorage` for session history
- Vitest and React Testing Library for unit and component tests
- ESLint and the Next.js production build for verification

The OpenAI API key is read only by the server from `OPENAI_API_KEY`. It is never embedded in client code. If no key is present, the app selects a deterministic mock provider.

## Information architecture

The top-level navigation contains three destinations:

1. **Practice** — the default and primary workflow.
2. **Learn by example** — a guided model answer that pauses after each section.
3. **History** — locally stored completed sessions with a clear-history control.

There is no Template Coach or upload surface.

## Practice flow

### 1. Setup

The user chooses PS or AT. Optional filters narrow the source question bank by normalized category and company. A prominent **Start interview** button selects a random eligible question without immediately repeating the current question when alternatives exist.

The setup screen also explains that voice availability depends on the browser and that typing always works.

### 2. Interview room

The interview room resembles a calm conversation, not a form. It contains:

- the interview question in a persistent header;
- elapsed timer with pause and reset controls;
- current section and compact progress indicator;
- conversation transcript with interviewer and candidate turns;
- a large text composer;
- a microphone control when speech recognition is supported;
- **Send answer**, **End interview**, and **Next random question** actions;
- optional **Read aloud** for interviewer messages.

The interviewer asks one question at a time and always pauses for the candidate. It does not reveal the entire rubric during the interview.

For PS, the default progression is:

1. assumptions and game plan;
2. product motivation and mission;
3. ecosystem and segmentation;
4. prioritized user problem;
5. solution generation and prioritization;
6. practical v1, risks, and tradeoffs.

For AT, the path adapts to the question subtype while covering the relevant sequence:

1. framing and assumptions;
2. product rationale and ecosystem;
3. metric definition or metric tree;
4. north-star, leading, lagging, and guardrail metrics;
5. goal setting, diagnosis, or experiment logic;
6. tradeoffs, recommendation, and clarity.

The interviewer may ask one concise follow-up when an answer is missing a critical signal, is ambiguous, or contains an unsupported assumption. It then advances rather than interrogating indefinitely. The user can also ask a clarifying question or revise an assumption; the interviewer answers briefly and resumes the current section.

### 3. Completion and feedback

The user can end the interview at any point. When the final section is complete, the interviewer offers to produce feedback. The scorecard contains:

- overall score;
- one score and one concise observation per rubric dimension;
- **What worked** with evidence from the candidate's answer;
- **What to improve** with specific gaps;
- two or three concrete next actions;
- **Practice another question**.

Feedback avoids generic praise, essays, and claims unsupported by the transcript.

## Learn by example flow

The user chooses PS or AT and selects or randomizes a question. The Copilot presents a strong answer one interview section at a time. Each section contains only:

- the concise conclusion;
- explicit assumptions;
- key tradeoffs;
- a short rationale.

After every section, the UI pauses with three choices: **Continue**, **Change an assumption**, or **Ask a question**. Questions such as “Why did you choose that segment?” and “What alternative metric would you use?” receive a concise explanation. The app never exposes hidden chain-of-thought.

## Voice interaction

Speech recognition uses `SpeechRecognition` or `webkitSpeechRecognition` when supported. Voice is an input convenience, not a requirement.

States are explicit: unsupported, idle, requesting permission, listening, processing, stopped, permission denied, and error. Interim transcripts appear in the composer and remain editable before sending. Permission denial or recognition errors preserve existing text and point the user to the typed fallback.

Text-to-speech uses `speechSynthesis` and is opt-in per message. Starting a new utterance cancels the previous one. Voice controls are hidden or disabled with explanatory copy when unavailable.

## Question data

The source question bank is readable in the browser but its anonymous CSV export currently returns HTTP 401. The repository therefore contains a source-attributed local JSON snapshot created from the readable sheet. Only rows that can be normalized into PS or AT are included; unrelated behavioral, technical, estimation, and strategy-only questions are excluded.

Each question stores:

- stable generated ID;
- prompt;
- normalized mode (`ps` or `at`);
- normalized category;
- source category;
- company when present;
- source sheet URL.

A refresh script attempts the public CSV export endpoint and validates headers before replacing generated data. If Google returns an authentication error or an unexpected schema, it exits without overwriting the existing snapshot and prints a precise recovery message.

PS and AT framework content is represented as editable rubric definitions derived only from their readable source sheets. The Ben Erez/Lenny PS guide provides the core PS evaluation signals: structured communication and waypointing, assumptions and game plan, product motivation, segmentation, prioritized user problem, solution prioritization, and practical v1.

## Rubrics

Rubrics are plain dedicated TypeScript data files so wording and scoring weights are easy to edit.

PS dimensions:

- structured communication and waypointing;
- assumptions and game plan;
- product motivation and mission;
- ecosystem thinking and segmentation;
- problem discovery and prioritization;
- solution breadth and prioritization;
- practical v1, risks, and tradeoffs.

AT dimensions:

- problem framing and assumptions;
- product and ecosystem rationale;
- metric choice and definition;
- metric tree and causal logic;
- leading, lagging, and guardrail metrics;
- goal setting, diagnosis, or experiment logic;
- tradeoffs and recommendation;
- communication clarity.

Each dimension is scored from 1 to 5 with short anchored descriptions. The UI shows the score without pretending that an AI assessment is an objective hiring decision.

## AI provider and prompts

The application calls a small provider interface rather than importing OpenAI directly in UI code. It supports:

- `nextInterviewTurn`;
- `generateFeedback`;
- `nextExampleSection`;
- `answerExampleQuestion`.

The OpenAI implementation uses structured outputs and server-side schema validation. The mock implementation returns deterministic, realistic data suitable for exercising every UI state without a key.

Prompt templates live separately from rubrics. The interviewer prompt defines a professional, neutral interviewer who:

- asks exactly one concise question per turn;
- waits for the candidate before advancing;
- follows the relevant PS or AT section protocol;
- asks at most one targeted follow-up per section unless the candidate explicitly asks to stay;
- accepts clarified or changed assumptions;
- does not coach or score during the interview;
- does not reveal hidden reasoning;
- grounds final feedback in the transcript and rubric.

The model returns validated JSON containing the current phase, interviewer message, progress, whether it is waiting for the user, whether the interview is complete, and a short non-sensitive rationale label such as `missing_metric_definition`. Hidden chain-of-thought is neither requested nor stored.

## API and validation

Server routes accept only bounded JSON payloads. Transcript size, message length, and question length have explicit limits. Unknown fields are rejected. AI responses are parsed through Zod before reaching the client.

If an AI response is invalid, the route makes at most one schema-repair attempt and then returns a friendly recoverable error. The existing transcript remains intact, and the user may retry or continue in mock mode.

## Local history

Completed sessions are saved to browser storage only. A session stores mode, question metadata, transcript, elapsed time, feedback, and completion date. History is versioned and parsed defensively so malformed or old entries do not crash the app.

The History screen shows compact session cards and detail views. **Clear history** requires an inline confirmation and removes only the app's local history key.

## Visual design and responsiveness

The visual tone is calm, focused, and interview-like: warm off-white background, deep ink text, restrained blue-violet accent, soft borders, generous spacing, and readable typography. Decorative elements remain subtle. Color is never the only carrier of state.

Desktop uses a centered interview workspace with a narrow progress rail. Mobile collapses progress into a compact header and keeps the composer and primary action comfortably reachable. The experience supports keyboard navigation, visible focus states, semantic labels, reduced motion, and responsive layouts at common mobile and desktop widths.

## Error handling

- Missing API key: use mock mode and label it clearly.
- Provider failure: preserve the transcript and offer retry.
- Invalid AI response: show a concise validation error without raw model output.
- Voice unsupported or denied: keep typed answering available.
- Empty filtered question set: explain the filter conflict and offer reset.
- Browser storage unavailable or full: keep the live session working and report that history was not saved.
- Question refresh failure: retain the last valid snapshot.

## Testing and completion criteria

Meaningful automated tests cover:

- random question selection, filter behavior, and no-immediate-repeat behavior;
- rubric, interviewer-turn, and feedback schema validation;
- feedback scorecard rendering;
- the conversational section state and retry behavior;
- local history parsing and clearing;
- voice capability detection through browser API mocks.

Completion requires successful lint, full tests, and production build. The final README documents setup, `OPENAI_API_KEY`, optional model configuration, mock mode, data-import behavior, voice-browser support, source attribution, and known limitations.

## Known limitations

- Browser speech recognition support and quality vary, with strongest support typically in Chromium-based browsers.
- Speech recognition is not a recording service; only the resulting transcript is used.
- The local question snapshot can become stale until refreshed.
- AI feedback can be inconsistent and should be treated as practice guidance, not a hiring verdict.
- The mock provider demonstrates product behavior but cannot meaningfully evaluate arbitrary answers.
