import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-extrabold text-navy-900">۴۰۴</p>
      <h1 className="text-xl font-bold text-navy-900">صفحه‌ی موردنظر یافت نشد</h1>
      <p className="text-slate-600">ممکن است نشانی را اشتباه وارد کرده باشید یا این صفحه حذف شده باشد.</p>
      <LinkButton href="/dashboard">بازگشت به داشبورد</LinkButton>
    </div>
  );
}
