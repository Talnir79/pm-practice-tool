type ErrorRecord = Record<string, unknown>;

function safeMessage(message: string) {
  return message
    .replace(/\b(?:AIza|sk-)[A-Za-z0-9_-]{12,}\b/g, "[REDACTED]")
    .slice(0, 300);
}

export function aiErrorDetails(error: unknown) {
  const record = typeof error === "object" && error !== null ? (error as ErrorRecord) : {};
  return {
    name: error instanceof Error ? error.name : "UnknownError",
    message: error instanceof Error ? safeMessage(error.message) : "Unknown AI provider error",
    ...(typeof record.status === "number" ? { status: record.status } : {}),
    ...(typeof record.code === "string" ? { code: record.code } : {}),
  };
}

export function logAiError(scope: string, error: unknown) {
  console.error(`[AI:${scope}] request failed`, aiErrorDetails(error));
}
