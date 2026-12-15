import type { Metadata } from "next";
import "./globals.css";
import { auth } from "@/auth";
import { isAuthDisabled } from "@/src/auth/allowlist";
import { AppShell } from "@/src/components/app-shell";

export const metadata: Metadata = {
  title: "PM Practice — Interview Copilot",
  description: "Adaptive Product Sense and Analytical Thinking interview practice.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const signedIn = Boolean((await auth())?.user);
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body><AppShell signedIn={signedIn} showNav={signedIn || isAuthDisabled()}>{children}</AppShell></body>
    </html>
  );
}
