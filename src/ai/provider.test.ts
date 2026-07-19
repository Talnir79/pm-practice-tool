// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { getAiProvider } from "./provider";
import { providerModeLabel } from "./provider-mode";

const names = ["AI_PROVIDER", "GEMINI_API_KEY", "OPENAI_API_KEY", "GEMINI_MODEL"] as const;
const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));

afterEach(() => {
  for (const name of names) {
    const value = original[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("AI provider selection", () => {
  it("selects Gemini with a free-tier key", () => {
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("gemini");
  });

  it("rejects OpenAI to prevent paid calls", () => {
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(() => getAiProvider()).toThrow("Gemini Free tier only");
  });

  it("rejects mock instead of returning scripted content", () => {
    process.env.AI_PROVIDER = "mock";
    expect(() => getAiProvider()).toThrow("Gemini Free tier only");
  });

  it("defaults to Gemini and never falls back to OpenAI or mock", () => {
    delete process.env.AI_PROVIDER;
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(getAiProvider().mode).toBe("gemini");
  });

  it("requires a Gemini key even when another key exists", () => {
    delete process.env.GEMINI_API_KEY;
    process.env.OPENAI_API_KEY = "test-openai-key";
    expect(() => getAiProvider()).toThrow("GEMINI_API_KEY");
  });

  it("rejects an unknown provider", () => {
    process.env.AI_PROVIDER = "unknown";
    expect(() => getAiProvider()).toThrow("Gemini Free tier only");
  });

  it("labels the free provider clearly", () => {
    expect(providerModeLabel("gemini")).toBe("Gemini Free tier connected");
  });

  it("shows a neutral status until the provider is known", () => {
    expect(providerModeLabel(undefined)).toBe("Connecting…");
  });
});
