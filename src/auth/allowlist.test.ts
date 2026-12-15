import { describe, expect, it } from "vitest";
import { isAuthDisabled, isEmailAllowed, parseAllowedEmails } from "./allowlist";

describe("parseAllowedEmails", () => {
  it("splits, trims and lowercases", () => {
    expect(parseAllowedEmails(" Me@Gmail.com , other@x.com,")).toEqual(["me@gmail.com", "other@x.com"]);
  });
  it("returns an empty list when unset", () => {
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails("")).toEqual([]);
  });
});

describe("isEmailAllowed", () => {
  const allowed = ["me@gmail.com"];
  it("lets in a verified allowlisted email, ignoring case", () => {
    expect(isEmailAllowed("ME@gmail.com", true, allowed)).toBe(true);
  });
  it("turns away other accounts", () => {
    expect(isEmailAllowed("stranger@gmail.com", true, allowed)).toBe(false);
  });
  it("turns away unverified emails", () => {
    expect(isEmailAllowed("me@gmail.com", false, allowed)).toBe(false);
    expect(isEmailAllowed("me@gmail.com", undefined, allowed)).toBe(false);
  });
  it("lets nobody in when the list is empty", () => {
    expect(isEmailAllowed("me@gmail.com", true, [])).toBe(false);
  });
});

describe("isAuthDisabled", () => {
  it("only skips sign-in in local dev without Google keys", () => {
    expect(isAuthDisabled({ NODE_ENV: "development" })).toBe(true);
    expect(isAuthDisabled({ NODE_ENV: "development", AUTH_GOOGLE_ID: "x" })).toBe(false);
    expect(isAuthDisabled({ NODE_ENV: "production" })).toBe(false);
  });
});
