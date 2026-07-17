"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  RecognitionStatus,
  SpeechRecognitionConstructor,
  SpeechRecognitionLike,
} from "./types";

function getConstructor(): SpeechRecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const browser = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function useSpeechRecognition(
  onTranscript: (value: string) => void,
) {
  const recognitionRef = useRef<SpeechRecognitionLike | undefined>(undefined);
  const baseTextRef = useRef("");
  const [status, setStatus] = useState<RecognitionStatus>("idle");
  const [error, setError] = useState<string>();
  const supported = Boolean(getConstructor());

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setStatus("processing");
  }, []);

  const start = useCallback(
    (existingText: string) => {
      const Recognition = getConstructor();
      if (!Recognition) {
        setStatus("unsupported");
        return;
      }
      setError(undefined);
      setStatus("requesting");
      baseTextRef.current = existingText.trim();
      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      recognition.onstart = () => setStatus("listening");
      recognition.onresult = (event) => {
        const spoken = Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join(" ")
          .trim();
        onTranscript([baseTextRef.current, spoken].filter(Boolean).join(" "));
      };
      recognition.onerror = (event) => {
        const denied = event.error === "not-allowed" || event.error === "service-not-allowed";
        setStatus(denied ? "denied" : "error");
        setError(
          denied
            ? "Microphone permission was denied. You can keep typing your answer."
            : "Voice recognition stopped. Your typed answer is still here.",
        );
      };
      recognition.onend = () =>
        setStatus((current) =>
          current === "denied" || current === "error" ? current : "idle",
        );
      recognitionRef.current = recognition;
      recognition.start();
    },
    [onTranscript],
  );

  useEffect(() => () => recognitionRef.current?.stop(), []);

  return { supported, status: supported ? status : "unsupported", error, start, stop };
}
