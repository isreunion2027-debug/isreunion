import { cn, formatTaka } from "@/lib/utils";
import type { RegistrationStatusView } from "@/modules/payment/payment.types";

const REG_STATUS: Record<RegistrationStatusView["status"], { label: string; className: string }> = {
  PENDING: { label: "Pending", className: "bg-amber-100 text-amber-800" },
  CONFIRMED: { label: "Confirmed", className: "bg-emerald-100 text-emerald-800" },
  REJECTED: { label: "Rejected", className: "bg-red-100 text-red-700" },
  CANCELLED: { label: "Cancelled", className: "bg-slate-200 text-slate-700" },
};

const PAY_STATUS: Record<string, string> = {
  PENDING: "যাচাই চলছে",
  PROCESSING: "প্রক্রিয়াধীন",
  PAID: "যাচাই সম্পন্ন",
  FAILED: "বাতিল হয়েছে",
  CANCELLED: "বাতিল",
  REFUNDED: "ফেরত দেওয়া হয়েছে",
};

const PROVIDER_LABEL: Record<string, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  BANK: "Bank",
  SSLCOMMERZ: "Online",
};

function message(view: RegistrationStatusView): string {
  if (view.status === "CONFIRMED") return "আপনার রেজিস্ট্রেশন Confirmed! অনুষ্ঠানে দেখা হবে।";
  if (view.status === "REJECTED") return "আপনার রেজিস্ট্রেশন গ্রহণ করা হয়নি। প্রশ্ন থাকলে আয়োজকদের সঙ্গে যোগাযোগ করুন।";
  if (view.status === "CANCELLED") return "এই রেজিস্ট্রেশনটি বাতিল করা হয়েছে।";
  const p = view.latestPayment;
  if (!p) return "পেমেন্ট এখনো জমা হয়নি। নিচের যেকোনো পদ্ধতিতে পেমেন্ট করে Transaction ID জমা দিন।";
  if (p.status === "PENDING" || p.status === "PROCESSING")
    return "আপনার পেমেন্টের তথ্য জমা হয়েছে। Admin যাচাই করার পর রেজিস্ট্রেশন Confirmed হবে।";
  if (p.status === "FAILED") return "আগের পেমেন্টটি যাচাইয়ে বাতিল হয়েছে। সঠিক তথ্য দিয়ে আবার জমা দিন।";
  return "পেমেন্টের অবস্থা দেখুন।";
}

export function StatusCard({ view }: { view: RegistrationStatusView }) {
  const badge = REG_STATUS[view.status];
  const p = view.latestPayment;
  return (
    <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_40px_rgba(20,35,60,.045)]" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[3px] text-gold-dark">Registration</div>
          <div className="font-mono text-xl font-extrabold tracking-widest text-navy">{view.registrationCode}</div>
          <div className="mt-1 text-sm text-muted">
            {view.name} · Batch {view.batch}
          </div>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-extrabold", badge.className)}>{badge.label}</span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-cream p-3">
          <dt className="text-xs text-muted">People</dt>
          <dd className="font-bold text-navy">নিজেসহ {view.guestCount} জন</dd>
        </div>
        <div className="rounded-lg bg-cream p-3">
          <dt className="text-xs text-muted">Amount</dt>
          <dd className="font-bold text-navy">{formatTaka(view.totalAmount)}</dd>
        </div>
      </dl>

      {p ? (
        <div className="mt-3 rounded-lg border border-line p-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted">Last payment</span>
            <span className="font-bold text-navy">{PAY_STATUS[p.status] ?? p.status}</span>
          </div>
          <div className="mt-1 text-xs text-muted">
            {PROVIDER_LABEL[p.provider] ?? p.provider} · TrxID {p.transactionId}
          </div>
          {p.status === "FAILED" && p.rejectionReason ? (
            <div className="mt-2 rounded-md bg-red-50 p-2 text-xs text-red-700">কারণ: {p.rejectionReason}</div>
          ) : null}
        </div>
      ) : null}

      {view.statusNote && view.status !== "PENDING" ? (
        <p className="mt-3 rounded-md bg-cream p-2 text-xs text-ink">Note: {view.statusNote}</p>
      ) : null}

      <p className="mt-4 rounded-lg bg-[#f8f4e9] p-3 text-xs leading-relaxed text-[#68562e]">{message(view)}</p>
    </div>
  );
}
