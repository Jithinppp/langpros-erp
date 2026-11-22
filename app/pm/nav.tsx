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

const items = [
  {
    href: "/pm/calendar",
    label: "Calendar",
    icon: (
      <Icon>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
        <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
      </Icon>
    ),
  },
  {
    href: "/pm",
    label: "Projects",
    icon: (
      <Icon>
        <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
        <path d="M8 4.5v-1a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 3.5v1" />
        <path d="M8 10.5h4M8 14.5h8" />
      </Icon>
    ),
  },
  {
    href: "/pm/clients",
    label: "Clients",
    icon: (
      <Icon>
        <circle cx="10" cy="8.5" r="3.5" />
        <path d="M4 19.5c.8-3 3-4.5 6-4.5s5.2 1.5 6 4.5" />
        <path d="M17 8.5a2.8 2.8 0 1 1 2 2.7c-.6.9-1.6 1.4-2.7 1.3" />
      </Icon>
    ),
  },
  {
    href: "/pm/availability",
    label: "Availability",
    icon: (
      <Icon>
        <path d="M5 20V10M12 20V4M19 20v-6" />
      </Icon>
    ),
  },
  {
    href: "/pm/utils",
    label: "Utils",
    icon: (
      <Icon>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2.2" />
        <circle cx="9" cy="17" r="2.2" />
      </Icon>
    ),
  },
  {
    href: "/pm/suppliers",
    label: "Suppliers",
    icon: (
      <Icon>
        <path d="M4 11 12 4l8 7" />
        <path d="M6 10v10h12V10" />
        <path d="M10 20v-4h4v4" />
      </Icon>
    ),
  },
];

export default function Nav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();

  return (
    <nav
      className={
        variant === "mobile"
          ? "flex gap-1 overflow-x-auto px-4 pb-2"
          : "flex flex-col gap-0.5"
      }
    >
      {items.map((item) => {
        const active =
          item.href === "/pm"
            ? pathname === "/pm" || pathname.startsWith("/pm/project")
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex h-9 shrink-0 items-center gap-2.5 rounded-md px-2 text-[12.5px] font-medium transition-colors ${
              active
                ? "bg-brand-soft text-brand"
                : "text-ink hover:bg-page"
            }`}
          >
            {item.icon}
            <span className="whitespace-nowrap">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
