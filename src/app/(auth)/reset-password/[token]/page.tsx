import type { Metadata } from "next";
import { resetPasswordAction } from "@/app/actions/auth";
import { ActionForm, FormField } from "@/components/action-form";
import { Input } from "@/components/ui";

export const metadata: Metadata = { title: "تعیین رمز عبور جدید" };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <h1 className="mb-1 text-xl font-bold text-navy-900">تعیین رمز عبور جدید</h1>
      <p className="mb-5 text-sm text-slate-500">رمز عبور جدید خود را وارد کنید.</p>
      <ActionForm action={resetPasswordAction} submitLabel="ذخیره رمز عبور">
        <input type="hidden" name="token" value={token} />
        <FormField name="password" label="رمز عبور جدید" hint="حداقل ۸ نویسه، شامل حرف و عدد">
          <Input name="password" type="password" dir="ltr" autoComplete="new-password" />
        </FormField>
        <FormField name="confirmPassword" label="تکرار رمز عبور">
          <Input name="confirmPassword" type="password" dir="ltr" autoComplete="new-password" />
        </FormField>
      </ActionForm>
    </>
  );
}
