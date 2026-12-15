"use server";

import { signIn, signOut } from "@/auth";

export async function signInWithGoogle(formData: FormData) {
  const from = formData.get("callbackUrl");
  // Auth.js only follows redirects to this same site, so an outside URL here is ignored.
  const redirectTo = typeof from === "string" && from ? from : "/practice";
  await signIn("google", { redirectTo });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}
