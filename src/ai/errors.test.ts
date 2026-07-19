import { describe, expect, it } from "vitest";
import { aiErrorDetails } from "./errors";

describe("AI error diagnostics", () => {
  it("keeps useful upstream fields and drops secrets and request bodies", () => {
    const error = Object.assign(new Error("Quota exceeded for AIza0123456789abcdefghijk"), {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      apiKey: "secret-key",
      request: { transcript: "private answer" },
    });

    expect(aiErrorDetails(error)).toEqual({
      name: "Error",
      message: "Quota exceeded for [REDACTED]",
      status: 429,
      code: "RESOURCE_EXHAUSTED",
    });
  });

  it("redacts and bounds upstream name and code fields", () => {
    const error = Object.assign(new Error("Request failed"), {
      name: `AIza0123456789abcdefghijk ${"N".repeat(100)}`,
      code: `sk-0123456789abcdefghijklmnop_${"C".repeat(100)}`,
    });

    const details = aiErrorDetails(error);

    expect(details.name).toMatch(/^\[REDACTED\]/);
    expect(details.name.length).toBeLessThanOrEqual(80);
    expect(details.code).toMatch(/^\[REDACTED\]/);
    expect(details.code?.length).toBeLessThanOrEqual(80);
  });

  it("keeps safe fields from provider errors that are plain objects", () => {
    expect(aiErrorDetails({
      name: "ApiError",
      message: "Invalid structured output schema",
      status: 400,
    })).toEqual({
      name: "ApiError",
      message: "Invalid structured output schema",
      status: 400,
    });
  });
});
