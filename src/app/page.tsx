import Link from "next/link";
import { Logo } from "@/components/app-shell";
import { LinkButton } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/session";

const features = [
  { title: "بانک سؤالات ساختاریافته", text: "سؤالات سال‌های گذشته را بر اساس رشته، درس، مبحث، سال و سطح دشواری جستجو و فیلتر کنید." },
  { title: "ساخت آزمون اختصاصی", text: "با انتخاب مباحث، تعداد سؤال و مدت زمان، آزمونی دقیقاً مطابق نیاز خود تولید کنید." },
  { title: "آزمون آنلاین قابل اتکا", text: "زمان‌سنج مبتنی بر سرور، ذخیره خودکار پاسخ‌ها و بازیابی آزمون پس از قطع اتصال." },
  { title: "پاسخ تشریحی و تحلیل", text: "پس از پایان آزمون، نتیجه‌ی کامل، عملکرد درس‌به‌درس و پاسخ تشریحی هر سؤال را ببینید." },
  { title: "داشبورد پیشرفت", text: "آمار واقعی عملکرد شما در درس‌ها و مباحث مختلف، برای تمرکز بر نقاط ضعف." },
  { title: "علاقه‌مندی‌ها", text: "سؤالات مهم را ذخیره کنید و هر زمان دوباره مرور کنید." },
];

export default async function HomePage() {
  const user = await getCurrentUser();
  return (
    <div className="bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            {user ? (
              <LinkButton href="/dashboard">ورود به داشبورد</LinkButton>
            ) : (
              <>
                <LinkButton href="/login" variant="ghost">
                  ورود
                </LinkButton>
                <LinkButton href="/register">ثبت‌نام</LinkButton>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="bg-navy-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="mb-3 inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-sm text-emerald-300">
            ویژه داوطلبان آزمون کارشناسی ارشد
          </p>
          <h1 className="max-w-3xl text-3xl leading-[1.6] font-extrabold sm:text-5xl sm:leading-[1.5]">
            آمادگی هدفمند برای آزمون ارشد، با تمرین روی سؤالات واقعی
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-navy-100">
            بانک سؤالات چندرشته‌ای، آزمون‌ساز اختصاصی و تحلیل دقیق عملکرد؛ همه در یک سامانه ساده و سریع.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={user ? "/exams/new" : "/register"} className="bg-emerald-500 px-6 py-3 text-base hover:bg-emerald-600">
              {user ? "ساخت آزمون جدید" : "شروع رایگان"}
            </LinkButton>
            <LinkButton href={user ? "/questions" : "/login"} variant="secondary" className="px-6 py-3 text-base">
              {user ? "بانک سؤالات" : "ورود به حساب"}
            </LinkButton>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="mb-8 text-center text-2xl font-bold text-navy-900">امکانات سامانه</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-200 p-5">
              <div className="mb-3 h-1.5 w-10 rounded-full bg-emerald-500" />
              <h3 className="mb-1 font-bold text-navy-900">{f.title}</h3>
              <p className="text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-navy-50">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="mb-8 text-center text-2xl font-bold text-navy-900">مسیر استفاده</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {["ثبت‌نام و انتخاب رشته", "ساخت آزمون و شرکت در آن", "مرور پاسخ‌ها و بهبود نقاط ضعف"].map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 font-bold text-white">
                  {(i + 1).toLocaleString("fa-IR")}
                </span>
                <span className="text-sm font-medium text-navy-900">{t}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        <Link href="/" className="font-medium text-navy-900">
          آزمون‌یار
        </Link>{" "}
        — سامانه آمادگی آزمون کارشناسی ارشد
      </footer>
    </div>
  );
}
