"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";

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

const groups: {
  label: string;
  items: { href: string; label: string; icon: ReactNode }[];
}[] = [
  {
    label: "Admin",
    items: [
      {
        href: "/admin/users",
        label: "Users",
        icon: (
          <Icon>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </Icon>
        ),
      },
      {
        href: "/admin/features",
        label: "Access control",
        icon: (
          <Icon>
            <path d="M12 3.5 19 6v5.5c0 4.4-2.9 7.6-7 8.9-4.1-1.3-7-4.5-7-8.9V6l7-2.5Z" />
            <path d="m9 12 2 2 4-4" />
          </Icon>
        ),
      },
    ],
  },
  {
    label: "Areas",
    items: [
      {
        href: "/pm-inv/dashboard",
        label: "Project & Inventory",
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
        href: "/inv/dashboard",
        label: "Inventory",
        icon: (
          <Icon>
            <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5Z" />
            <path d="M4 8l8 4.5L20 8" />
            <path d="M12 12.5V20.5" />
          </Icon>
        ),
      },
      {
        href: "/pm/dashboard",
        label: "Projects",
        icon: (
          <Icon>
            <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
            <path d="M8 10.5h4M8 14.5h8" />
          </Icon>
        ),
      },
      {
        href: "/tech/dashboard",
        label: "Technician",
        icon: (
          <Icon>
            <rect x="7" y="3" width="10" height="18" rx="2.5" />
            <path d="M10.5 7.5h3" />
            <path d="M11 18h2" />
          </Icon>
        ),
      },
    ],
  },
];

export default function Nav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();
  const link = (navItem: { href: string; label: string; icon: ReactNode }) => {
    const active =
      pathname === navItem.href || pathname.startsWith(`${navItem.href}/`);
    return (
      <Link
        key={navItem.href}
        href={navItem.href}
        className={`flex ${variant === "mobile" ? "h-11" : "my-1 h-8"} shrink-0 items-center gap-2.5 rounded-full px-3 text-[13px] leading-[17px] transition-colors ${
          active
            ? "bg-soft font-[540] text-ink-black"
            : "font-normal text-ink hover:bg-soft"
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
    <nav className="flex flex-col gap-1.5">
      {groups.map((group, index) => (
        <div key={group.label}>
          <p className={`section-label px-2 pb-1 ${index > 0 ? "pt-5" : ""}`}>
            {group.label}
          </p>
          {group.items.map(link)}
        </div>
      ))}
    </nav>
  );
}
