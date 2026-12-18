/**
 * Direct database access for e2e setup/cleanup only (LOCAL database).
 * The app code is not imported here: e2e tests talk to the app through the browser.
 */
import "dotenv/config";
import pg from "pg";

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";
if (!/localhost|127\.0\.0\.1/.test(url)) throw new Error("e2e tests may only run against a local database");

export async function withDb<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Remove registrations (and their payments) created by e2e tests. Returns photo keys to delete. */
export async function cleanupByPhonePrefix(prefix: string): Promise<string[]> {
  return withDb(async (c) => {
    const regs = await c.query<{ id: string; photoPath: string | null }>(
      `select id, "photoPath" from registrations where phone like $1`,
      [prefix + "%"],
    );
    const ids = regs.rows.map((r) => r.id);
    if (ids.length) {
      await c.query(`delete from payments where "registrationId" = any($1)`, [ids]);
      await c.query(`delete from registrations where id = any($1)`, [ids]);
    }
    return regs.rows.map((r) => r.photoPath).filter((p): p is string => !!p);
  });
}
