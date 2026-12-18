"use client";

import { useState } from "react";
import { LookupForm } from "@/components/payment/lookup-form";
import { PaymentForm } from "@/components/payment/payment-form";
import { StatusCard } from "@/components/payment/status-card";
import type { LookupResult, RegistrationStatusView } from "@/modules/payment/payment.types";

type Found = Extract<LookupResult, { ok: true }>;

/**
 * Lookup → status → (payment form if the member may pay) → submitted.
 * The code and phone are kept only in this component's memory and re-sent with the payment,
 * where the server checks them again.
 */
export function PaymentFlow({ showPaymentForm }: { showPaymentForm: boolean }) {
  const [found, setFound] = useState<Found | null>(null);
  const [credentials, setCredentials] = useState<{ code: string; phone: string } | null>(null);
  const [submitted, setSubmitted] = useState<RegistrationStatusView | null>(null);
  const [wantsToPay, setWantsToPay] = useState(showPaymentForm);

  if (!found || !credentials) {
    return (
      <LookupForm
        onFound={(result, creds) => {
          setFound(result);
          setCredentials(creds);
        }}
      />
    );
  }

  const view = submitted ?? found.registration;

  return (
    <div className="grid gap-5">
      {submitted ? (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <strong>পেমেন্টের তথ্য জমা হয়েছে।</strong> Admin যাচাই করলে আপনার রেজিস্ট্রেশন Confirmed হবে। স্ট্যাটাস দেখতে
          এই Registration Code ও মোবাইল নম্বর ব্যবহার করুন।
        </div>
      ) : null}

      <StatusCard view={view} />

      {!submitted && view.canPay ? (
        wantsToPay ? (
          <PaymentForm
            credentials={credentials}
            amount={view.totalAmount}
            methods={found.methods}
            onSubmitted={(v) => {
              setSubmitted(v);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setWantsToPay(true)}
            className="justify-self-start rounded-lg bg-gold px-6 py-3 text-sm font-extrabold text-navy hover:bg-gold-light"
          >
            Pay now →
          </button>
        )
      ) : null}

      <button
        type="button"
        onClick={() => {
          setFound(null);
          setCredentials(null);
          setSubmitted(null);
          setWantsToPay(showPaymentForm);
        }}
        className="justify-self-start text-sm font-bold text-gold-dark hover:underline"
      >
        ← অন্য রেজিস্ট্রেশন খুঁজুন
      </button>
    </div>
  );
}
