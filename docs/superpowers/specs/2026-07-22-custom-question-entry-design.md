# Custom Question Entry Design

## Goal

Allow users to type their own Product Sense or Analytical Thinking question in both Practice and Learn by Example, without removing the existing curated question-bank flows.

## Setup experience

Both setup screens will keep the existing Product Sense / Analytical Thinking mode picker and add an explicit question-source control with two choices:

- **Question bank** preserves the current controls. Practice shows category and company filters and chooses a random matching question. Learn by Example shows the current question dropdown.
- **Write your own** replaces the bank controls with a multiline question field.

The custom field accepts 4–1,500 trimmed characters, matching the existing API schemas. Its value remains available when the user switches between Question bank and Write your own during the same setup visit. Changing the PS/AT mode does not clear the text; the selected mode determines how Gemini interprets the question.

The primary start button is disabled when Write your own is selected and the trimmed text is shorter than four characters. The field uses `maxLength={1500}` and concise helper text so invalid input never starts an API request.

## Shared question representation

Add a focused question helper that constructs a normal `Question` from:

- the selected `QuestionMode`;
- the trimmed custom prompt;
- a generated local ID.

Custom questions use `Custom question` for category and source category, omit company, and use a stable local source marker. They continue through the existing `Question` interface, interview session, example generation, and history functions without provider-specific branching.

A new custom `Question` is created only when the user starts an interview or guided answer. Its ID remains stable for that activity, so Practice drafts can be resumed and completed records can be deduplicated normally.

## Practice data flow

`PracticeExperience` owns the question-source and custom-text setup state. When Question bank is active, `startInterview` keeps using `pickRandomQuestion`. When Write your own is active, it creates a custom `Question` and passes it to `createInterviewSession`.

`SetupPanel` remains a presentational component. It receives the source, custom text, validation state, and callbacks, then renders either the current filters or the custom textarea. The existing eligible-question count and empty-filter message apply only to Question bank mode.

## Learn by Example data flow

`ExampleCoach` owns the question-source and custom-text state. `startWalkthrough` resolves either the selected bank question or a newly created custom `Question`, then uses the unchanged generation, retry, validation, and History flow.

Switching back from a generated answer returns to setup with the custom text preserved for editing or reuse.

## History behavior

Custom questions are first-class history records:

- Practice drafts save and resume with the custom prompt and selected mode.
- Completed Practice sessions retain the custom question.
- Completed Learn by Example walkthroughs retain the custom question.
- History labels custom records through the existing question prompt; no migration or storage-schema change is required.

## Testing

Test-first coverage will verify:

- Custom question construction trims input and assigns the selected mode and custom metadata.
- Practice can switch to Write your own, blocks too-short text, and starts with the typed question.
- Practice preserves the existing bank/filter behavior.
- Learn by Example sends the typed question and selected mode to `/api/example` and saves the completed walkthrough to History.
- Learn by Example preserves the existing bank/dropdown behavior.
- Custom text survives switching between sources and returning from a generated answer.
- Existing resume and History tests remain green.

## Non-goals

- Persisting unfinished setup text across page reloads.
- Automatically detecting whether a custom question is PS or AT.
- Adding custom questions permanently to the curated question bank.
- Editing or deleting the custom question from inside an active session.
- Changing Gemini prompts, API schemas, or History storage formats.
