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
});
