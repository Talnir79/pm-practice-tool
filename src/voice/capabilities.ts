export interface SpeechCapabilities {
  recognition: boolean;
  synthesis: boolean;
}

export function getSpeechCapabilities(
  browser: Record<string, unknown>,
): SpeechCapabilities {
  return {
    recognition: Boolean(
      browser.SpeechRecognition || browser.webkitSpeechRecognition,
    ),
    synthesis: Boolean(browser.speechSynthesis),
  };
}
