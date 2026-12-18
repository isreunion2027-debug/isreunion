import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentFlow } from "@/components/payment/payment-flow";
import { SectionHead } from "@/components/ui/section-head";

export const metadata: Metadata = {
  title: "Registration status",
  robots: { index: false, follow: false },
};

export default function StatusPage() {
  return (
    <section className="section bg-cream">
      <div className="container-page max-w-[760px]">
        <SectionHead as="h1" eyebrow="Track your registration" title="Registration Status">
          Registration Code ও মোবাইল নম্বর দিয়ে আপনার রেজিস্ট্রেশন ও পেমেন্টের অবস্থা দেখুন।
        </SectionHead>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white" />}>
          <PaymentFlow showPaymentForm={false} />
        </Suspense>
      </div>
    </section>
  );
}
