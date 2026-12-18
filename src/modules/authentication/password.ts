import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id password hashing (OWASP recommended parameters: 19 MiB memory, 2 iterations, 1 lane).
 * Shared by Better-Auth (src/modules/authentication/auth.config.ts) and the seed script,
 * so both produce the same hash format.
 */
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1, algorithm: 2 /* Argon2id */ } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // malformed hash → never a match
  }
}
