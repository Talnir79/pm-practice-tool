"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { loadPracticeDraft, type PracticeDraftActivity } from "@/src/history/storage";
import { createInterviewSession, type InterviewSession } from "@/src/interview/session";
import {
  createCustomQuestion,
  isValidCustomQuestion,
  type QuestionSource,
} from "@/src/questions/custom";
import { filterQuestions, pickRandomQuestion } from "@/src/questions/random";
import type { Question, QuestionFilters, QuestionMode } from "@/src/questions/types";
import { InterviewRoom } from "./interview-room";
import { SetupPanel } from "./setup-panel";

type ActivePractice = {
  session: InterviewSession;
  initialElapsedSeconds: number;
  initialDraft: string;
};

function fromDraft(draft: PracticeDraftActivity): ActivePractice {
  return {
    session: {
      id: draft.id,
      question: draft.question,
      mode: draft.mode,
      status: "active",
      messages: draft.messages,
      startedAt: draft.startedAt,
      elapsedSeconds: draft.elapsedSeconds,
      progress: draft.progress,
      currentPhase: draft.currentPhase,
    },
    initialElapsedSeconds: draft.elapsedSeconds,
    initialDraft: draft.draftAnswer,
  };
}

export function PracticeExperience({
  questions,
  categories,
  companies,
}: {
  questions: Question[];
  categories: Record<QuestionMode, string[]>;
  companies: string[];
}) {
  const [filters, setFilters] = useState<QuestionFilters>({ mode: "ps" });
  const [questionSource, setQuestionSource] = useState<QuestionSource>("bank");
  const [customQuestion, setCustomQuestion] = useState("");
  const [activePractice, setActivePractice] = useState<ActivePractice>();
  const [previousId, setPreviousId] = useState<string>();
  const eligibleCount = useMemo(
    () => filterQuestions(questions, filters).length,
    [questions, filters],
  );
  const customQuestionValid = isValidCustomQuestion(customQuestion);

  useEffect(() => {
    const resumeId = new URLSearchParams(window.location.search).get("resume");
    if (!resumeId) return;
    const draft = loadPracticeDraft(window.localStorage, resumeId);
    if (!draft) return;

    startTransition(() => setActivePractice(fromDraft(draft)));

    const searchParams = new URLSearchParams(window.location.search);
    searchParams.delete("resume");
    const search = searchParams.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`,
    );
  }, []);

  function startInterview() {
    const question =
      questionSource === "custom"
        ? createCustomQuestion(filters.mode, customQuestion)
        : pickRandomQuestion(questions, filters, previousId);
    if (!question) return;
    setPreviousId(question.id);
    setActivePractice({
      session: createInterviewSession(question),
      initialElapsedSeconds: 0,
      initialDraft: "",
    });
  }

  if (activePractice) {
    return (
      <InterviewRoom
        initialSession={activePractice.session}
        initialElapsedSeconds={activePractice.initialElapsedSeconds}
        initialDraft={activePractice.initialDraft}
        onSessionChange={(session) =>
          setActivePractice((current) => current ? { ...current, session } : current)
        }
        onPracticeAnother={() => setActivePractice(undefined)}
      />
    );
  }

  return (
    <main className="practice-page">
      <SetupPanel
        filters={filters}
        categories={categories}
        companies={companies}
        eligibleCount={eligibleCount}
        questionSource={questionSource}
        customQuestion={customQuestion}
        customQuestionValid={customQuestionValid}
        onFiltersChange={setFilters}
        onQuestionSourceChange={setQuestionSource}
        onCustomQuestionChange={setCustomQuestion}
        onStart={startInterview}
      />
      <section className="feature-strip" aria-label="Practice features">
        <div><span>01</span><strong>Adaptive interviewer</strong><p>One focused follow-up at a time.</p></div>
        <div><span>02</span><strong>Speak or type</strong><p>Use whichever feels natural.</p></div>
        <div><span>03</span><strong>Actionable feedback</strong><p>Evidence, gaps, and next moves.</p></div>
      </section>
    </main>
  );
}
