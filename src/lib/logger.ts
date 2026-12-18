import "server-only";

type Level = "info" | "warn" | "error";

/** Fields that must never be written to logs. */
const REDACT = new Set(["password", "token", "secret", "authorization", "cookie", "phone", "email"]);

function redact(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  return Object.fromEntries(
    Object.entries(meta).map(([k, v]) => [k, REDACT.has(k.toLowerCase()) ? "[redacted]" : v]),
  );
}

function log(level: Level, message: string, meta?: Record<string, unknown>) {
  const line = JSON.stringify({ level, message, time: new Date().toISOString(), ...redact(meta) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** Structured JSON logger (Vercel log-friendly). Sentry is added in Phase 10. */
export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => log("info", message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => log("warn", message, meta),
  error: (message: string, meta?: Record<string, unknown>) => log("error", message, meta),
};
