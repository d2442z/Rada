import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/actions/auth";
import { ActionForm, FormField } from "@/components/action-form";
import { Input } from "@/components/ui";

export const metadata: Metadata = { title: "فراموشی رمز عبور" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-bold text-navy-900">فراموشی رمز عبور</h1>
      <p className="mb-5 text-sm text-slate-500">ایمیل حساب خود را وارد کنید تا پیوند بازیابی برای شما ارسال شود.</p>
      <ActionForm action={forgotPasswordAction} submitLabel="ارسال پیوند بازیابی">
        <FormField name="email" label="ایمیل">
          <Input name="email" type="email" dir="ltr" autoComplete="email" placeholder="example@email.com" />
        </FormField>
      </ActionForm>
      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="text-blue-700 hover:underline">
          بازگشت به صفحه ورود
        </Link>
      </p>
    </>
  );
}
