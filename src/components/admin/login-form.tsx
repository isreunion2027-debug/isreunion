"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { loginAction, verifyBackupCodeAction, verifyTotpAction } from "@/server/actions/auth.actions";

type Step = "password" | "totp" | "backup";

const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-3 text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("password");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await loginAction(fd);
      if (!res.ok) return setError(res.error);
      if ("twoFactor" in res) return setStep("totp");
      router.replace(res.next);
    });
  }

  function onCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = step === "totp" ? await verifyTotpAction(fd) : await verifyBackupCodeAction(fd);
      if (!res.ok) return setError(res.error);
      router.replace("/admin");
    });
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-2xl">
      <div className="eyebrow text-gold-dark">Admin panel</div>
      <h1 className="mt-2 text-2xl font-extrabold text-navy">
        {step === "password" ? "Sign in" : step === "totp" ? "Two-factor code" : "Backup code"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {step === "password"
          ? "শুধু আয়োজক কমিটির অনুমোদিত সদস্যদের জন্য।"
          : step === "totp"
            ? "Authenticator অ্যাপে দেখানো ৬ সংখ্যার কোড দিন।"
            : "আপনার সংরক্ষিত backup code-গুলোর একটি দিন।"}
      </p>

      {error ? (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {step === "password" ? (
        <form onSubmit={onPassword} className="mt-5 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="login-email" className="text-xs font-extrabold text-[#46536a]">
              Email
            </label>
            <input id="login-email" name="email" type="email" autoComplete="username" required className={inputClass} />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="login-password" className="text-xs font-extrabold text-[#46536a]">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={inputClass}
            />
          </div>
          <SubmitButton pending={isPending} label="Sign in →" />
        </form>
      ) : (
        <form key={step} onSubmit={onCode} className="mt-5 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="login-code" className="text-xs font-extrabold text-[#46536a]">
              {step === "totp" ? "6-digit code" : "Backup code"}
            </label>
            <input
              id="login-code"
              name="code"
              autoFocus
              required
              autoComplete="one-time-code"
              inputMode={step === "totp" ? "numeric" : "text"}
              pattern={step === "totp" ? "\\d{6}" : undefined}
              maxLength={step === "totp" ? 6 : 64}
              className={cn(inputClass, "text-center font-mono text-xl tracking-[0.4em]")}
            />
          </div>
          <SubmitButton pending={isPending} label="Verify →" />
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep(step === "totp" ? "backup" : "totp");
            }}
            className="text-sm font-bold text-gold-dark hover:underline"
          >
            {step === "totp" ? "Authenticator নেই? Backup code ব্যবহার করুন" : "← Authenticator code ব্যবহার করুন"}
          </button>
        </form>
      )}
    </div>
  );
}

function SubmitButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "rounded-lg bg-navy px-5 py-3 text-sm font-extrabold text-white transition hover:bg-navy-2",
        pending && "cursor-wait opacity-70",
      )}
    >
      {pending ? "Please wait…" : label}
    </button>
  );
}
