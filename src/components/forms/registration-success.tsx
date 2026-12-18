"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button-link";
import { PAY_CONTEXT_KEY } from "@/components/payment/lookup-form";
import { formatTaka } from "@/lib/utils";
import type { RegisterResult } from "@/modules/registration/registration.types";

type Props = { result: Extract<RegisterResult, { ok: true }>; phone: string };

export function RegistrationSuccess({ result, phone }: Props) {
  const [copied, setCopied] = useState(false);

  // Let the payment page in this same tab prefill code + phone (sessionStorage is cleared when the tab closes).
  // The phone is never put in the URL.
  useEffect(() => {
    try {
      sessionStorage.setItem(PAY_CONTEXT_KEY, JSON.stringify({ code: result.registrationCode, phone }));
    } catch {
      /* storage disabled — the member can type the details */
    }
  }, [result.registrationCode, phone]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(result.registrationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the code is still visible on screen */
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-[0_12px_40px_rgba(20,35,60,.045)] sm:p-10" role="status">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-gold-soft text-2xl text-gold-dark" aria-hidden>
        ✓
      </div>
      <h2 className="mt-4 text-2xl font-extrabold text-navy">রেজিস্ট্রেশন জমা হয়েছে!</h2>
      <p className="mt-2 text-sm text-muted">ধন্যবাদ, {result.name}। নিচের Registration Code-টি সংরক্ষণ করুন।</p>

      <div className="mx-auto mt-6 max-w-sm rounded-xl bg-navy p-5 text-white">
        <div className="text-[10px] font-bold uppercase tracking-[3px] text-gold">Registration Code</div>
        <div className="mt-1 font-mono text-3xl font-extrabold tracking-widest">{result.registrationCode}</div>
        <button
          type="button"
          onClick={copyCode}
          className="mt-3 rounded-md bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
        >
          {copied ? "Copied ✓" : "Copy code"}
        </button>
      </div>

      <dl className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3 text-left text-sm">
        <div className="rounded-lg bg-cream p-3">
          <dt className="text-xs text-muted">People</dt>
          <dd className="font-bold text-navy">নিজেসহ {result.guestCount} জন</dd>
        </div>
        <div className="rounded-lg bg-cream p-3">
          <dt className="text-xs text-muted">Amount to pay</dt>
          <dd className="font-bold text-navy">{formatTaka(result.totalAmount)}</dd>
        </div>
      </dl>

      <div className="mx-auto mt-6 max-w-md rounded-lg bg-[#f8f4e9] p-4 text-left text-xs leading-relaxed text-[#68562e]">
        <strong>পরবর্তী ধাপ — পেমেন্ট:</strong> আপনার রেজিস্ট্রেশন এখন <strong>Pending</strong>। পেমেন্ট করে Transaction
        ID জমা দিলে এবং Admin যাচাই করলে রেজিস্ট্রেশন Confirmed হবে। পরে পেমেন্ট করতে চাইলে এই Registration Code ও
        মোবাইল নম্বর লাগবে।
      </div>

      <Link href={`/payment?code=${encodeURIComponent(result.registrationCode)}`} className={buttonClasses("gold", "mt-6")}>
        Pay now →
      </Link>
    </div>
  );
}
