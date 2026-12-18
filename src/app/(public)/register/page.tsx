import type { Metadata } from "next";
import { FeeCard } from "@/components/cards/fee-card";
import { RegistrationForm } from "@/components/forms/registration-form";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionHead } from "@/components/ui/section-head";
import { getPublicEventSettings } from "@/server/dal/event.dal";

export const metadata: Metadata = {
  title: "Register",
  description: "Reunion 2026-এর জন্য রেজিস্ট্রেশন করুন।",
};

export default async function RegisterPage() {
  const event = await getPublicEventSettings();
  // The page is cached, so "now" is not known here. The deadline is enforced by the server
  // when the form is submitted; the admin's open/close switch is applied here immediately.
  const open = event.registrationOpen;

  return (
    <section className="section bg-cream">
      <div className="container-page">
        <SectionHead as="h1" eyebrow="Be part of the day" title="Join the Reunion">
          নিচের ফর্মটি পূরণ করে আপনার অংশগ্রহণ নিশ্চিত করুন।
        </SectionHead>
        <div className="grid items-start gap-7 lg:grid-cols-[1fr_.78fr]">
          {open ? (
            <RegistrationForm feePerPerson={event.feePerPerson} maxGuests={event.maxGuests} />
          ) : (
            <div className="rounded-2xl border border-line bg-white p-8 text-center">
              <h2 className="text-xl font-bold text-navy">রেজিস্ট্রেশন বন্ধ আছে</h2>
              <p className="mt-2 text-sm text-muted">এই মুহূর্তে নতুন রেজিস্ট্রেশন নেওয়া হচ্ছে না।</p>
              <ButtonLink href="/event" variant="light" className="mt-5">
                Event information
              </ButtonLink>
            </div>
          )}
          <div className="lg:sticky lg:top-24">
            <FeeCard feePerPerson={event.feePerPerson} maxGuests={event.maxGuests} />
          </div>
        </div>
      </div>
    </section>
  );
}
