import type { Metadata } from "next";
import { FeeCard } from "@/components/cards/fee-card";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionHead } from "@/components/ui/section-head";
import { RULES, SCHEDULE } from "@/lib/content";
import { formatEventDate, formatEventTime } from "@/lib/utils";
import { getPublicEventSettings } from "@/server/dal/event.dal";

export const metadata: Metadata = {
  title: "Event",
  description: "Venue, schedule, rules and contact information for Reunion 2026.",
};

export default async function EventPage() {
  const event = await getPublicEventSettings();

  const facts = [
    { label: "Date", value: formatEventDate(event.eventDateIso) },
    { label: "Starts", value: formatEventTime(event.eventDateIso) },
    { label: "Venue", value: event.venue },
    ...(event.registrationDeadlineIso
      ? [{ label: "Register by", value: formatEventDate(event.registrationDeadlineIso) }]
      : []),
  ];

  return (
    <>
      <section className="bg-navy py-14 text-white">
        <div className="container-page">
          <div className="eyebrow">Event information</div>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{event.eventName}</h1>
          {event.tagline ? <p className="mt-3 text-[#d7dfeb]">{event.tagline}</p> : null}
          <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-gold">{f.label}</dt>
                <dd className="mt-1 font-bold">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section">
        <div className="container-page grid items-start gap-8 lg:grid-cols-[1fr_.78fr]">
          <div>
            <SectionHead eyebrow="Programme" title="Schedule" />
            <ol className="relative border-l-2 border-gold/40 pl-6">
              {SCHEDULE.map((item) => (
                <li key={item.time} className="relative pb-7 last:pb-0">
                  <span className="absolute -left-[33px] top-1 size-4 rounded-full border-2 border-gold bg-white" aria-hidden />
                  <div className="text-xs font-extrabold tracking-wider text-gold-dark">{item.time}</div>
                  <h3 className="text-lg font-bold text-navy">{item.title}</h3>
                  <p className="text-sm text-muted">{item.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-muted">* সময়সূচি পরিবর্তন হতে পারে।</p>
          </div>
          <FeeCard feePerPerson={event.feePerPerson} maxGuests={event.maxGuests} />
        </div>
      </section>

      <section className="section bg-cream">
        <div className="container-page grid gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-7">
            <h2 className="text-xl font-bold text-navy">Rules</h2>
            <ul className="mt-4 grid gap-3">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-ink">
                  <span className="text-gold-dark" aria-hidden>
                    ●
                  </span>
                  {rule}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-line bg-white p-7">
            <h2 className="text-xl font-bold text-navy">Contact</h2>
            <p className="mt-2 text-sm text-muted">যেকোনো প্রশ্নে আয়োজক কমিটির সঙ্গে যোগাযোগ করুন।</p>
            <dl className="mt-5 grid gap-3 text-sm">
              <div>
                <dt className="font-bold text-navy">Phone</dt>
                <dd>
                  {event.contactPhone ? (
                    <a className="text-gold-dark hover:underline" href={`tel:${event.contactPhone}`}>
                      {event.contactPhone}
                    </a>
                  ) : (
                    <span className="text-muted">শীঘ্রই জানানো হবে</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-navy">Email</dt>
                <dd>
                  {event.contactEmail ? (
                    <a className="text-gold-dark hover:underline" href={`mailto:${event.contactEmail}`}>
                      {event.contactEmail}
                    </a>
                  ) : (
                    <span className="text-muted">শীঘ্রই জানানো হবে</span>
                  )}
                </dd>
              </div>
            </dl>
            {event.registrationOpen ? (
              <ButtonLink href="/register" className="mt-7">
                Register Now →
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
