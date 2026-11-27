import type { Metadata } from "next";
import Link from "next/link";
import { registerAction } from "@/app/actions/auth";
import { ActionForm, FormField } from "@/components/action-form";
import { Input } from "@/components/ui";

export const metadata: Metadata = { title: "ثبت‌نام" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-bold text-navy-900">ایجاد حساب کاربری</h1>
      <p className="mb-5 text-sm text-slate-500">اطلاعات خود را برای ثبت‌نام وارد کنید.</p>
      <ActionForm action={registerAction} submitLabel="ثبت‌نام" pendingLabel="در حال ثبت‌نام…">
        <FormField name="fullName" label="نام و نام خانوادگی">
          <Input name="fullName" autoComplete="name" placeholder="مثال: سارا محمدی" />
        </FormField>
        <FormField name="email" label="ایمیل">
          <Input name="email" type="email" dir="ltr" autoComplete="email" placeholder="example@email.com" />
        </FormField>
        <FormField name="phone" label="شماره تلفن همراه">
          <Input name="phone" type="tel" dir="ltr" inputMode="numeric" autoComplete="tel" placeholder="09123456789" />
        </FormField>
        <FormField name="password" label="رمز عبور" hint="حداقل ۸ نویسه، شامل حرف و عدد">
          <Input name="password" type="password" dir="ltr" autoComplete="new-password" />
        </FormField>
        <FormField name="confirmPassword" label="تکرار رمز عبور">
          <Input name="confirmPassword" type="password" dir="ltr" autoComplete="new-password" />
        </FormField>
      </ActionForm>
      <p className="mt-5 text-center text-sm text-slate-600">
        قبلاً ثبت‌نام کرده‌اید؟{" "}
        <Link href="/login" className="text-blue-700 hover:underline">
          ورود
        </Link>
      </p>
    </>
  );
}
