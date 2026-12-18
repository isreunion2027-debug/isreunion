import "dotenv/config";
import { defineConfig } from "prisma/config";

// The Prisma CLI (migrate, db seed, studio) uses the DIRECT connection (Supabase port 5432).
// The running app uses the pooled DATABASE_URL (port 6543) through the driver adapter in src/lib/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
