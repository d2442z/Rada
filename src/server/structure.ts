import "server-only";
import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { examGroups, fields, subjects, topics } from "@/db/schema";

export type Structure = {
  fields: { id: number; name: string }[];
  groups: { id: number; fieldId: number; name: string }[];
  subjects: { id: number; fieldId: number; name: string }[];
  topics: { id: number; subjectId: number; name: string }[];
};

/** Active academic structure (small, safe to ship to the client for cascading selects). */
export async function getStructure(): Promise<Structure> {
  const [f, g, s, t] = await Promise.all([
    db.select({ id: fields.id, name: fields.name }).from(fields).where(isNull(fields.deletedAt)).orderBy(asc(fields.name)),
    db
      .select({ id: examGroups.id, fieldId: examGroups.fieldId, name: examGroups.name })
      .from(examGroups)
      .where(isNull(examGroups.deletedAt))
      .orderBy(asc(examGroups.name)),
    db
      .select({ id: subjects.id, fieldId: subjects.fieldId, name: subjects.name })
      .from(subjects)
      .where(isNull(subjects.deletedAt))
      .orderBy(asc(subjects.name)),
    db
      .select({ id: topics.id, subjectId: topics.subjectId, name: topics.name })
      .from(topics)
      .where(isNull(topics.deletedAt))
      .orderBy(asc(topics.name)),
  ]);
  return { fields: f, groups: g, subjects: s, topics: t };
}
