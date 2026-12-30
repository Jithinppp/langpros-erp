"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { featureForPath } from "@/lib/features";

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
  feature?: string;
  /** Nested routes that belong to this entry. */
  isActive?: (pathname: string) => boolean;
};

const item = (
  href: string,
  label: string,
  icon: ReactNode,
  isActive?: (pathname: string) => boolean,
): NavItem => ({ href, label, icon, isActive, feature: featureForPath(href) ?? undefined });

const exactOrChild = (href: string) => (pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

// One person, both jobs: the day first, then projects, then the warehouse.
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      item(
        "/pm-inv/dashboard",
        "Dashboard",
        <Icon>
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
        </Icon>,
        (pathname) => pathname === "/pm-inv/dashboard",
      ),
      item(
        "/pm-inv/calendar",
        "Calendar",
        <Icon>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </Icon>,
        exactOrChild("/pm-inv/calendar"),
      ),
      item(
        "/pm-inv/availability",
        "Availability",
        <Icon>
          <path d="M5 20V10M12 20V4M19 20v-6" />
        </Icon>,
        exactOrChild("/pm-inv/availability"),
      ),
    ],
  },
  {
    label: "Projects",
    items: [
      item(
        "/pm-inv/projects",
        "Projects",
        <Icon>
          <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
          <path d="M8 4.5v-1a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 3.5v1" />
          <path d="M8 10.5h4M8 14.5h8" />
        </Icon>,
        exactOrChild("/pm-inv/projects"),
      ),
      item(
        "/pm-inv/clients",
        "Clients",
        <Icon>
          <circle cx="10" cy="8.5" r="3.5" />
          <path d="M4 19.5c.8-3 3-4.5 6-4.5s5.2 1.5 6 4.5" />
          <path d="M17 8.5a2.8 2.8 0 1 1 2 2.7c-.6.9-1.6 1.4-2.7 1.3" />
        </Icon>,
        exactOrChild("/pm-inv/clients"),
      ),
      item(
        "/pm-inv/suppliers",
        "Suppliers",
        <Icon>
          <path d="M4 11 12 4l8 7" />
          <path d="M6 10v10h12V10" />
          <path d="M10 20v-4h4v4" />
        </Icon>,
        exactOrChild("/pm-inv/suppliers"),
      ),
      item(
        "/pm-inv/venues",
        "Venues",
        <Icon>
          <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2.4" />
        </Icon>,
        exactOrChild("/pm-inv/venues"),
      ),
      item(
        "/pm-inv/utils",
        "Utils",
        <Icon>
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2.2" />
          <circle cx="9" cy="17" r="2.2" />
        </Icon>,
        exactOrChild("/pm-inv/utils"),
      ),
    ],
  },
  {
    label: "Inventory",
    items: [
      item(
        "/pm-inv/assets",
        "Assets",
        <Icon>
          <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5Z" />
          <path d="M4 8l8 4.5L20 8" />
          <path d="M12 12.5V20.5" />
        </Icon>,
        exactOrChild("/pm-inv/assets"),
      ),
      item(
        "/pm-inv/kits",
        "Kits",
        <Icon>
          <path d="M12 3.5 20.5 8 12 12.5 3.5 8 12 3.5Z" />
          <path d="m3.5 12 8.5 4.5 8.5-4.5" />
          <path d="m3.5 16 8.5 4.5 8.5-4.5" />
        </Icon>,
        exactOrChild("/pm-inv/kits"),
      ),
      item(
        "/pm-inv/devices",
        "Numbered units",
        <Icon>
          <rect x="7" y="3" width="10" height="18" rx="2.5" />
          <path d="M10.5 7.5h3" />
          <path d="M11 18h2" />
        </Icon>,
        exactOrChild("/pm-inv/devices"),
      ),
      item(
        "/pm-inv/purchases",
        "Purchases",
        <Icon>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </Icon>,
        exactOrChild("/pm-inv/purchases"),
      ),
      item(
        "/pm-inv/catalog",
        "Catalog",
        <Icon>
          <path d="M5 4.5h11a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2v-13Z" />
          <path d="M5 17.5a2 2 0 0 1 2-2h11" />
          <path d="M9 8.5h5" />
        </Icon>,
        exactOrChild("/pm-inv/catalog"),
      ),
      item(
        "/pm-inv/locations",
        "Locations",
        <Icon>
          <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2.4" />
        </Icon>,
        exactOrChild("/pm-inv/locations"),
      ),
      item(
        "/pm-inv/maintenance",
        "Maintenance",
        <Icon>
          <path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2.1 2.1 0 0 1-3-3l8.4-8.4Z" />
          <path d="m7.5 13.5-3-3a4 4 0 0 1 5-5l2 2" />
        </Icon>,
        exactOrChild("/pm-inv/maintenance"),
      ),
      item(
        "/pm-inv/subrent",
        "Sub-rented",
        <Icon>
          <path d="M3 3v18h18V3H3Z" />
          <path d="M3 9h18" />
          <path d="M9 3v18" />
        </Icon>,
        exactOrChild("/pm-inv/subrent"),
      ),
    ],
  },
  {
    label: "History",
    items: [
      item(
        "/pm-inv/audit",
        "Log",
        <Icon>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </Icon>,
        exactOrChild("/pm-inv/audit"),
      ),
    ],
  },
];

export default function Nav({
  variant = "sidebar",
  disabled = [],
  isAdmin = false,
}: {
  variant?: "sidebar" | "mobile";
  disabled?: string[];
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  const link = (navItem: NavItem) => {
    const active = navItem.isActive
      ? navItem.isActive(pathname)
      : pathname === navItem.href;
    return (
      <Link
        key={navItem.href}
        ref={active && variant === "mobile" ? activeRef : undefined}
        href={navItem.href}
        className={`flex ${variant === "mobile" ? "h-11" : "my-1 h-8"} shrink-0 items-center gap-2.5 rounded-full px-3 text-[13px] leading-[17px] transition-colors ${
          active ? "bg-soft font-[540] text-ink-black" : "font-normal text-ink hover:bg-soft"
        }`}
      >
        {navItem.icon}
        <span className="whitespace-nowrap">{navItem.label}</span>
      </Link>
    );
  };

  const adminGroup = isAdmin
    ? [
        {
          label: "Admin",
          items: [
            item(
              "/admin/features",
              "Access control",
              <Icon>
                <path d="M12 3.5 19 6v5.5c0 4.4-2.9 7.6-7 8.9-4.1-1.3-7-4.5-7-8.9V6l7-2.5Z" />
                <path d="m9 12 2 2 4-4" />
              </Icon>,
            ),
          ],
        },
      ]
    : [];
  const visibleGroups = [
    ...groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (navItem) => !navItem.feature || !disabled.includes(navItem.feature),
        ),
      }))
      .filter((group) => group.items.length > 0),
    ...adminGroup,
  ];

  if (variant === "mobile") {
    return (
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2">
        {visibleGroups.flatMap((group) => group.items).map(link)}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-1.5">
      {visibleGroups.map((group, index) => (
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
