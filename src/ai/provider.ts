import type { AiProvider } from "./types";
import type { ProviderMode } from "./provider-mode";
import { createGeminiProvider } from "./providers/gemini";

export type { ProviderMode } from "./provider-mode";

function requiredGeminiKey() {
  const value = process.env.GEMINI_API_KEY?.trim();
  if (!value) throw new Error("GEMINI_API_KEY is required for Gemini Free tier generation.");
  return value;
}

export function getAiProvider(): { provider: AiProvider; mode: ProviderMode } {
  const selected = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (selected && selected !== "gemini") {
    throw new Error(`Gemini Free tier only. AI_PROVIDER "${selected}" is disabled.`);
  }
  return {
    provider: createGeminiProvider(requiredGeminiKey(), { model: "gemini-3.5-flash" }),
    mode: "gemini",
  };
}
