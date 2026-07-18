// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { getAiProvider } from "./provider";
import { providerModeLabel } from "./provider-mode";

const names = ["AI_PROVIDER", "GEMINI_API_KEY", "OPENAI_API_KEY"] as const;
const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const name of names) {
    const value = original[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("AI provider selection", () => {
  it("selects Gemini explicitly", () => {
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("gemini");
  });

  it("selects OpenAI explicitly", () => {
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("openai");
  });

  it("selects mock explicitly", () => {
    process.env.AI_PROVIDER = "mock";
    expect(getAiProvider().mode).toBe("mock");
  });

  it("preserves OpenAI then mock fallback when selection is absent", () => {
    delete process.env.AI_PROVIDER;
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("openai");
    delete process.env.OPENAI_API_KEY;
    expect(getAiProvider().mode).toBe("mock");
  });

  it("rejects an explicitly selected provider without its key", () => {
    process.env.AI_PROVIDER = "gemini";
    delete process.env.GEMINI_API_KEY;
    expect(() => getAiProvider()).toThrow("GEMINI_API_KEY");
  });

  it("rejects explicitly selected OpenAI without its key", () => {
    process.env.AI_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;
    expect(() => getAiProvider()).toThrow("OPENAI_API_KEY");
  });

  it("rejects an unknown provider", () => {
    process.env.AI_PROVIDER = "unknown";
    expect(() => getAiProvider()).toThrow("Unsupported AI_PROVIDER");
  });

  it("labels each provider clearly", () => {
    expect(providerModeLabel("gemini")).toBe("Gemini connected");
    expect(providerModeLabel("openai")).toBe("OpenAI connected");
    expect(providerModeLabel("mock")).toBe("Demo mode — scripted prompts");
  });

  it("shows a neutral status until the provider is known", () => {
    expect(providerModeLabel(undefined)).toBe("Connecting…");
  });
});
