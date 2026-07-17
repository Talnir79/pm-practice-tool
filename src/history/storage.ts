import { z } from "zod";
import { feedbackSchema } from "@/src/ai/schemas";
import type { InterviewSession } from "@/src/interview/session";

export const HISTORY_KEY = "pm-interview-copilot:history:v1";

const historyEntrySchema = z
  .object({
    id: z.string().min(1),
    mode: z.enum(["ps", "at"]),
    status: z.literal("complete"),
    question: z
      .object({
        id: z.string(),
        prompt: z.string(),
        mode: z.enum(["ps", "at"]),
        category: z.string(),
        sourceCategory: z.string(),
        company: z.string().optional(),
        sourceUrl: z.string(),
      })
      .strict(),
    messages: z.array(
      z
        .object({
          id: z.string(),
          role: z.enum(["interviewer", "candidate"]),
          content: z.string(),
          phase: z.string().optional(),
        })
        .strict(),
    ),
    startedAt: z.number(),
    elapsedSeconds: z.number().nonnegative(),
    progress: z.number(),
    currentPhase: z.string(),
    feedback: feedbackSchema,
  })
  .strict();

const historySchema = z.array(historyEntrySchema).max(50);

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function loadHistory(storage: StorageLike): HistoryEntry[] {
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = historySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveSession(
  storage: StorageLike,
  session: InterviewSession,
): boolean {
  if (session.status !== "complete" || !session.feedback) return false;
  try {
    const entry = historyEntrySchema.parse(session);
    const next = [
      entry,
      ...loadHistory(storage).filter((item) => item.id !== entry.id),
    ].slice(0, 50);
    storage.setItem(HISTORY_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory(storage: StorageLike): boolean {
  try {
    storage.removeItem(HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}
