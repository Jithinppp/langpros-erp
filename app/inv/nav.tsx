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
};

const item = (href: string, label: string, icon: ReactNode): NavItem => ({
  href,
  label,
  icon,
  feature: featureForPath(href) ?? undefined,
});

// The manager's mental map: the day's work first, the gear group second,
// setup last. Dashboard leads — the day opens on the numbers.
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Daily",
    items: [
      item(
        "/inv/dashboard",
        "Dashboard",
        <Icon>
          <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
        </Icon>,
      ),
      item(
        "/inv/calendar",
        "Calendar",
        <Icon>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </Icon>,
      ),
      item(
        "/inv/assets",
        "Assets",
        <Icon>
          <path d="M12 3.5 20 8v8l-8 4.5L4 16V8l8-4.5Z" />
          <path d="M4 8l8 4.5L20 8" />
          <path d="M12 12.5V20.5" />
        </Icon>,
      ),
      item(
        "/inv/availability",
        "Availability",
        <Icon>
          <path d="M5 20V10M12 20V4M19 20v-6" />
        </Icon>,
      ),
      item(
        "/inv/maintenance",
        "Maintenance",
        <Icon>
          <path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2.1 2.1 0 0 1-3-3l8.4-8.4Z" />
          <path d="m7.5 13.5-3-3a4 4 0 0 1 5-5l2 2" />
        </Icon>,
      ),
    ],
  },
  {
    label: "Gear",
    items: [
      item(
        "/inv/kits",
        "Kits",
        <Icon>
          <path d="M12 3.5 20.5 8 12 12.5 3.5 8 12 3.5Z" />
          <path d="m3.5 12 8.5 4.5 8.5-4.5" />
          <path d="m3.5 16 8.5 4.5 8.5-4.5" />
        </Icon>,
      ),
      item(
        "/inv/devices",
        "Numbered units",
        <Icon>
          <rect x="7" y="3" width="10" height="18" rx="2.5" />
          <path d="M10.5 7.5h3" />
          <path d="M11 18h2" />
        </Icon>,
      ),
      item(
        "/inv/purchases",
        "Purchases",
        <Icon>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </Icon>,
      ),
      item(
        "/inv/cases",
        "Flight cases",
        <Icon>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M9 7V5a3 3 0 0 1 6 0v2" />
          <path d="M3 12h18" />
        </Icon>,
      ),
      item(
        "/inv/subrent",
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
        "/inv/catalog",
        "Catalog",
        <Icon>
          <path d="M5 4.5h11a2 2 0 0 1 2 2v13H7a2 2 0 0 1-2-2v-13Z" />
          <path d="M5 17.5a2 2 0 0 1 2-2h11" />
          <path d="M9 8.5h5" />
        </Icon>,
      ),
      item(
        "/inv/locations",
        "Locations",
        <Icon>
          <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
          <circle cx="12" cy="10.5" r="2.4" />
        </Icon>,
      ),
      item(
        "/inv/suppliers",
        "Suppliers",
        <Icon>
          <path d="M4 11 12 4l8 7" />
          <path d="M6 10v10h12V10" />
          <path d="M10 20v-4h4v4" />
        </Icon>,
      ),
      item(
        "/inv/audit",
        "Log",
        <Icon>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </Icon>,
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
    const active =
      pathname === navItem.href || pathname.startsWith(`${navItem.href}/`);
    return (
      <Link
        key={navItem.href}
        ref={active && variant === "mobile" ? activeRef : undefined}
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
