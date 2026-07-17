import { describe, expect, it } from "vitest";
import { getSpeechCapabilities } from "./capabilities";

describe("speech capabilities", () => {
  it("reports unsupported recognition without a browser implementation", () => {
    expect(getSpeechCapabilities({})).toEqual({
      recognition: false,
      synthesis: false,
    });
  });

  it("detects the prefixed recognition implementation", () => {
    expect(
      getSpeechCapabilities({
        webkitSpeechRecognition: class {},
        speechSynthesis: {},
      }),
    ).toEqual({ recognition: true, synthesis: true });
  });
});
