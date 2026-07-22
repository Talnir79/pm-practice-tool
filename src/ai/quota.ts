export type ExampleErrorKind =
  | "generic"
  | "overloaded"
  | "quota"
  | "daily-quota"
  | "free-tier-unavailable";

export interface ClassifiedExampleError {
  kind: ExampleErrorKind;
  retryAt?: number;
}

function errorRecord(error: unknown) {
  return typeof error === "object" && error !== null
    ? error as Record<string, unknown>
    : {};
}

function safeErrorMessage(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 2_000) : "";
}

function pacificParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const values = Object.fromEntries(
    formatter.formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

function pacificLocalTimeToUtc(year: number, month: number, day: number) {
  const target = Date.UTC(year, month - 1, day, 0, 0, 0);
  let candidate = target;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const rendered = pacificParts(new Date(candidate));
    const renderedAsUtc = Date.UTC(
      rendered.year,
      rendered.month - 1,
      rendered.day,
      rendered.hour,
      rendered.minute,
      rendered.second,
    );
    candidate += target - renderedAsUtc;
  }
  return candidate;
}

function nextPacificMidnight(now: Date) {
  const current = pacificParts(now);
  const tomorrow = new Date(Date.UTC(current.year, current.month - 1, current.day + 1));
  return pacificLocalTimeToUtc(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth() + 1,
    tomorrow.getUTCDate(),
  );
}

export function classifyExampleError(
  error: unknown,
  now: Date = new Date(),
): ClassifiedExampleError {
  const record = errorRecord(error);
  const status = typeof record.status === "number" ? record.status : undefined;
  const message = safeErrorMessage(error);

  if (/FAILED_PRECONDITION/i.test(message) && /free tier/i.test(message)) {
    return { kind: "free-tier-unavailable" };
  }

  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    if (/PerDay|requests? per day|\bRPD\b/i.test(message)) {
      return { kind: "daily-quota", retryAt: nextPacificMidnight(now) };
    }

    const retryDelay = message.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
    if (retryDelay) {
      const seconds = Math.min(Number(retryDelay[1]), 86_400);
      return { kind: "quota", retryAt: now.getTime() + Math.ceil(seconds * 1_000) };
    }
    return { kind: "quota" };
  }

  if ([500, 502, 503, 504].includes(status ?? 0)) {
    return { kind: "overloaded", retryAt: now.getTime() + 30_000 };
  }

  return { kind: "generic" };
}
