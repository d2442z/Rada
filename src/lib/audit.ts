import "server-only";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

/** Records sensitive administrative actions. Failures never block the action. */
export async function audit(
  userId: number | null,
  action: string,
  entity?: string,
  entityId?: string | number,
  meta?: Record<string, unknown>,
) {
  try {
    await db.insert(auditLogs).values({
      userId,
      action,
      entity,
      entityId: entityId === undefined ? undefined : String(entityId),
      meta,
    });
  } catch (e) {
    console.error("audit log failed", e);
  }
}
