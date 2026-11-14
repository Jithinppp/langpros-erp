"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/inv/dashboard", label: "Dashboard" },
  { href: "/inv/assets", label: "Assets" },
  { href: "/inv/kits", label: "Kits" },
  { href: "/inv/catalog", label: "Catalog" },
  { href: "/inv/locations", label: "Locations" },
  { href: "/inv/maintenance", label: "Maintenance" },
  { href: "/inv/audit", label: "Audit" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto pb-1">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active
                ? "bg-brand text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
