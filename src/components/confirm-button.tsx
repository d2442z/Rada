"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";

/** Runs a (bound) server action after a Persian confirmation dialog. */
export function ConfirmButton({
  action,
  label,
  confirmText = "آیا از انجام این عملیات مطمئن هستید؟",
  variant = "danger",
  className,
}: {
  action: () => Promise<ActionState>;
  label: string;
  confirmText?: string | null;
  variant?: "danger" | "secondary" | "success" | "ghost";
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      className={className ?? "px-3 py-1.5"}
      disabled={pending}
      onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        start(async () => {
          const res = await action();
          if (!res.ok) window.alert(res.error ?? "خطایی رخ داد");
          router.refresh();
        });
      }}
    >
      {pending ? "…" : label}
    </Button>
  );
}
