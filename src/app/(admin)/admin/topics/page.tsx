import type { Metadata } from "next";
import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { fields, subjects, topics } from "@/db/schema";
import { StructureManager } from "@/components/structure-manager";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "مدیریت مباحث" };

export default async function AdminTopicsPage() {
  await requireAdmin();
  const [f, s, t] = await Promise.all([
    db.select().from(fields).where(isNull(fields.deletedAt)),
    db.select().from(subjects).where(isNull(subjects.deletedAt)).orderBy(asc(subjects.fieldId), asc(subjects.name)),
    db.select().from(topics).where(isNull(topics.deletedAt)).orderBy(asc(topics.subjectId), asc(topics.name)),
  ]);
  const fieldName = new Map(f.map((x) => [x.id, x.name]));
  const label = new Map(s.map((x) => [x.id, `${fieldName.get(x.fieldId) ?? ""} ‹ ${x.name}`]));
  return (
    <div>
      <PageHeader title="مدیریت مباحث" subtitle="مباحث هر درس" />
      <StructureManager
        kind="topic"
        singular="مبحث"
        parentField="subjectId"
        parentLabel="درس"
        parentOptions={s.map((x) => ({ id: x.id, name: label.get(x.id)! }))}
        rows={t.map((x) => ({ id: x.id, name: x.name, parentId: x.subjectId, parentLabel: label.get(x.subjectId) }))}
      />
    </div>
  );
}
