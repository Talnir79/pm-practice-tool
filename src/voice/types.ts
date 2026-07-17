export type RecognitionStatus =
  | "unsupported"
  | "idle"
  | "requesting"
  | "listening"
  | "processing"
  | "denied"
  | "error";

export interface RecognitionAlternativeLike {
  transcript: string;
}

export interface RecognitionResultLike {
  0: RecognitionAlternativeLike;
  isFinal: boolean;
}

export interface RecognitionEventLike {
  results: ArrayLike<RecognitionResultLike>;
}

export interface RecognitionErrorLike {
  error: string;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: RecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
