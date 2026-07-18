import type { AiProvider } from "./types";
import type { ProviderMode } from "./provider-mode";
import { createGeminiProvider } from "./providers/gemini";
import { createMockProvider } from "./providers/mock";
import { createOpenAiProvider } from "./providers/openai";

export type { ProviderMode } from "./provider-mode";

function requiredKey(name: "GEMINI_API_KEY" | "OPENAI_API_KEY") {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for the selected AI provider.`);
  return value;
}

export function getAiProvider(): { provider: AiProvider; mode: ProviderMode } {
  const selected = process.env.AI_PROVIDER?.trim().toLowerCase();

  if (!selected) {
    const openAiKey = process.env.OPENAI_API_KEY?.trim();
    return openAiKey
      ? { provider: createOpenAiProvider(openAiKey), mode: "openai" }
      : { provider: createMockProvider(), mode: "mock" };
  }

  if (selected === "gemini") {
    return { provider: createGeminiProvider(requiredKey("GEMINI_API_KEY")), mode: "gemini" };
  }
  if (selected === "openai") {
    return { provider: createOpenAiProvider(requiredKey("OPENAI_API_KEY")), mode: "openai" };
  }
  if (selected === "mock") {
    return { provider: createMockProvider(), mode: "mock" };
  }

  throw new Error(`Unsupported AI_PROVIDER "${selected}". Use gemini, openai, or mock.`);
}
