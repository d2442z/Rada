"use client";

import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { Alert, Button, Field } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";

const Ctx = createContext<ActionState>({});

/**
 * Client wrapper around a server action. Keeps typed values on validation errors
 * (no automatic form reset) and shows Persian success / error feedback.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "در حال ارسال…",
  variant = "primary",
  className,
  resetOnSuccess,
  footer,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "success";
  className?: string;
  resetOnSuccess?: boolean;
  footer?: ReactNode;
}) {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      noValidate
      className={className ?? "space-y-4"}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          try {
            const res = await action({}, fd);
            setState(res ?? {});
            if (res?.ok && resetOnSuccess) ref.current?.reset();
          } catch {
            setState({ ok: false, error: "خطایی رخ داد. لطفاً دوباره تلاش کنید." });
          }
        });
      }}
    >
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert tone="success">{state.message}</Alert>}
      {state.ok && state.data?.link && (
        <Alert tone="info">
          پیوند بازیابی (حالت آزمایشی):{" "}
          <a className="font-medium underline" href={state.data.link}>
            تغییر رمز عبور
          </a>
        </Alert>
      )}
      {state.data?.errors && (
        <pre dir="rtl" className="max-h-60 overflow-auto rounded-lg bg-red-50 p-3 text-xs leading-6 whitespace-pre-wrap text-red-800">
          {state.data.errors}
        </pre>
      )}
      <Ctx.Provider value={state}>{children}</Ctx.Provider>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        {footer}
      </div>
    </form>
  );
}

/** Field wrapper that automatically shows the server-side validation message for `name`. */
export function FormField({
  name,
  label,
  hint,
  children,
  className,
}: {
  name: string;
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const state = useContext(Ctx);
  return (
    <Field label={label} hint={hint} error={state.fieldErrors?.[name]} className={className}>
      {children}
    </Field>
  );
}
