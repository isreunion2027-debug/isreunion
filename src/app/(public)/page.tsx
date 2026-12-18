import Image from "next/image";
import { FeeCard } from "@/components/cards/fee-card";
import { ButtonLink } from "@/components/ui/button-link";
import { Countdown } from "@/components/ui/countdown";
import { SectionHead } from "@/components/ui/section-head";
import { FEATURES, HERO, STATS, STEPS } from "@/lib/content";
import { formatEventDate } from "@/lib/utils";
import { getPublicEventSettings } from "@/server/dal/event.dal";
import heroImage from "../../../public/images/hero.jpg";

export default async function HomePage() {
  const event = await getPublicEventSettings();

  return (
    <>
      {/* Hero */}
      <section className="relative isolate flex min-h-[590px] items-center overflow-hidden text-white">
        <Image
          src={heroImage}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0a162a]/95 to-[#0a162a]/60" />
        <div
          aria-hidden
          className="pointer-events-none absolute right-[7%] top-[10%] -z-10 hidden size-[420px] rounded-full border border-gold/25 shadow-[0_0_0_35px_rgba(216,181,109,.035),0_0_0_75px_rgba(216,181,109,.025)] lg:block"
        />
        <div className="container-page">
          <div className="max-w-[660px] py-16 sm:py-20">
            <div className="eyebrow">{HERO.eyebrow}</div>
            <h1 className="mb-4 mt-5 text-[clamp(42px,6vw,72px)] font-extrabold leading-[1.08] tracking-tight">
              {HERO.titleTop}
              <br />
              <span className="text-gold">{HERO.titleAccent}</span>
            </h1>
            <p className="max-w-[540px] font-bangla leading-8 text-[#d7dfeb]">{HERO.body}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              {event.registrationOpen ? (
                <ButtonLink href="/register">Register Now →</ButtonLink>
              ) : (
                <span className="rounded-lg bg-white/10 px-5 py-3 text-sm font-extrabold">Registration closed</span>
              )}
              <ButtonLink href="/event" variant="outline">
                Explore Event
              </ButtonLink>
            </div>

            <dl className="mt-11 flex flex-wrap gap-7 text-sm text-[#e5eaf1]">
              <div>
                <dt className="mb-1 text-[11px] font-bold tracking-wider text-gold">DATE</dt>
                <dd>{formatEventDate(event.eventDateIso)}</dd>
              </div>
              <div>
                <dt className="mb-1 text-[11px] font-bold tracking-wider text-gold">VENUE</dt>
                <dd>{event.venue}</dd>
              </div>
              <div>
                <dt className="mb-1 text-[11px] font-bold tracking-wider text-gold">EDITION</dt>
                <dd>{event.eventName}</dd>
              </div>
            </dl>

            <div className="mt-8">
              <Countdown targetIso={event.eventDateIso} />
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="bg-cream py-7">
        <dl className="container-page grid grid-cols-3 gap-3 text-center">
          {STATS.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-2xl font-extrabold text-navy sm:text-[28px]">{s.value}</dd>
              <dd aria-hidden className="text-xs font-bold uppercase tracking-wide text-muted">
                {s.label}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Features */}
      <section className="section">
        <div className="container-page">
          <SectionHead eyebrow="The celebration" title="একসাথে ফিরি স্মৃতির আঙিনায়">
            ব্যস্ত জীবনের ফাঁকে একদিন হোক শুধু আমাদের। দেখা হবে, গল্প হবে, ছবি হবে — স্মৃতির অ্যালবামে যোগ হবে নতুন অধ্যায়।
          </SectionHead>
          <div className="grid gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-line bg-white p-7">
                <div className="grid size-12 place-items-center rounded-xl bg-gold-soft text-xl text-[#987333]" aria-hidden>
                  {f.icon}
                </div>
                <h3 className="mb-2 mt-4 text-lg font-bold text-navy">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works + fee */}
      <section className="section bg-cream">
        <div className="container-page">
          <SectionHead eyebrow="Be part of the day" title="How to join">
            তিনটি সহজ ধাপে আপনার অংশগ্রহণ নিশ্চিত করুন।
          </SectionHead>
          <div className="grid items-start gap-7 lg:grid-cols-[1fr_.78fr]">
            <ol className="grid gap-4">
              {STEPS.map((s) => (
                <li key={s.n} className="flex gap-5 rounded-2xl border border-line bg-white p-6 shadow-[0_12px_40px_rgba(20,35,60,.045)]">
                  <span className="text-3xl font-extrabold text-gold">{s.n}</span>
                  <div>
                    <h3 className="text-lg font-bold text-navy">{s.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
                  </div>
                </li>
              ))}
              <li className="pt-2">
                {event.registrationOpen ? (
                  <ButtonLink href="/register">Start registration →</ButtonLink>
                ) : (
                  <p className="font-bold text-navy">Registration is currently closed.</p>
                )}
              </li>
            </ol>
            <FeeCard feePerPerson={event.feePerPerson} maxGuests={event.maxGuests} />
          </div>
        </div>
      </section>

      {/* Photo card teaser */}
      <section className="section">
        <div className="container-page">
          <SectionHead eyebrow="Your reunion identity" title="Your Photo Card">
            পেমেন্ট Confirmed হলে আপনার তথ্য ও ছবি দিয়ে একটি ডিজিটাল Photo Card তৈরি হবে — ডাউনলোড করে শেয়ার করুন।
          </SectionHead>
          <div className="relative mx-auto max-w-[740px] overflow-hidden rounded-[20px] bg-gradient-to-br from-navy to-navy-3 p-6 text-white shadow-[0_20px_50px_#14274625] sm:p-8">
            <div
              aria-hidden
              className="absolute -right-24 -top-32 size-[330px] rounded-full border border-gold/30 shadow-[0_0_0_25px_#d8b56d10,0_0_0_55px_#d8b56d08]"
            />
            <div className="relative flex items-center justify-between border-b border-white/20 pb-4">
              <div className="font-extrabold tracking-wider">
                HOME<span className="text-gold">COMING</span>
              </div>
              <div className="text-[10px] tracking-[2px] text-gold">OFFICIAL REUNION PASS</div>
            </div>
            <div className="relative flex items-center gap-4 py-7 sm:gap-6">
              <div className="grid size-[86px] shrink-0 place-items-center rounded-2xl border-2 border-gold bg-white/10 text-3xl sm:size-28" aria-hidden>
                👤
              </div>
              <div>
                <div className="text-[10px] tracking-[2px] text-gold">WELCOME BACK</div>
                <p className="mb-1 text-xl font-extrabold sm:text-[27px]">Your Name</p>
                <p className="text-xs leading-6 text-[#cbd6e5]">
                  Batch: 20XX
                  <br />
                  Department: Your Department
                </p>
              </div>
            </div>
            <div className="relative flex items-end justify-between border-t border-white/20 pt-4">
              <div>
                <small className="text-[10px] tracking-wider text-[#cbd6e5]">
                  {formatEventDate(event.eventDateIso).toUpperCase()} · {event.venue.toUpperCase()}
                </small>
                <div className="mt-1.5 text-xs">Together again. Forever connected.</div>
              </div>
              <div className="text-2xl font-extrabold text-gold">2026</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
