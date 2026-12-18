"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";
import type { AdminActionResult } from "@/server/actions/admin/guard";

const FieldErrorsContext = createContext<Record<string, string>>({});

/**
 * Form for an admin Server Action: optional confirm dialog, pending state, success / error message,
 * per-field errors via <FieldError name="..." />. The action re-checks permission on the server.
 */
export function ActionForm({
  action,
  children,
  confirm,
  resetOnSuccess = false,
  className,
  label,
}: {
  action: (fd: FormData) => Promise<AdminActionResult<unknown>>;
  children: ReactNode;
  confirm?: string;
  resetOnSuccess?: boolean;
  className?: string;
  /** Accessible name of the form, e.g. "Verify payment". */
  label?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<AdminActionResult<unknown> | null>(null);

  async function run(fd: FormData) {
    if (confirm && !window.confirm(confirm)) return;
    const r = await action(fd);
    setResult(r);
    if (r.ok && resetOnSuccess) ref.current?.reset();
  }

  return (
    <FieldErrorsContext.Provider value={result && !result.ok ? (result.fieldErrors ?? {}) : {}}>
      <form ref={ref} action={run} aria-label={label} className={className}>
        {children}
        {result ? (
          <div
            role={result.ok ? "status" : "alert"}
            className={cn(
              "mt-3 rounded-lg border px-3 py-2 text-sm",
              result.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700",
            )}
          >
            {result.ok ? (result.message ?? "সম্পন্ন হয়েছে।") : result.error}
          </div>
        ) : null}
      </form>
    </FieldErrorsContext.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const msg = useContext(FieldErrorsContext)[name];
  return msg ? <p className="mt-1 text-xs font-semibold text-red-600">{msg}</p> : null;
}

export function SubmitButton({
  children,
  variant = "primary",
  className,
}: {
  children: ReactNode;
  variant?: "primary" | "danger" | "success" | "ghost";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-navy text-white hover:bg-navy-2",
    danger: "bg-red-600 text-white hover:bg-red-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    ghost: "border border-line bg-white text-navy hover:bg-cream",
  }[variant];
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn("rounded-lg px-4 py-2.5 text-sm font-extrabold transition disabled:cursor-wait disabled:opacity-60", styles, className)}
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
