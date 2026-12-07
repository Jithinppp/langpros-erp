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
  /** The projects list is the area root; its detail pages belong to it. */
  isActive?: (pathname: string) => boolean;
};

const item = (
  href: string,
  label: string,
  icon: ReactNode,
  isActive?: (pathname: string) => boolean,
): NavItem => ({ href, label, icon, isActive });

// The planner's day first: the calendar, the jobs, and what gear is free.
// Reference data lives in Setup.
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Daily",
    items: [
      item(
        "/pm/dashboard",
        "Dashboard",
        <Icon>
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
        </Icon>,
      ),
      item(
        "/pm/calendar",
        "Calendar",
        <Icon>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </Icon>,
      ),
      item(
        "/pm",
        "Projects",
        <Icon>
          <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
          <path d="M8 4.5v-1a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 3.5v1" />
          <path d="M8 10.5h4M8 14.5h8" />
        </Icon>,
        (pathname) => pathname === "/pm" || pathname.startsWith("/pm/project"),
      ),
      item(
        "/pm/availability",
        "Availability",
        <Icon>
          <path d="M5 20V10M12 20V4M19 20v-6" />
        </Icon>,
      ),
    ],
  },
  {
    label: "Gear",
    items: [
      item(
        "/pm/assets",
        "Assets",
        <Icon>
          <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5Z" />
          <path d="M4 8l8 4.5L20 8" />
          <path d="M12 12.5V20.5" />
        </Icon>,
      ),
      item(
        "/pm/subrent",
        "Sub-rented",
        <Icon>
          <path d="M3 3v18h18V3H3Z" />
          <path d="M3 9h18" />
          <path d="M9 3v18" />
        </Icon>,
      ),
    ],
  },
  {
    label: "Setup",
    items: [
      item(
        "/pm/clients",
        "Clients",
        <Icon>
          <circle cx="10" cy="8.5" r="3.5" />
          <path d="M4 19.5c.8-3 3-4.5 6-4.5s5.2 1.5 6 4.5" />
          <path d="M17 8.5a2.8 2.8 0 1 1 2 2.7c-.6.9-1.6 1.4-2.7 1.3" />
        </Icon>,
      ),
      item(
        "/pm/suppliers",
        "Suppliers",
        <Icon>
          <path d="M4 11 12 4l8 7" />
          <path d="M6 10v10h12V10" />
          <path d="M10 20v-4h4v4" />
        </Icon>,
      ),
      item(
        "/pm/utils",
        "Utils",
        <Icon>
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2.2" />
          <circle cx="9" cy="17" r="2.2" />
        </Icon>,
      ),
    ],
  },
];

export default function Nav({
  variant = "sidebar",
  switchTo,
}: {
  variant?: "sidebar" | "mobile";
  /** For a role that spans two areas, the door to the other one. */
  switchTo?: { href: string; label: string };
}) {
  const pathname = usePathname();
  const switchItem: NavItem | null = switchTo
    ? {
        href: switchTo.href,
        label: switchTo.label,
        icon: (
          <Icon>
            <path d="M7 7h11l-3-3M17 17H6l3 3" />
          </Icon>
        ),
      }
    : null;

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
        {(switchItem ? [switchItem] : [])
          .concat(groups.flatMap((group) => group.items))
          .map(link)}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-0.5">
      {switchItem && (
        <div className="mb-3">
          <p className="section-label px-2 pb-1">Also</p>
          {link(switchItem)}
        </div>
      )}
      {groups.map((group, index) => (
        <div key={group.label}>
          <p
            className={`section-label px-2 pb-1 ${index > 0 ? "pt-5" : ""}`}
          >
            {group.label}
          </p>
          {group.items.map(link)}
        </div>
      ))}
    </nav>
  );
}
