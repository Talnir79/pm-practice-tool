"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/actions/auth";

const links = [
  { href: "/practice", label: "Practice" },
  { href: "/example", label: "Learn by example" },
  { href: "/history", label: "History" },
];

export function AppShell({ children, signedIn = false, showNav = true }: { children: ReactNode; signedIn?: boolean; showNav?: boolean }) {
  const pathname = usePathname();
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" href="/">
          <span className="brand__mark" aria-hidden="true">P</span>
          <span>
            <strong>PM Practice</strong>
            <small>Interview Copilot</small>
          </span>
        </Link>
        {showNav ? (
          <nav aria-label="Primary navigation">
            {links.map((link) => (
              <Link
                className={pathname.startsWith(link.href) ? "nav-link nav-link--active" : "nav-link"}
                href={link.href}
                key={link.href}
              >
                {link.label}
              </Link>
            ))}
            {signedIn ? (
              <form action={signOutAction}>
                <button className="nav-link nav-signout" type="submit">Sign out</button>
              </form>
            ) : null}
          </nav>
        ) : null}
      </header>
      {children}
    </div>
  );
}
