import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentFlow } from "@/components/payment/payment-flow";
import { SectionHead } from "@/components/ui/section-head";

export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

export default function PaymentPage() {
  return (
    <section className="section bg-cream">
      <div className="container-page max-w-[760px]">
        <SectionHead as="h1" eyebrow="Complete your registration" title="Payment">
          Registration Code ও মোবাইল নম্বর দিয়ে আপনার রেজিস্ট্রেশন খুঁজুন, তারপর পেমেন্ট করে Transaction ID জমা দিন।
        </SectionHead>
        {/* useSearchParams (prefill ?code=) needs a Suspense boundary; the fallback ships in the static shell */}
        <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white" />}>
          <PaymentFlow showPaymentForm />
        </Suspense>
      </div>
    </section>
  );
}
