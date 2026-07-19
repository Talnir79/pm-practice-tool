export type ProviderMode = "gemini" | "openai" | "mock";

export function providerModeLabel(mode: ProviderMode | undefined) {
  if (!mode) return "Connecting…";
  if (mode === "gemini") return "Gemini Free tier connected";
  if (mode === "openai") return "OpenAI connected";
  return "Demo mode — scripted prompts";
}
