import type { AiProvider } from "./types";
import { createMockProvider } from "./providers/mock";
import { createOpenAiProvider } from "./providers/openai";

export type ProviderMode = "openai" | "mock";

export function getAiProvider(): { provider: AiProvider; mode: ProviderMode } {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (apiKey) return { provider: createOpenAiProvider(apiKey), mode: "openai" };
  return { provider: createMockProvider(), mode: "mock" };
}
