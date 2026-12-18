import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionHead } from "@/components/ui/section-head";
import { FEATURES } from "@/lib/content";

export const metadata: Metadata = {
  title: "About",
  description: "Reunion 2026 — পুরোনো বন্ধুদের সঙ্গে আবার একসাথে হওয়ার আয়োজন।",
};

const VALUES = [
  { title: "Who can join", body: "বিশ্ববিদ্যালয়ের সকল প্রাক্তন শিক্ষার্থী, নিজের পরিবার বা অতিথিসহ।" },
  { title: "Organised by", body: "প্রাক্তন শিক্ষার্থীদের নিয়ে গঠিত Reunion Committee — সম্পূর্ণ স্বেচ্ছাসেবী উদ্যোগ।" },
  { title: "Your data", body: "আপনার তথ্য শুধু রেজিস্ট্রেশন ও Photo Card-এর জন্য ব্যবহার হবে, কারও সঙ্গে শেয়ার করা হবে না।" },
];

export default function AboutPage() {
  return (
    <>
      <section className="section">
        <div className="container-page">
          <SectionHead as="h1" eyebrow="About the reunion" title="একসাথে ফিরি স্মৃতির আঙিনায়">
            ব্যস্ত জীবনের ফাঁকে একদিন হোক শুধু আমাদের। ক্লাসরুম, করিডোর, ক্যান্টিন আর সেই পুরোনো আড্ডা — সবকিছু আরেকবার
            ফিরে দেখার জন্যই এই আয়োজন।
          </SectionHead>
          <div className="grid gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-line p-7">
                <div className="grid size-12 place-items-center rounded-xl bg-gold-soft text-xl text-[#987333]" aria-hidden>
                  {f.icon}
                </div>
                <h2 className="mb-2 mt-4 text-lg font-bold text-navy">{f.title}</h2>
                <p className="text-sm leading-relaxed text-muted">{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-cream">
        <div className="container-page grid gap-5 md:grid-cols-3">
          {VALUES.map((v) => (
            <article key={v.title} className="rounded-2xl bg-white p-7 shadow-[0_12px_40px_rgba(20,35,60,.045)]">
              <h2 className="text-lg font-bold text-navy">{v.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{v.body}</p>
            </article>
          ))}
        </div>
        <div className="mt-10 text-center">
          <ButtonLink href="/register">Join the Reunion →</ButtonLink>
        </div>
      </section>
    </>
  );
}
