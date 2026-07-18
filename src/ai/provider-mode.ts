export type ProviderMode = "gemini" | "openai" | "mock";

export function providerModeLabel(mode: ProviderMode) {
  if (mode === "gemini") return "Gemini connected";
  if (mode === "openai") return "OpenAI connected";
  return "Demo mode — scripted prompts";
}
