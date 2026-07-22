import { z } from "zod";
import {
  exampleWalkthroughSchema,
  feedbackSchema,
  type ExampleWalkthrough,
  type Feedback,
} from "@/src/ai/schemas";
import type { ProviderMode } from "@/src/ai/provider-mode";
import type {
  InterviewSession,
  SessionMessage,
} from "@/src/interview/session";
import type { Question, QuestionMode } from "@/src/questions/types";

export const LEGACY_HISTORY_KEY = "pm-interview-copilot:history:v1";
export const HISTORY_KEY = "pm-interview-copilot:history:v2";

const questionSchema = z
  .object({
    id: z.string(),
    prompt: z.string(),
    mode: z.enum(["ps", "at"]),
    category: z.string(),
    sourceCategory: z.string(),
    company: z.string().optional(),
    sourceUrl: z.string(),
  })
  .strict();

const sessionMessageSchema = z
  .object({
    id: z.string(),
    role: z.enum(["interviewer", "candidate"]),
    content: z.string(),
    phase: z.string().optional(),
  })
  .strict();

const practiceFieldsSchema = z.object({
  id: z.string().min(1),
  mode: z.enum(["ps", "at"]),
  question: questionSchema,
  messages: z.array(sessionMessageSchema),
  startedAt: z.number(),
  updatedAt: z.number(),
  elapsedSeconds: z.number().nonnegative(),
  progress: z.number(),
  currentPhase: z.string(),
});

const practiceDraftSchema = practiceFieldsSchema
  .extend({
    activityType: z.literal("practice"),
    status: z.literal("in-progress"),
    draftAnswer: z.string(),
  })
  .strict();

const completedPracticeSchema = practiceFieldsSchema
  .extend({
    activityType: z.literal("practice"),
    status: z.literal("complete"),
    feedback: feedbackSchema,
  })
  .strict();

const completedExampleSchema = z
  .object({
    activityType: z.literal("example"),
    status: z.literal("complete"),
    id: z.string().min(1),
    mode: z.enum(["ps", "at"]),
    question: questionSchema,
    walkthrough: exampleWalkthroughSchema,
    providerMode: z.enum(["gemini", "openai", "mock"]).optional(),
    startedAt: z.number(),
    updatedAt: z.number(),
  })
  .strict();

const historyActivitySchema = z.union([
  practiceDraftSchema,
  completedPracticeSchema,
  completedExampleSchema,
]);

const legacyHistoryEntrySchema = z
  .object({
    id: z.string().min(1),
    mode: z.enum(["ps", "at"]),
    status: z.literal("complete"),
    question: questionSchema,
    messages: z.array(sessionMessageSchema),
    startedAt: z.number(),
    elapsedSeconds: z.number().nonnegative(),
    progress: z.number(),
    currentPhase: z.string(),
    feedback: feedbackSchema,
  })
  .strict();

export type PracticeDraftActivity = {
  activityType: "practice";
  status: "in-progress";
  id: string;
  mode: QuestionMode;
  question: Question;
  messages: SessionMessage[];
  startedAt: number;
  updatedAt: number;
  elapsedSeconds: number;
  progress: number;
  currentPhase: string;
  draftAnswer: string;
};

export type CompletedPracticeActivity = Omit<PracticeDraftActivity, "status" | "draftAnswer"> & {
  status: "complete";
  feedback: Feedback;
};

export type CompletedExampleActivity = {
  activityType: "example";
  status: "complete";
  id: string;
  mode: QuestionMode;
  question: Question;
  walkthrough: ExampleWalkthrough;
  providerMode?: ProviderMode;
  startedAt: number;
  updatedAt: number;
};

export type HistoryActivity =
  | PracticeDraftActivity
  | CompletedPracticeActivity
  | CompletedExampleActivity;

/** @deprecated Use CompletedPracticeActivity. The history UI migrates in a later task. */
export type HistoryEntry = CompletedPracticeActivity;

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function normalizeActivities(activities: HistoryActivity[]): HistoryActivity[] {
  const newestFirst = [...activities].sort((left, right) => right.updatedAt - left.updatedAt);
  const unique = new Map<string, HistoryActivity>();
  for (const activity of newestFirst) {
    if (!unique.has(activity.id)) unique.set(activity.id, activity);
  }
  return [...unique.values()].slice(0, 50);
}

function parseActivities(raw: string | null): HistoryActivity[] {
  if (raw === null) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const result = historyActivitySchema.safeParse(entry);
      return result.success ? [result.data] : [];
    });
  } catch {
    return [];
  }
}

function parseLegacyActivities(raw: string | null): HistoryActivity[] {
  if (raw === null) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry) => {
      const result = legacyHistoryEntrySchema.safeParse(entry);
      if (!result.success) return [];
      return [{
        ...result.data,
        activityType: "practice" as const,
        updatedAt: result.data.startedAt + result.data.elapsedSeconds * 1000,
      }];
    });
  } catch {
    return [];
  }
}

function writeActivities(storage: StorageLike, activities: HistoryActivity[]): boolean {
  try {
    const valid = activities.flatMap((activity) => {
      const result = historyActivitySchema.safeParse(activity);
      return result.success ? [result.data] : [];
    });
    storage.setItem(HISTORY_KEY, JSON.stringify(normalizeActivities(valid)));
    return true;
  } catch {
    return false;
  }
}

export function loadHistory(storage: StorageLike): HistoryActivity[] {
  try {
    const versioned = storage.getItem(HISTORY_KEY);
    if (versioned !== null) return normalizeActivities(parseActivities(versioned));

    const migrated = normalizeActivities(parseLegacyActivities(storage.getItem(LEGACY_HISTORY_KEY)));
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(migrated));
    } catch {
      // A storage quota or access failure must not interrupt the live app.
    }
    return migrated;
  } catch {
    return [];
  }
}

function upsertActivity(storage: StorageLike, activity: HistoryActivity): boolean {
  const candidate = historyActivitySchema.safeParse(activity);
  if (!candidate.success) return false;

  const current = loadHistory(storage).filter((item) => item.id !== candidate.data.id);
  return writeActivities(storage, [...current, candidate.data]);
}

export function savePracticeDraft(
  storage: StorageLike,
  session: InterviewSession,
  elapsedSeconds: number,
  draftAnswer: string,
): boolean {
  if (session.status !== "active") return false;

  return upsertActivity(storage, {
    activityType: "practice",
    status: "in-progress",
    id: session.id,
    mode: session.mode,
    question: session.question,
    messages: session.messages,
    startedAt: session.startedAt,
    updatedAt: Date.now(),
    elapsedSeconds,
    progress: session.progress,
    currentPhase: session.currentPhase,
    draftAnswer,
  });
}

export function saveCompletedPractice(storage: StorageLike, session: InterviewSession): boolean {
  if (session.status !== "complete" || !session.feedback) return false;

  return upsertActivity(storage, {
    activityType: "practice",
    status: "complete",
    id: session.id,
    mode: session.mode,
    question: session.question,
    messages: session.messages,
    startedAt: session.startedAt,
    updatedAt: Date.now(),
    elapsedSeconds: session.elapsedSeconds,
    progress: session.progress,
    currentPhase: session.currentPhase,
    feedback: session.feedback,
  });
}

export function saveCompletedExample(
  storage: StorageLike,
  question: Question,
  walkthrough: ExampleWalkthrough,
  providerMode?: ProviderMode,
  id?: string,
  now: number = Date.now(),
): boolean {
  return upsertActivity(storage, {
    activityType: "example",
    status: "complete",
    id: id ?? crypto.randomUUID(),
    mode: question.mode,
    question,
    walkthrough,
    providerMode,
    startedAt: now,
    updatedAt: now,
  });
}

export function loadPracticeDraft(
  storage: StorageLike,
  id: string,
): PracticeDraftActivity | undefined {
  const activity = loadHistory(storage).find(
    (item): item is PracticeDraftActivity =>
      item.id === id && item.activityType === "practice" && item.status === "in-progress",
  );
  return activity;
}

export function deleteHistoryEntry(storage: StorageLike, id: string): boolean {
  return writeActivities(
    storage,
    loadHistory(storage).filter((item) => item.id !== id),
  );
}

export function clearHistory(storage: StorageLike): boolean {
  try {
    storage.removeItem(LEGACY_HISTORY_KEY);
    storage.removeItem(HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}

/** @deprecated Use saveCompletedPractice. Kept until the practice UI migrates to the focused API. */
export function saveSession(storage: StorageLike, session: InterviewSession): boolean {
  return saveCompletedPractice(storage, session);
}
