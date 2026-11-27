import type { Metadata } from "next";
import { changePasswordAction, updateProfileAction } from "@/app/actions/auth";
import { ActionForm, FormField } from "@/components/action-form";
import { Card, Input, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/fa";

export const metadata: Metadata = { title: "پروفایل کاربری" };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="پروفایل کاربری" subtitle={`نقش: ${ROLE_LABELS[user.role]}`} />
      <Card>
        <h2 className="mb-4 font-bold text-navy-900">ویرایش اطلاعات</h2>
        <ActionForm action={updateProfileAction} submitLabel="ذخیره تغییرات">
          <FormField name="email" label="ایمیل" hint="ایمیل قابل تغییر نیست">
            <Input value={user.email} dir="ltr" readOnly disabled />
          </FormField>
          <FormField name="fullName" label="نام و نام خانوادگی">
            <Input name="fullName" defaultValue={user.fullName} />
          </FormField>
          <FormField name="phone" label="شماره تلفن همراه">
            <Input name="phone" dir="ltr" inputMode="numeric" defaultValue={user.phone ?? ""} />
          </FormField>
        </ActionForm>
      </Card>
      <Card>
        <h2 className="mb-4 font-bold text-navy-900">تغییر رمز عبور</h2>
        <ActionForm action={changePasswordAction} submitLabel="تغییر رمز عبور" resetOnSuccess>
          <FormField name="currentPassword" label="رمز عبور فعلی">
            <Input name="currentPassword" type="password" dir="ltr" autoComplete="current-password" />
          </FormField>
          <FormField name="password" label="رمز عبور جدید" hint="حداقل ۸ نویسه، شامل حرف و عدد">
            <Input name="password" type="password" dir="ltr" autoComplete="new-password" />
          </FormField>
          <FormField name="confirmPassword" label="تکرار رمز عبور">
            <Input name="confirmPassword" type="password" dir="ltr" autoComplete="new-password" />
          </FormField>
        </ActionForm>
      </Card>
    </div>
  );
}
