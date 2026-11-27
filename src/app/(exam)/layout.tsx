import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";

/** Focus-mode layout for taking an exam (no sidebar). */
export default async function ExamLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return <div className="min-h-screen bg-navy-50">{children}</div>;
}
