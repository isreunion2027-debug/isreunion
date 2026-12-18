"use client";

import { useState, useTransition } from "react";
import { cn, formatTaka } from "@/lib/utils";
import type { PaymentSubmitResult, PublicPaymentMethod, RegistrationStatusView } from "@/modules/payment/payment.types";
import { submitPaymentAction } from "@/server/actions/payment.actions";

const ICON: Record<PublicPaymentMethod["provider"], string> = { BKASH: "📱", NAGAD: "💳", ROCKET: "🚀", BANK: "🏦" };

const inputClass =
  "w-full rounded-lg border border-[#dfe3e9] bg-white px-3 py-3 text-ink outline-none transition focus:border-[#c6a45e] focus:ring-3 focus:ring-gold/15 aria-invalid:border-red-400";

type FieldErrors = NonNullable<Extract<PaymentSubmitResult, { ok: false }>["fieldErrors"]>;

type Props = {
  credentials: { code: string; phone: string };
  amount: number;
  methods: PublicPaymentMethod[];
  onSubmitted: (view: RegistrationStatusView) => void;
};

export function PaymentForm({ credentials, amount, methods, onSubmitted }: Props) {
  const [provider, setProvider] = useState<PublicPaymentMethod["provider"] | null>(methods[0]?.provider ?? null);
  const [transactionId, setTransactionId] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (methods.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center">
        <h3 className="text-lg font-bold text-navy">পেমেন্ট এখনো চালু হয়নি</h3>
        <p className="mt-2 text-sm text-muted">
          আয়োজক কমিটি শীঘ্রই পেমেন্টের নম্বর প্রকাশ করবে। আপনার Registration Code সংরক্ষণ করুন এবং পরে আবার আসুন।
        </p>
      </div>
    );
  }

  const method = methods.find((m) => m.provider === provider) ?? methods[0];
  const isBank = method.provider === "BANK";

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(method.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const fd = new FormData();
    fd.set("code", credentials.code);
    fd.set("phone", credentials.phone);
    fd.set("provider", method.provider);
    fd.set("transactionId", transactionId);
    fd.set("senderNumber", senderNumber);
    startTransition(async () => {
      try {
        const result = await submitPaymentAction(fd);
        if (result.ok) onSubmitted(result.registration);
        else {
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
      <h3 className="text-xl font-bold text-navy">Choose Payment Method</h3>
      <p className="mb-4 mt-1 text-sm text-muted">
        নিচের নম্বরে <strong className="text-navy">{formatTaka(amount)}</strong> পাঠিয়ে Transaction ID জমা দিন।
      </p>

      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {methods.map((m) => (
          <button
            key={m.provider}
            type="button"
            role="radio"
            aria-checked={m.provider === method.provider}
            onClick={() => {
              setProvider(m.provider);
              setFieldErrors({});
            }}
            className={cn(
              "rounded-xl border bg-white p-4 text-center text-sm font-extrabold transition",
              m.provider === method.provider ? "border-[#c4a15b] bg-[#fbf7ed] ring-2 ring-gold/20" : "border-line hover:border-gold/60",
            )}
          >
            <span className="mb-1 block text-2xl" aria-hidden>
              {ICON[m.provider]}
            </span>
            {m.label}
          </button>
        ))}
      </div>
      {fieldErrors.provider ? <p className="mt-2 text-xs font-semibold text-red-600">{fieldErrors.provider}</p> : null}

      <div className="mt-5 rounded-xl bg-navy p-5 text-white">
        <div className="text-[10px] font-bold uppercase tracking-[3px] text-gold">
          Send to · {method.label}
          {method.accountType ? ` (${method.accountType})` : ""}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <span className="font-mono text-2xl font-extrabold tracking-wider">{method.accountNumber}</span>
          <button type="button" onClick={copyNumber} className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20">
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>
        {method.accountName ? <div className="mt-1 text-sm text-[#c5cfdd]">{method.accountName}</div> : null}
        {method.instructions ? (
          <p className="mt-3 whitespace-pre-line border-t border-white/10 pt-3 text-xs leading-relaxed text-[#e1e7ef]">
            {method.instructions}
          </p>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pay-trx" className="text-xs font-extrabold text-[#46536a]">
            {isBank ? "Transaction / Reference No." : "Transaction ID"} <span className="text-red-500">*</span>
          </label>
          <input
            id="pay-trx"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
            placeholder={isBank ? "Bank reference" : "যেমন: 9A7B6C5D4E"}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={fieldErrors.transactionId ? true : undefined}
            className={cn(inputClass, "font-mono tracking-wider")}
          />
          {fieldErrors.transactionId ? (
            <span className="text-xs font-semibold text-red-600">{fieldErrors.transactionId}</span>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pay-sender" className="text-xs font-extrabold text-[#46536a]">
            {isBank ? "Sender account name / number" : "Sender mobile number"} <span className="text-red-500">*</span>
          </label>
          <input
            id="pay-sender"
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            type={isBank ? "text" : "tel"}
            inputMode={isBank ? "text" : "tel"}
            placeholder={isBank ? "Account holder / A/C no." : "যে নম্বর থেকে পাঠিয়েছেন"}
            aria-invalid={fieldErrors.senderNumber ? true : undefined}
            className={inputClass}
          />
          {fieldErrors.senderNumber ? (
            <span className="text-xs font-semibold text-red-600">{fieldErrors.senderNumber}</span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 rounded-lg bg-[#f8f4e9] p-3 text-xs leading-relaxed text-[#68562e]">
        পেমেন্ট শুধু উপরের অফিসিয়াল নম্বরে পাঠান। ভুল Transaction ID দিলে পেমেন্ট বাতিল হতে পারে। Admin যাচাই করার পর
        আপনার রেজিস্ট্রেশন Confirmed হবে — স্ট্যাটাস পেজে দেখতে পারবেন।
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={cn(
          "mt-5 w-full rounded-lg bg-gold px-6 py-3 text-sm font-extrabold text-navy transition hover:bg-gold-light sm:w-auto",
          isPending && "cursor-wait opacity-70",
        )}
      >
        {isPending ? "Submitting…" : "Submit Payment Details →"}
      </button>
    </form>
  );
}
