import type { Metadata } from "next";
import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { fields, subjects } from "@/db/schema";
import { StructureManager } from "@/components/structure-manager";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "مدیریت دروس" };

export default async function AdminSubjectsPage() {
  await requireAdmin();
  const [f, s] = await Promise.all([
    db.select().from(fields).where(isNull(fields.deletedAt)).orderBy(asc(fields.name)),
    db.select().from(subjects).where(isNull(subjects.deletedAt)).orderBy(asc(subjects.fieldId), asc(subjects.name)),
  ]);
  const fieldName = new Map(f.map((x) => [x.id, x.name]));
  return (
    <div>
      <PageHeader title="مدیریت دروس" subtitle="دروس هر رشته تحصیلی" />
      <StructureManager
        kind="subject"
        singular="درس"
        parentField="fieldId"
        parentLabel="رشته تحصیلی"
        parentOptions={f.map((x) => ({ id: x.id, name: x.name }))}
        rows={s.map((x) => ({ id: x.id, name: x.name, parentId: x.fieldId, parentLabel: fieldName.get(x.fieldId) }))}
      />
    </div>
  );
}
