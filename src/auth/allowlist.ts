/**
 * Who may use the app. Google proves who you are (authentication);
 * this list decides whether that person gets in (authorization).
 *
 * ALLOWED_EMAILS is a comma-separated list, e.g. "me@gmail.com,friend@gmail.com".
 * An empty or missing list lets nobody in (fail closed).
 */
export function parseAllowedEmails(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(
  email: string | null | undefined,
  emailVerified: boolean | null | undefined,
  allowed: string[],
): boolean {
  if (!email || emailVerified !== true) return false;
  return allowed.includes(email.trim().toLowerCase());
}

/** Local `pnpm dev` without Google keys skips sign-in. Never in production. */
export function isAuthDisabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV === "development" && !env.AUTH_GOOGLE_ID;
}
