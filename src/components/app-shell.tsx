"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const links = [
  { href: "/practice", label: "Practice" },
  { href: "/example", label: "Learn by example" },
  { href: "/history", label: "History" },
];

export function AppShell({ children }: { children: ReactNode }) {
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
        </nav>
      </header>
      {children}
    </div>
  );
}
