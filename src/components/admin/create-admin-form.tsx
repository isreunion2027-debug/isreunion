"use client";

import { useRef, useState, useTransition } from "react";
import { ROLE_LABELS, ROLES } from "@/modules/authentication/permissions";
import { createAdminAction } from "@/server/actions/admin/users.actions";
import { inputClass, labelClass } from "./ui";

/** Creates an admin and shows the temporary password ONCE. It is never stored in plain text or shown again. */
export function CreateAdminForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCreated(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await createAdminAction(fd);
      if (!r.ok) return setError(r.error === "ফর্মটি ঠিক করুন।" && r.fieldErrors ? Object.values(r.fieldErrors)[0] : r.error);
      setCreated({ email: String(fd.get("email")), password: r.data!.temporaryPassword });
      ref.current?.reset();
    });
  }

  return (
    <div>
      <form ref={ref} onSubmit={onSubmit} aria-label="Create admin" className="grid gap-4 md:grid-cols-[1fr_1fr_200px_auto] md:items-end">
        <div>
          <label htmlFor="new-name" className={labelClass}>
            নাম
          </label>
          <input id="new-name" name="name" required minLength={2} maxLength={80} className={inputClass} />
        </div>
        <div>
          <label htmlFor="new-email" className={labelClass}>
            ইমেইল
          </label>
          <input id="new-email" name="email" type="email" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="new-role" className={labelClass}>
            Role
          </label>
          <select id="new-role" name="role" defaultValue="ADMIN" className={inputClass}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-navy px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
        >
          {isPending ? "Please wait…" : "Create admin"}
        </button>
      </form>

      {error ? (
        <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {created ? (
        <div role="status" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{created.email}</strong>-এর অস্থায়ী পাসওয়ার্ড (শুধু এখন একবার দেখা যাবে):
          <code data-testid="temp-password" className="mt-2 block select-all rounded bg-white px-3 py-2 font-mono text-base text-navy">
            {created.password}
          </code>
          <p className="mt-2 text-xs">
            নিরাপদ মাধ্যমে (সরাসরি বা password manager share) পাঠান — ইমেইল/গ্রুপ চ্যাটে নয়। প্রথম লগইনে তাঁকে 2FA চালু করতে হবে এবং Security পেজ থেকে
            পাসওয়ার্ড বদলাতে বলুন।
          </p>
        </div>
      ) : null}
    </div>
  );
}
