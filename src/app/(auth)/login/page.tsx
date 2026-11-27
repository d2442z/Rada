import type { Metadata } from "next";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, FormField } from "@/components/action-form";
import { Alert, Input } from "@/components/ui";

export const metadata: Metadata = { title: "ورود" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-xl font-bold text-navy-900">ورود به حساب کاربری</h1>
      <p className="mb-5 text-sm text-slate-500">برای ادامه ایمیل و رمز عبور خود را وارد کنید.</p>
      {sp.reset && (
        <div className="mb-4">
          <Alert tone="success">رمز عبور شما تغییر کرد. اکنون وارد شوید.</Alert>
        </div>
      )}
      <ActionForm action={loginAction} submitLabel="ورود" pendingLabel="در حال ورود…">
        <FormField name="email" label="ایمیل">
          <Input name="email" type="email" dir="ltr" autoComplete="email" placeholder="example@email.com" />
        </FormField>
        <FormField name="password" label="رمز عبور">
          <Input name="password" type="password" dir="ltr" autoComplete="current-password" />
        </FormField>
      </ActionForm>
      <div className="mt-5 flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-blue-700 hover:underline">
          فراموشی رمز عبور
        </Link>
        <Link href="/register" className="text-blue-700 hover:underline">
          ثبت‌نام
        </Link>
      </div>
    </>
  );
}
