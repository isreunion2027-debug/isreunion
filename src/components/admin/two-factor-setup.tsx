"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { confirmTwoFactorSetupAction, startTwoFactorSetupAction } from "@/server/actions/auth.actions";

type Setup = { qrDataUrl: string; manualKey: string; backupCodes: string[] };

const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-3 text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15";
const buttonClass =
  "rounded-lg bg-navy px-5 py-3 text-sm font-extrabold text-white transition hover:bg-navy-2 disabled:cursor-wait disabled:opacity-70";

export function TwoFactorSetup() {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onStart(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await startTwoFactorSetupAction(fd);
      if (!res.ok) return setError(res.error);
      setSetup({ qrDataUrl: res.qrDataUrl, manualKey: res.manualKey, backupCodes: res.backupCodes });
    });
  }

  function onConfirm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await confirmTwoFactorSetupAction(fd);
      if (!res.ok) return setError(res.error);
      router.replace("/admin");
      router.refresh();
    });
  }

  return (
    <div className="mt-6 rounded-2xl border border-line bg-white p-6">
      {error ? (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {!setup ? (
        <form onSubmit={onStart} className="grid gap-4">
          <div className="text-sm font-bold text-navy">ধাপ ১: পাসওয়ার্ড দিয়ে নিশ্চিত করুন</div>
          <div className="grid gap-1.5">
            <label htmlFor="setup-password" className="text-xs font-extrabold text-[#46536a]">
              Current password
            </label>
            <input id="setup-password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
          </div>
          <button type="submit" disabled={isPending} className={buttonClass}>
            {isPending ? "Please wait…" : "Continue →"}
          </button>
        </form>
      ) : (
        <div className="grid gap-6">
          <div>
            <div className="text-sm font-bold text-navy">ধাপ ২: অ্যাপে QR code scan করুন</div>
            {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
            <img src={setup.qrDataUrl} alt="Two-factor QR code" width={220} height={220} className="mt-3 rounded-lg border border-line" />
            <p className="mt-3 text-xs text-muted">Scan করা না গেলে এই key টাইপ করুন:</p>
            <code data-testid="totp-secret" className="mt-1 block break-all rounded-lg bg-cream px-3 py-2 font-mono text-sm text-navy">
              {setup.manualKey}
            </code>
          </div>

          <div>
            <div className="text-sm font-bold text-navy">ধাপ ৩: Backup code সংরক্ষণ করুন</div>
            <p className="mt-1 text-xs text-muted">
              ফোন হারালে এগুলো দিয়ে লগইন করা যাবে। প্রতিটি একবারই ব্যবহারযোগ্য। Password manager-এ রাখুন — এই পেজ ছাড়লে আর দেখা যাবে না।
            </p>
            <ul data-testid="backup-codes" className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
              {setup.backupCodes.map((c) => (
                <li key={c} className="rounded bg-cream px-2 py-1 text-center text-navy">
                  {c}
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={onConfirm} className="grid gap-4">
            <div className="text-sm font-bold text-navy">ধাপ ৪: অ্যাপে দেখানো কোড দিয়ে চালু করুন</div>
            <input
              name="code"
              aria-label="6-digit code"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              autoComplete="one-time-code"
              required
              className={cn(inputClass, "text-center font-mono text-xl tracking-[0.4em]")}
            />
            <button type="submit" disabled={isPending} className={buttonClass}>
              {isPending ? "Please wait…" : "Enable two-factor"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
