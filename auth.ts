import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { NextResponse } from "next/server";
import { isAuthDisabled, isEmailAllowed, parseAllowedEmails } from "@/src/auth/allowlist";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: { signIn: "/signin", error: "/signin" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  callbacks: {
    // Runs once, right after Google confirms who you are.
    signIn({ profile }) {
      return isEmailAllowed(
        profile?.email,
        profile?.email_verified as boolean | undefined,
        parseAllowedEmails(process.env.ALLOWED_EMAILS),
      );
    },
    // Runs on every request the proxy sees.
    authorized({ auth, request }) {
      if (isAuthDisabled() || auth?.user) return true;
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Sign in required." }, { status: 401 });
      }
      return false; // redirects to /signin
    },
  },
});

/** Second lock inside each API route, in case a request slips past the proxy. */
export async function requireUser(): Promise<NextResponse | null> {
  if (isAuthDisabled()) return null;
  const session = await auth();
  if (session?.user) return null;
  return NextResponse.json({ error: "Sign in required." }, { status: 401 });
}
