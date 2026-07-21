import { describe, expect, it } from "vitest";
import { classifyExampleError } from "./quota";

describe("classifyExampleError", () => {
  const now = new Date("2026-07-19T12:00:00.000Z");

  it("uses Gemini retryDelay for a short quota countdown", () => {
    const result = classifyExampleError(
      Object.assign(new Error('429 RESOURCE_EXHAUSTED retryDelay: "45s"'), { status: 429 }),
      now,
    );

    expect(result).toEqual({ kind: "quota", retryAt: now.getTime() + 45_000 });
  });

  it("uses the next midnight Pacific for a daily free quota", () => {
    const result = classifyExampleError(
      Object.assign(
        new Error("GenerateRequestsPerDayPerProjectPerModel-FreeTier"),
        { status: 429 },
      ),
      now,
    );

    expect(result).toEqual({
      kind: "daily-quota",
      retryAt: Date.parse("2026-07-20T07:00:00.000Z"),
    });
  });

  it("recognizes a region where free tier is unavailable", () => {
    const result = classifyExampleError(
      Object.assign(new Error("FAILED_PRECONDITION: free tier is not available in your country"), {
        status: 400,
      }),
      now,
    );

    expect(result).toEqual({ kind: "free-tier-unavailable" });
  });

  it("recognizes temporary Gemini capacity failures", () => {
    const result = classifyExampleError(
      Object.assign(new Error("UNAVAILABLE: high demand"), { status: 503 }),
      now,
    );

    expect(result).toEqual({ kind: "overloaded", retryAt: now.getTime() + 30_000 });
  });

  it("keeps unrelated provider failures generic", () => {
    expect(classifyExampleError(new Error("provider leaked request body"), now))
      .toEqual({ kind: "generic" });
  });
});
