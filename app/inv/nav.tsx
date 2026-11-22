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
    href: "/inv/calendar",
    label: "Calendar",
    icon: (
      <Icon>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
        <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
      </Icon>
    ),
  },
  {
    href: "/inv/dashboard",
    label: "Dashboard",
    icon: (
      <Icon>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
      </Icon>
    ),
  },
  {
    href: "/inv/assets",
    label: "Assets",
    icon: (
      <Icon>
        <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5Z" />
        <path d="M4 8l8 4.5L20 8" />
        <path d="M12 12.5V20.5" />
      </Icon>
    ),
  },
  {
    href: "/inv/kits",
    label: "Kits",
    icon: (
      <Icon>
        <path d="M12 3.5 20.5 8 12 12.5 3.5 8 12 3.5Z" />
        <path d="m3.5 12 8.5 4.5 8.5-4.5" />
        <path d="m3.5 16 8.5 4.5 8.5-4.5" />
      </Icon>
    ),
  },
  {
    href: "/inv/devices",
    label: "Numbered units",
    icon: (
      <Icon>
        <rect x="7" y="3" width="10" height="18" rx="2.5" />
        <path d="M10.5 7.5h3" />
        <path d="M11 18h2" />
      </Icon>
    ),
  },
  {
    href: "/inv/availability",
    label: "Availability",
    icon: (
      <Icon>
        <path d="M5 20V10M12 20V4M19 20v-6" />
      </Icon>
    ),
  },
  {
    href: "/inv/cases",
    label: "Flight cases",
    icon: (
      <Icon>
        <rect x="4" y="7" width="16" height="13" rx="2" />
        <path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" />
        <path d="M4 12h16" />
      </Icon>
    ),
  },
  {
    href: "/inv/catalog",
    label: "Catalog",
    icon: (
      <Icon>
        <path d="M5 4.5h11a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2v-13Z" />
        <path d="M5 17.5a2 2 0 0 1 2-2h11" />
        <path d="M9 8.5h5" />
      </Icon>
    ),
  },
  {
    href: "/inv/locations",
    label: "Locations",
    icon: (
      <Icon>
        <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
        <circle cx="12" cy="10.5" r="2.4" />
      </Icon>
    ),
  },
  {
    href: "/inv/suppliers",
    label: "Suppliers",
    icon: (
      <Icon>
        <path d="M4 11 12 4l8 7" />
        <path d="M6 10v10h12V10" />
        <path d="M10 20v-4h4v4" />
      </Icon>
    ),
  },
  {
    href: "/inv/maintenance",
    label: "Maintenance",
    icon: (
      <Icon>
        <path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2.1 2.1 0 0 1-3-3l8.4-8.4Z" />
        <path d="m7.5 13.5-3-3a4 4 0 0 1 5-5l2 2" />
      </Icon>
    ),
  },
  {
    href: "/inv/audit",
    label: "Log",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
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
          pathname === item.href || pathname.startsWith(`${item.href}/`);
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
