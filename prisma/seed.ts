/**
 * Seed: event settings + payment methods.
 * Run: npm run db:seed
 *
 * Payment methods are created INACTIVE with placeholder numbers on purpose, so members can never
 * see and pay to a fake number. An admin enters the real numbers and activates them in the admin panel.
 * The super admin account is seeded in Phase 6 (from env vars).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, PaymentProvider } from "../src/generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL must be set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  await prisma.eventSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      eventName: "Grand Reunion 2026",
      tagline: "Back to where it all began.",
      eventDate: new Date("2026-12-20T09:00:00+06:00"),
      venue: "University Campus",
      feePerPerson: 1000,
      maxGuests: 4,
      registrationOpen: true,
    },
  });

  const methods: Array<{ provider: PaymentProvider; label: string; accountType: string; sortOrder: number }> = [
    { provider: PaymentProvider.BKASH, label: "bKash", accountType: "Personal", sortOrder: 1 },
    { provider: PaymentProvider.NAGAD, label: "Nagad", accountType: "Personal", sortOrder: 2 },
    { provider: PaymentProvider.ROCKET, label: "Rocket", accountType: "Personal", sortOrder: 3 },
    { provider: PaymentProvider.BANK, label: "Bank Transfer", accountType: "Savings A/C", sortOrder: 4 },
  ];

  for (const m of methods) {
    await prisma.paymentMethod.upsert({
      where: { provider: m.provider },
      update: {},
      create: { ...m, accountNumber: "NOT SET", isActive: false },
    });
  }

  console.log("Seed complete: event settings + 4 payment methods (inactive until an admin sets real numbers).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
