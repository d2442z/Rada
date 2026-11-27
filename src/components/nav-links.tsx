"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/components/ui";

export type NavItem = { href: string; label: string; exact?: boolean };

function useIsActive() {
  const pathname = usePathname();
  return (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}

export function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const isActive = useIsActive();
  return (
    <nav className="flex flex-col gap-1" aria-label="منوی اصلی">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          onClick={onNavigate}
          aria-current={isActive(it) ? "page" : undefined}
          className={cn(
            "rounded-lg px-3 py-2 text-sm transition-colors",
            isActive(it) ? "bg-white/15 font-medium text-white" : "text-navy-100 hover:bg-white/10 hover:text-white",
          )}
        >
          {it.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-label="باز و بسته کردن منو"
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white"
      >
        {open ? "✕ بستن" : "☰ منو"}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 border-t border-white/10 bg-navy-900 p-3 shadow-lg">
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
