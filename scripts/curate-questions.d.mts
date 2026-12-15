import type { Question } from "../src/questions/types";

export interface Rewrite {
  prompt?: string;
  category?: string;
}

export interface Curation {
  additions?: Array<Omit<Question, "category"> & { category?: string }>;
  rewrites?: Record<string, Rewrite>;
  exclusions?: Record<string, string>;
}

export interface CurationResult {
  bank: Question[];
  dropped: { question: Question; reason: string }[];
  duplicates: { kept: Question; dropped: Question[] }[];
}

export const DUPLICATE_THRESHOLD: number;
export function canonicalCompany(company?: string): string | undefined;
export function classifyPs(prompt: string): string;
export function classifyAt(prompt: string): string;
export function classify(mode: Question["mode"], prompt: string): string;
export function ruleExclusion(question: Question): string | undefined;
export function topicTokens(prompt: string): Set<string>;
export function clarityScore(question: Question): number;
export function findDuplicateClusters(questions: Question[], threshold?: number): Question[][];
export function curate(raw: Question[], curation?: Curation): CurationResult;
export function buildReport(raw: Question[], result: CurationResult): string;
