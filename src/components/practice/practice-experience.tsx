"use client";

import { useMemo, useState } from "react";
import { createInterviewSession, type InterviewSession } from "@/src/interview/session";
import { filterQuestions, pickRandomQuestion } from "@/src/questions/random";
import type { Question, QuestionFilters, QuestionMode } from "@/src/questions/types";
import { InterviewRoom } from "./interview-room";
import { SetupPanel } from "./setup-panel";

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
  const [session, setSession] = useState<InterviewSession>();
  const [previousId, setPreviousId] = useState<string>();
  const eligibleCount = useMemo(
    () => filterQuestions(questions, filters).length,
    [questions, filters],
  );

  function startInterview() {
    const question = pickRandomQuestion(questions, filters, previousId);
    if (!question) return;
    setPreviousId(question.id);
    setSession(createInterviewSession(question));
  }

  if (session) {
    return (
      <InterviewRoom
        initialSession={session}
        onSessionChange={setSession}
        onPracticeAnother={() => setSession(undefined)}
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
        onFiltersChange={setFilters}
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
