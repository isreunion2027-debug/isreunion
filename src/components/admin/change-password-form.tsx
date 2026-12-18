"use client";

import { useRef, useState, useTransition } from "react";
import { PASSWORD_MIN_LENGTH } from "@/modules/authentication/permissions";
import { changePasswordAction } from "@/server/actions/auth.actions";
import { inputClass, labelClass } from "./ui";

export function ChangePasswordForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await changePasswordAction(fd);
      setMsg(r.ok ? { ok: true, text: "পাসওয়ার্ড বদলানো হয়েছে। অন্য সব ডিভাইস থেকে sign out করা হয়েছে।" } : { ok: false, text: r.error });
      if (r.ok) ref.current?.reset();
    });
  }

  return (
    <form ref={ref} onSubmit={onSubmit} aria-label="Change password" className="grid gap-3">
      <div>
        <label htmlFor="cur-pw" className={labelClass}>
          বর্তমান পাসওয়ার্ড
        </label>
        <input id="cur-pw" name="currentPassword" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="new-pw" className={labelClass}>
          নতুন পাসওয়ার্ড (কমপক্ষে {PASSWORD_MIN_LENGTH} অক্ষর)
        </label>
        <input id="new-pw" name="newPassword" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm-pw" className={labelClass}>
          নতুন পাসওয়ার্ড আবার
        </label>
        <input id="confirm-pw" name="confirmPassword" type="password" autoComplete="new-password" required className={inputClass} />
      </div>
      <button type="submit" disabled={isPending} className="rounded-lg bg-navy px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
        {isPending ? "Please wait…" : "Change password"}
      </button>
      {msg ? (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}
        >
          {msg.text}
        </div>
      ) : null}
    </form>
  );
}
