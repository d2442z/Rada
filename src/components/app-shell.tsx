import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions/auth";
import { MobileNav, NavLinks, type NavItem } from "@/components/nav-links";
import type { SessionUser } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/fa";

export const candidateNav: NavItem[] = [
  { href: "/dashboard", label: "داشبورد" },
  { href: "/questions", label: "بانک سؤالات" },
  { href: "/exams/new", label: "آزمون جدید" },
  { href: "/exams", label: "آزمون‌های من", exact: true },
  { href: "/favorites", label: "علاقه‌مندی‌ها" },
  { href: "/profile", label: "پروفایل کاربری" },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "آمار سامانه", exact: true },
  { href: "/admin/users", label: "مدیریت کاربران" },
  { href: "/admin/fields", label: "مدیریت رشته‌ها" },
  { href: "/admin/subjects", label: "مدیریت دروس" },
  { href: "/admin/topics", label: "مدیریت مباحث" },
  { href: "/admin/questions", label: "مدیریت سؤالات" },
  { href: "/admin/import", label: "درون‌ریزی سؤالات" },
  { href: "/dashboard", label: "بازگشت به داشبورد", exact: true },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`flex items-center gap-2 text-lg font-bold ${light ? "text-white" : "text-navy-900"}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-base text-white">آ</span>
      آزمون‌یار
    </span>
  );
}

export function AppShell({
  user,
  area,
  children,
}: {
  user: SessionUser;
  area: "candidate" | "admin";
  children: ReactNode;
}) {
  const items =
    area === "admin"
      ? adminNav
      : user.role === "admin"
        ? [...candidateNav, { href: "/admin", label: "پنل مدیریت", exact: true }]
        : candidateNav;
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-navy-900 p-4 lg:flex lg:sticky lg:top-0 lg:h-screen">
        <Link href="/" className="mb-6 px-2 pt-2">
          <Logo light />
        </Link>
        {area === "admin" && (
          <p className="mb-2 px-3 text-xs font-medium text-emerald-300">پنل مدیریت</p>
        )}
        <NavLinks items={items} />
        <div className="mt-auto border-t border-white/10 pt-4">
          <p className="truncate px-2 text-sm font-medium text-white">{user.fullName}</p>
          <p className="px-2 text-xs text-navy-100">{ROLE_LABELS[user.role]}</p>
          <form action={logoutAction} className="mt-3">
            <button className="w-full rounded-lg border border-white/20 px-3 py-2 text-sm text-white hover:bg-white/10">
              خروج از حساب
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="relative flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
          <Link href="/">
            <Logo light />
          </Link>
          <div className="flex items-center gap-2">
            <form action={logoutAction}>
              <button className="rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white">خروج</button>
            </form>
            <MobileNav items={items} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
