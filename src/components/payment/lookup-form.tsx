"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import type { LookupResult } from "@/modules/payment/payment.types";
import { lookupRegistrationAction } from "@/server/actions/payment.actions";

/** sessionStorage key the registration success screen fills, so the member doesn't retype. Tab-scoped. */
export const PAY_CONTEXT_KEY = "reunion.pay";

type Found = Extract<LookupResult, { ok: true }>;

const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-3 text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15 aria-invalid:border-red-400";

export function LookupForm({ onFound }: { onFound: (result: Found, credentials: { code: string; phone: string }) => void }) {
  const searchParams = useSearchParams();
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"code" | "phone", string>>>({});
  const [isPending, startTransition] = useTransition();

  // Prefill: ?code=… from links, code+phone from the registration success screen (same tab only)
  useEffect(() => {
    let saved: { code?: string; phone?: string } = {};
    try {
      saved = JSON.parse(sessionStorage.getItem(PAY_CONTEXT_KEY) ?? "{}");
    } catch {
      /* ignore */
    }
    const fromUrl = searchParams.get("code") ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time prefill from browser-only storage
    setCode(fromUrl || saved.code || "");
    if (!fromUrl || fromUrl.toUpperCase() === saved.code) setPhone(saved.phone ?? "");
  }, [searchParams]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const fd = new FormData();
    fd.set("code", code);
    fd.set("phone", phone);
    startTransition(async () => {
      try {
        const result = await lookupRegistrationAction(fd);
        if (result.ok) {
          onFound(result, { code: result.registration.registrationCode, phone });
        } else {
          setError(result.error);
          setFieldErrors(result.fieldErrors ?? {});
        }
      } catch {
        setError("সার্ভারের সঙ্গে যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_40px_rgba(20,35,60,.045)] sm:p-8">
      <h2 className="text-xl font-bold text-navy">আপনার রেজিস্ট্রেশন খুঁজুন</h2>
      <p className="mb-5 mt-1 text-sm text-muted">রেজিস্ট্রেশনের সময় পাওয়া Code এবং মোবাইল নম্বর দিন।</p>
      {error ? (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lookup-code" className="text-xs font-extrabold text-[#46536a]">
            Registration Code <span className="text-red-500">*</span>
          </label>
          <input
            id="lookup-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="RU26-XXXXXX"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={fieldErrors.code ? true : undefined}
            className={cn(inputClass, "font-mono tracking-wider")}
          />
          {fieldErrors.code ? <span className="text-xs font-semibold text-red-600">{fieldErrors.code}</span> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lookup-phone" className="text-xs font-extrabold text-[#46536a]">
            Mobile Number <span className="text-red-500">*</span>
          </label>
          <input
            id="lookup-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            aria-invalid={fieldErrors.phone ? true : undefined}
            className={inputClass}
          />
          {fieldErrors.phone ? <span className="text-xs font-semibold text-red-600">{fieldErrors.phone}</span> : null}
        </div>
      </div>
      <button
        type="submit"
        disabled={isPending}
        className={cn(
          "mt-5 rounded-lg bg-gold px-6 py-3 text-sm font-extrabold text-navy transition hover:bg-gold-light",
          isPending && "cursor-wait opacity-70",
        )}
      >
        {isPending ? "Searching…" : "Find registration →"}
      </button>
    </form>
  );
}
