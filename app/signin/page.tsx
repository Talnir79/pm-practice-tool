import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signInWithGoogle } from "@/app/actions/auth";
import { isAuthDisabled } from "@/src/auth/allowlist";

type Props = { searchParams: Promise<{ callbackUrl?: string; error?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const { callbackUrl, error } = await searchParams;
  if (isAuthDisabled() || (await auth())?.user) redirect("/practice");

  return (
    <main className="home-page signin-page">
      <section className="hero">
        <p className="eyebrow">Private practice room</p>
        <h1>Sign in to keep practicing.</h1>
        <p>This app is private. Sign in with the Google account that has access.</p>
        {error ? (
          <p className="signin-error" role="alert">
            {error === "AccessDenied"
              ? "That Google account doesn't have access."
              : "Sign-in didn't work. Try again."}
          </p>
        ) : null}
        <form action={signInWithGoogle} className="hero__actions">
          <input name="callbackUrl" type="hidden" value={callbackUrl ?? "/practice"} />
          <button className="button button--primary" type="submit">Continue with Google</button>
        </form>
      </section>
    </main>
  );
}
