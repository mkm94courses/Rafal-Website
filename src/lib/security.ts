import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

/** The visitor's IP as reported by the hosting proxy (Vercel sets x-forwarded-for / x-real-ip). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || h.get("x-real-ip") || "unknown").slice(0, 64);
}

/**
 * Counts one request against `key` and says whether it is still within `max` per `windowSec`.
 * Stored in Postgres so every server instance shares the same counter (serverless-safe).
 * Fails open: if the database is unreachable the request is not blocked by the limiter.
 */
export async function rateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  try {
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    if (Math.random() < 0.02) void db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
    return (rows[0]?.count ?? 0) <= max;
  } catch {
    return true;
  }
}

/** True when `key` already used up its `max` in the current window (does not count a new request). */
export async function isLimited(key: string, max: number): Promise<boolean> {
  try {
    const row = await db.rateLimit.findUnique({ where: { key } });
    return !!row && row.resetAt > new Date() && row.count >= max;
  } catch {
    return false;
  }
}

/** Clears a counter (e.g. after a successful login). */
export async function resetLimit(key: string) {
  await db.rateLimit.deleteMany({ where: { key } }).catch(() => {});
}

export type SecurityEventType =
  | "login_failed"
  | "login_blocked"
  | "login_success"
  | "rate_limited"
  | "unauthorized"
  | "password_changed"
  | "trainee_login_set"
  | "supervisor_added";

const KEEP_DAYS = 180;

/**
 * Records a security event in the SecurityEvent table and the server log (Vercel → Logs).
 * Never throws: logging must not break the request it describes. Never pass passwords here.
 */
export async function logSecurity(
  type: SecurityEventType,
  data: { actorId?: string | null; target?: string | null; detail?: string | null; ip?: string } = {},
) {
  try {
    const ip = data.ip ?? (await clientIp());
    const event = {
      type,
      ip,
      actorId: data.actorId ?? null,
      target: data.target?.slice(0, 200) ?? null,
      detail: data.detail?.slice(0, 500) ?? null,
    };
    console.warn(JSON.stringify({ security: true, ...event, at: new Date().toISOString() }));
    await db.securityEvent.create({ data: event });
    if (Math.random() < 0.01) {
      await db.securityEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } } });
    }
  } catch {
    // best effort
  }
}
