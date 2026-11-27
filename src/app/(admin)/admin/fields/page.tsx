import type { Metadata } from "next";
import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { examGroups, fields } from "@/db/schema";
import { StructureManager } from "@/components/structure-manager";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "مدیریت رشته‌ها" };

export default async function AdminFieldsPage() {
  await requireAdmin();
  const [f, g] = await Promise.all([
    db.select().from(fields).where(isNull(fields.deletedAt)).orderBy(asc(fields.name)),
    db.select().from(examGroups).where(isNull(examGroups.deletedAt)).orderBy(asc(examGroups.name)),
  ]);
  const fieldName = new Map(f.map((x) => [x.id, x.name]));
  return (
    <div className="space-y-10">
      <section>
        <PageHeader title="مدیریت رشته‌ها" subtitle="رشته‌های تحصیلی و گروه‌های آزمایشی" />
        <StructureManager
          kind="field"
          singular="رشته تحصیلی"
          withDescription
          rows={f.map((x) => ({ id: x.id, name: x.name, description: x.description }))}
        />
      </section>
      <section>
        <h2 className="mb-4 text-xl font-bold text-navy-900">گروه‌های آزمایشی</h2>
        <StructureManager
          kind="group"
          singular="گروه آزمایشی"
          parentField="fieldId"
          parentLabel="رشته تحصیلی"
          parentOptions={f.map((x) => ({ id: x.id, name: x.name }))}
          rows={g.map((x) => ({ id: x.id, name: x.name, parentId: x.fieldId, parentLabel: fieldName.get(x.fieldId) }))}
        />
      </section>
    </div>
  );
}
