"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      {children}
    </svg>
  );
}

type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  isActive?: (pathname: string) => boolean;
};

const item = (
  href: string,
  label: string,
  icon: ReactNode,
  isActive?: (pathname: string) => boolean,
): NavItem => ({ href, label, icon, isActive });

// The tech's whole day: the jobs they are crewed on, and the month.
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Daily",
    items: [
      item(
        "/tech/calendar",
        "Calendar",
        <Icon>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </Icon>,
      ),
      item(
        "/tech",
        "Projects",
        <Icon>
          <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
          <path d="M8 4.5v-1a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 3.5v1" />
          <path d="M8 10.5h4M8 14.5h8" />
        </Icon>,
        (pathname) => pathname === "/tech" || pathname.startsWith("/tech/project"),
      ),
    ],
  },
];

export default function Nav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();

  const link = (navItem: NavItem) => {
    const active = navItem.isActive
      ? navItem.isActive(pathname)
      : pathname === navItem.href || pathname.startsWith(`${navItem.href}/`);
    return (
      <Link
        key={navItem.href}
        href={navItem.href}
        className={`flex h-9 shrink-0 items-center gap-2.5 rounded-md px-2 text-[12.5px] font-medium transition-colors ${
          active
            ? "bg-brand-soft text-brand"
            : "text-ink hover:bg-page"
        }`}
      >
        {navItem.icon}
        <span className="whitespace-nowrap">{navItem.label}</span>
      </Link>
    );
  };

  if (variant === "mobile") {
    return (
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2">
        {groups.flatMap((group) => group.items).map(link)}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-0.5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="section-label px-2 pb-1">{group.label}</p>
          {group.items.map(link)}
        </div>
      ))}
    </nav>
  );
}
