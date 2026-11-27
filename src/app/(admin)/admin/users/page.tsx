import type { Metadata } from "next";
import { updateUserAction } from "@/app/actions/admin";
import { ActionForm, FormField } from "@/components/action-form";
import { Badge, Button, EmptyState, Input, PageHeader, Pagination, Select, Table, td, th } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { ROLE_LABELS, formatDate, toFa } from "@/lib/fa";
import { listUsers } from "@/server/admin";

export const metadata: Metadata = { title: "مدیریت کاربران" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const q = sp.q?.trim().slice(0, 100) || undefined;
  const { items, total, pageCount } = await listUsers(q, page);

  return (
    <div className="space-y-5">
      <PageHeader title="مدیریت کاربران" subtitle={`${toFa(total)} کاربر`} />
      <form className="flex flex-wrap gap-2" action="/admin/users">
        <Input name="q" defaultValue={q} placeholder="جستجوی نام، ایمیل یا شماره تلفن" className="max-w-sm" />
        <Button type="submit">جستجو</Button>
      </form>
      {items.length === 0 ? (
        <EmptyState title="موردی برای نمایش وجود ندارد" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>نام و نام خانوادگی</th>
              <th className={th}>ایمیل</th>
              <th className={th}>نقش</th>
              <th className={th}>وضعیت</th>
              <th className={th}>تاریخ ثبت‌نام</th>
              <th className={th}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id}>
                <td className={td}>{u.fullName}</td>
                <td className={td} dir="ltr">
                  <span className="block text-end">{u.email}</span>
                </td>
                <td className={td}>
                  <Badge tone={u.role === "admin" ? "blue" : "slate"}>{ROLE_LABELS[u.role]}</Badge>
                </td>
                <td className={td}>
                  <Badge tone={u.isActive ? "green" : "red"}>{u.isActive ? "فعال" : "غیرفعال"}</Badge>
                </td>
                <td className={td}>{formatDate(u.createdAt)}</td>
                <td className={td}>
                  <details className="min-w-64">
                    <summary className="inline-block cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
                      ویرایش
                    </summary>
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <ActionForm action={updateUserAction} submitLabel="ذخیره">
                        <input type="hidden" name="id" value={u.id} />
                        <FormField name="fullName" label="نام و نام خانوادگی">
                          <Input name="fullName" defaultValue={u.fullName} />
                        </FormField>
                        <FormField name="phone" label="شماره تلفن همراه">
                          <Input name="phone" dir="ltr" defaultValue={u.phone ?? ""} />
                        </FormField>
                        <FormField name="role" label="نقش کاربر">
                          <Select name="role" defaultValue={u.role} disabled={u.id === admin.id}>
                            <option value="candidate">{ROLE_LABELS.candidate}</option>
                            <option value="admin">{ROLE_LABELS.admin}</option>
                          </Select>
                        </FormField>
                        {u.id === admin.id && <input type="hidden" name="role" value="admin" />}
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="isActive" defaultChecked={u.isActive} className="h-4 w-4 accent-blue-700" />
                          حساب فعال باشد
                        </label>
                      </ActionForm>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination page={page} pageCount={pageCount} hrefFor={(p) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
    </div>
  );
}
