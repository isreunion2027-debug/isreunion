import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/constants";

/** Public, safe-to-render view of the event settings (DTO). Internal fields are never exposed. */
export type PublicEventSettings = {
  eventName: string;
  tagline: string | null;
  eventDateIso: string;
  venue: string;
  feePerPerson: number;
  maxGuests: number;
  registrationOpen: boolean;
  registrationDeadlineIso: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
};

/**
 * Event settings for public pages.
 * Cached on the server (shared by every visitor) and refreshed when an admin saves the settings
 * (`updateTag(CACHE_TAGS.eventSettings)` in the admin action — Phase 7) or after an hour at most.
 */
export async function getPublicEventSettings(): Promise<PublicEventSettings> {
  "use cache";
  cacheTag(CACHE_TAGS.eventSettings);
  cacheLife("hours");

  const s = await db().eventSettings.findUnique({
    where: { id: 1 },
    select: {
      eventName: true,
      tagline: true,
      eventDate: true,
      venue: true,
      feePerPerson: true,
      maxGuests: true,
      registrationOpen: true,
      registrationDeadline: true,
      contactPhone: true,
      contactEmail: true,
    },
  });
  if (!s) throw new Error("Event settings missing — run `npm run db:seed`.");

  return {
    eventName: s.eventName,
    tagline: s.tagline,
    eventDateIso: s.eventDate.toISOString(),
    venue: s.venue,
    feePerPerson: s.feePerPerson,
    maxGuests: s.maxGuests,
    registrationOpen: s.registrationOpen,
    registrationDeadlineIso: s.registrationDeadline?.toISOString() ?? null,
    contactPhone: s.contactPhone,
    contactEmail: s.contactEmail,
  };
}
