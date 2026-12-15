import type { Feedback, InterviewerTurn } from "@/src/ai/schemas";
import type { TranscriptMessage } from "@/src/ai/types";
import type { Question } from "@/src/questions/types";

export interface SessionMessage extends TranscriptMessage {
  id: string;
  phase?: string;
}

export interface InterviewSession {
  id: string;
  question: Question;
  mode: Question["mode"];
  status: "active" | "complete";
  messages: SessionMessage[];
  startedAt: number;
  elapsedSeconds: number;
  progress: number;
  currentPhase: string;
  feedback?: Feedback;
}

function makeMessageId(role: string, index: number) {
  return `${role}-${index + 1}`;
}

export function createInterviewSession(
  question: Question,
  id: string = crypto.randomUUID(),
  startedAt: number = Date.now(),
): InterviewSession {
  return {
    id,
    question,
    mode: question.mode,
    status: "active",
    messages: [],
    startedAt,
    elapsedSeconds: 0,
    progress: 0,
    currentPhase: "opening",
  };
}

export function appendInterviewerTurn(
  session: InterviewSession,
  turn: InterviewerTurn,
): InterviewSession {
  return {
    ...session,
    messages: [
      ...session.messages,
      {
        id: makeMessageId("interviewer", session.messages.length),
        role: "interviewer",
        content: turn.message,
        phase: turn.phase,
      },
    ],
    progress: turn.isComplete ? 100 : turn.progress,
    currentPhase: turn.isComplete ? "complete" : turn.phase,
  };
}

/** True once the interviewer has wrapped up and only feedback remains. */
export function isInterviewWrappedUp(session: InterviewSession) {
  return session.status === "active" && session.currentPhase === "complete";
}

export function appendCandidateTurn(
  session: InterviewSession,
  content: string,
): InterviewSession {
  return {
    ...session,
    messages: [
      ...session.messages,
      {
        id: makeMessageId("candidate", session.messages.length),
        role: "candidate",
        content: content.trim(),
        phase: session.currentPhase,
      },
    ],
  };
}

export function completeInterview(
  session: InterviewSession,
  feedback: Feedback,
  elapsedSeconds: number,
): InterviewSession {
  return {
    ...session,
    status: "complete",
    feedback,
    elapsedSeconds,
    progress: 100,
    currentPhase: "complete",
  };
}
