type ErrorRecord = Record<string, unknown>;

function safeText(value: string, maxLength: number) {
  return value
    .replace(/\b(?:AIza|sk-)[A-Za-z0-9_-]{12,}\b/g, "[REDACTED]")
    .slice(0, maxLength);
}

function safeMessage(message: string) {
  return safeText(message, 300);
}

export function aiErrorDetails(error: unknown) {
  const record = typeof error === "object" && error !== null ? (error as ErrorRecord) : {};
  const name = error instanceof Error
    ? error.name
    : typeof record.name === "string" ? record.name : "UnknownError";
  const message = error instanceof Error
    ? error.message
    : typeof record.message === "string" ? record.message : "Unknown AI provider error";
  return {
    name: safeText(name, 80),
    message: safeMessage(message),
    ...(typeof record.status === "number" ? { status: record.status } : {}),
    ...(typeof record.code === "string" ? { code: safeText(record.code, 80) } : {}),
  };
}

export function logAiError(scope: string, error: unknown) {
  console.error(`[AI:${scope}] request failed ${JSON.stringify(aiErrorDetails(error))}`);
}
