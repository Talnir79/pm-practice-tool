# PM Interview Practice Copilot

A local-first personal web app for practicing Product Sense (PS) and Analytical Thinking (AT) interviews. The Copilot acts like an interviewer: it asks one section question at a time, accepts spoken or typed answers, adapts its follow-ups, and returns a concise rubric scorecard.

## Features

- Adaptive PS and AT mock interviews with a timer and clear section progress
- Typed answers plus browser speech recognition when available
- Optional browser text-to-speech for the interview question
- Concise rubric feedback: dimension scores, evidence, improvements, and 2–3 next actions
- Learn by Example mode with section-by-section pauses, changed assumptions, and follow-up questions
- Local browser history only; no account or database
- Automatic deterministic mock fallback when no provider is explicitly selected and no OpenAI key is configured
- 1,971 curated questions: 1,201 PS and 770 AT (cleaned from a 2,589-question source snapshot, plus 112 added questions)

There is no authentication, payment flow, dark mode, PDF upload, Template Coach, or deployment configuration.

## Requirements

- Node.js 20 or newer
- pnpm 10 or newer

## Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The app works immediately in mock mode. Mock mode exercises the full interview UX but does not meaningfully evaluate arbitrary answers.

## AI provider configuration

Set these server-side variables in `.env.local`. For Gemini, use:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash
```

For OpenAI, use:

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-5-mini
```

`OPENAI_MODEL` is optional and defaults to `gpt-5-mini`.

`AI_PROVIDER` accepts `gemini`, `openai`, or `mock`. An explicit remote provider selection requires its matching API key and fails clearly when the key is missing. If `AI_PROVIDER` is absent, the legacy behavior remains: OpenAI is used when `OPENAI_API_KEY` exists; otherwise, the deterministic local mock provider is used.

Both remote providers run only in Next.js server route handlers, and API keys are never returned to the browser. Gemini output and OpenAI output are both validated with the existing Zod schemas before returning to the UI.

## Question data and refresh behavior

Source: [Lewis Lin’s PM Question Bank](https://docs.google.com/spreadsheets/d/1rz10oEeLx-eGnilahKczYPhGfCUzIEKL-xRnjoQ-SX4/edit?gid=1024620532#gid=1024620532).

Source-access result on 2026-07-17:

- The sheet itself was readable.
- The anonymous CSV export returned HTTP 401.
- Google’s public visualization HTML export was readable and was used to create the committed source-attributed snapshot.

Refresh the snapshot with:

```bash
pnpm import:questions
```

The importer first tries the requested CSV export and then falls back to the public HTML table. It validates the expected headers, maps only clear PS/AT categories, removes duplicate prompts, and writes through a temporary file. A failed request, schema change, or suspiciously small result exits without overwriting the last valid snapshot.

### Curation

The spreadsheet is crowd-sourced, so the raw snapshot (`src/questions/questions.json`) has the same question typed dozens of ways, behavioral questions filed as product sense, and several spellings of each company. The app never reads it directly. `pnpm import:questions` refreshes the raw snapshot and then runs `pnpm curate:questions`, which writes the bank the app uses (`src/questions/bank.json`) and an audit report (`docs/question-bank-audit.md`).

The curation step:

- merges company spellings (for example `facebook`, `FB`, and `META` all become `Meta`)
- drops entries that aren't interview questions, behavioral questions, and whole interview loops pasted into one cell
- collapses near-duplicates and keeps the clearest version
- re-assigns categories with stricter keyword rules
- applies hand-made decisions from `src/questions/curation/`: `additions.json` (new questions), `rewrites.json` (clearer wording for vague prompts), and `exclusions.json` (one-off drops with a reason)

To change a question by hand, edit the matching curation file and run `pnpm curate:questions`. Don't edit `bank.json` directly; the next run overwrites it.

See `docs/question-bank.md` for the audit findings, the pass/fail criteria for a strong answer, and graded example answers.

## Evaluation sources

- [Ben Erez Product Sense framework](https://docs.google.com/spreadsheets/d/1-jdZAVtLuk8dUnf9peUKlNkguSOuAk5VdMPTmgr9Kns/edit?gid=0#gid=0)
- [Ben Erez Analytical Thinking framework](https://docs.google.com/spreadsheets/d/13rY2E48My2ze8NMzdDRPqVF4T7UFfNz61SZT05cKex8/edit?gid=217460033#gid=217460033)
- [Lenny / Ben Erez Product Sense guide](https://www.lennysnewsletter.com/p/the-definitive-guide-to-mastering)

The editable criteria live in `src/rubrics/`. Prompt templates live in `src/ai/prompts/`.

## Voice support

Speech input uses the browser’s `SpeechRecognition` or `webkitSpeechRecognition` implementation. Support and accuracy vary by browser and operating system; Chromium-based browsers generally provide the broadest support. The UI reports permission denial and recognition failures without deleting typed text. Typing is always available.

Text-to-speech uses the browser’s `speechSynthesis` API. Audio is generated by the browser. This app does not upload or store recordings; only the resulting text transcript is used.

## Local history

Completed sessions are stored only in `localStorage` under `pm-interview-copilot:history:v1`. History includes the question, transcript, elapsed time, and validated feedback. Clearing history removes only that key. If storage is unavailable or full, the live interview continues and the session simply is not persisted.

## Commands

```bash
pnpm dev          # local development server
pnpm lint         # ESLint
pnpm test:run     # full Vitest suite
pnpm build        # production build
```

## Known limitations

- AI feedback is practice guidance, not an objective hiring decision.
- Mock mode cannot meaningfully grade arbitrary answers.
- Browser speech recognition support and permission behavior vary.
- The committed question snapshot can become stale until refreshed.
- This version uses text transcription rather than realtime speech-to-speech interviewing.
