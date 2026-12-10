// Security tests: npm run security:test   (the site must be running, default http://localhost:3000)
//   BASE_URL=https://your-site.vercel.app npm run security:test   → test the deployed site
// Read-only except: a few wrong-password logins for a throw-away username (to check the lockout);
// their counters and log entries are removed at the end.
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { dbSsl } from "../prisma/db-ssl.mjs";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const { NEXT_PUBLIC_SUPABASE_URL: SB_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SB_KEY, DATABASE_URL, DIRECT_URL } = process.env;
const LOCAL = /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE);

const results = [];
const report = (status, name, info = "") => {
  results.push(status);
  const icon = { PASS: "✅", FAIL: "❌", WARN: "⚠️ " }[status];
  console.log(`${icon} ${status.padEnd(4)} ${name}${info ? `  — ${info}` : ""}`);
};
const check = (ok, name, info) => report(ok ? "PASS" : "FAIL", name, info);
const section = (t) => console.log(`\n── ${t} ──`);
const get = (path, init) => fetch(BASE + path, { redirect: "manual", ...init });

// ───────── 1. Headers & HTTPS ─────────
section("Security headers / HTTPS");
{
  const res = await get("/ar");
  const h = res.headers;
  check(/frame-ancestors 'none'/.test(h.get("content-security-policy") ?? ""), "CSP frame-ancestors 'none'");
  check(h.get("x-frame-options") === "DENY", "X-Frame-Options: DENY");
  check(h.get("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff");
  check(!!h.get("referrer-policy"), "Referrer-Policy");
  check(/max-age=\d{7,}/.test(h.get("strict-transport-security") ?? ""), "Strict-Transport-Security (HSTS)");
  check(!!h.get("permissions-policy"), "Permissions-Policy");
  check(!h.get("x-powered-by"), "No X-Powered-By");
  if (!LOCAL) {
    const http = await fetch(BASE.replace(/^https:/, "http:") + "/", { redirect: "manual" }).catch(() => null);
    check(!http || [301, 302, 307, 308].includes(http.status), "HTTP redirects to HTTPS");
  }
}

// ───────── 2. Admin & trainee routes ─────────
section("Protected routes (signed out)");
for (const p of ["/ar/admin", "/en/admin/settings", "/ar/admin/subscribers", "/ar/app", "/en/app/diet"]) {
  const res = await get(p);
  const to = res.headers.get("location") ?? "";
  check([302, 303, 307, 308].includes(res.status) && /\/login/.test(to), `${p} → login`, `${res.status} ${to}`);
}
{
  const res = await get("/api/admin/subscribers");
  check(res.status === 401, "CSV export API needs staff", String(res.status));
}

// ───────── 3. Exposed files ─────────
section("Exposed files");
for (const p of ["/.env", "/.env.local", "/.git/config", "/package.json", "/prisma/schema.prisma", "/prisma/supabase-ca.crt", "/next.config.ts", "/docs/security-report-2026-12-10.md", "/src/lib/db.ts", "/scripts/create-admin.mjs"]) {
  const res = await get(p);
  check(res.status !== 200, `${p} not served`, String(res.status));
}

// ───────── 4. CSRF, rate limiting, XSS ─────────
section("Login form: CSRF, brute force, XSS");
async function loginForm() {
  const res = await get("/ar/login");
  const html = await res.text();
  const form = html.match(/<form[^>]*method="POST"[^>]*>([\s\S]*?)<\/form>/)?.[1] ?? "";
  const fd = new FormData();
  for (const [, name, value] of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g))
    fd.append(name, (value ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  return fd;
}
async function postLogin(username, password, origin = BASE) {
  const fd = await loginForm();
  fd.append("username", username);
  fd.append("password", password);
  const res = await fetch(`${BASE}/ar/login`, { method: "POST", body: fd, redirect: "manual", headers: { Origin: origin } });
  const html = await res.text();
  // The error shown to the user (the page also ships every message in its translations, so match the alert only)
  const alert = html.match(/role="alert"[^>]*>([^<]*)</)?.[1] ?? "";
  return { status: res.status, html, alert };
}
const probe = `sec-probe-${randomUUID().slice(0, 8)}`;
{
  // CSRF: the same form posted from another site must not run the action
  const evil = await postLogin(probe, "wrong-password-1", "https://evil.example");
  const ran = !!evil.alert;
  check(!ran, "Cross-site form post is rejected (CSRF)", `status ${evil.status}`);

  // Brute force: 5 wrong passwords for one username, the 6th is blocked
  let blockedAt = 0;
  for (let i = 1; i <= 6; i++) {
    const r = await postLogin(probe, `wrong-password-${i}`);
    if (r.alert.includes("محاولات كثيرة")) {
      blockedAt = i;
      break;
    }
  }
  check(blockedAt === 6, "Login locks a username after 5 wrong passwords", blockedAt ? `blocked at attempt ${blockedAt}` : "never blocked");
  const sane = await postLogin(probe, "wrong-password-7");
  check(sane.alert.includes("محاولات كثيرة"), "Lock holds for the next attempt too");

  // XSS: input that comes back on the page is escaped (React), never markup
  const xss = await postLogin(`<img src=x onerror=alert(1)>`, "wrong-password-x");
  check(!xss.html.includes("<img src=x onerror=alert(1)>"), "Reflected input is escaped (XSS)");
}

// ───────── 5. Database & Supabase ─────────
section("Database / Supabase");
let db;
if (!(DIRECT_URL || DATABASE_URL)) report("WARN", "Database checks skipped", "no DATABASE_URL in env");
else {
  const conn = DIRECT_URL || DATABASE_URL;
  db = new pg.Client({ connectionString: conn, ssl: dbSsl });
  try {
    await db.connect();
    const s = db.connection.stream;
    check(!!s.encrypted && s.authorized, "DB connection is TLS + server certificate verified", s.getProtocol?.());
  } catch (e) {
    check(false, "DB connection is TLS + server certificate verified", e.message);
    db = null;
  }
  // Does the server still accept a plain-text connection? (fixed by "Enforce SSL" in Supabase)
  const plain = new pg.Client({ connectionString: conn, ssl: false });
  const plainOk = await plain.connect().then(() => true, () => false);
  if (plainOk) await plain.end();
  report(plainOk ? "WARN" : "PASS", "Server refuses unencrypted connections", plainOk ? "turn on Supabase → Database → Enforce SSL" : "");
}
if (db) {
  const { rows: tables } = await db.query(
    `select c.relname name, c.relrowsecurity rls from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`,
  );
  const noRls = tables.filter((t) => !t.rls).map((t) => t.name);
  check(noRls.length === 0, "RLS on every table", noRls.join(", ") || `${tables.length} tables`);
  const { rows: grants } = await db.query(
    `select count(*)::int n from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated')`,
  );
  check(grants[0].n === 0, "No table grants for public roles (anon/authenticated)", `${grants[0].n} grants`);
  const { rows: buckets } = await db.query(`select id, public, file_size_limit, allowed_mime_types from storage.buckets`);
  for (const b of buckets) {
    check(!b.public, `Storage bucket "${b.id}" is private`);
    check(!!b.file_size_limit && b.allowed_mime_types?.length > 0, `Storage bucket "${b.id}" limits file size and types`, `${b.file_size_limit} bytes`);
  }
  const { rows: sp } = await db.query(`select count(*)::int n from pg_policies where schemaname = 'storage' and ('anon' = any(roles) or 'public' = any(roles))`);
  check(sp[0].n === 0, "No public Storage policies");
  const { rows: hashes } = await db.query(`select count(*)::int n from auth.users where encrypted_password is not null and encrypted_password not like '$2%'`);
  check(hashes[0].n === 0, "Passwords hashed with bcrypt (Supabase Auth)");

  if (SB_URL && SB_KEY) {
    const open = [];
    for (const t of tables) {
      const r = await fetch(`${SB_URL}/rest/v1/${encodeURIComponent(t.name)}?select=*&limit=1`, { headers: { apikey: SB_KEY } });
      if (r.status === 200) open.push(t.name);
    }
    check(open.length === 0, "Public Data API can't read any table", open.join(", ") || `${tables.length} tables → denied`);
    const auth = await fetch(`${SB_URL}/auth/v1/settings`, { headers: { apikey: SB_KEY } }).then((r) => r.json()).catch(() => ({}));
    report(auth.disable_signup ? "PASS" : "WARN", "Public sign-up disabled in Supabase Auth", auth.disable_signup ? "" : "Authentication → Sign In / Providers → Allow new users to sign up: off");
  }

  // clean up the brute-force probe
  await db.query(`delete from "RateLimit" where key = $1 or key like 'login:user:<img%'`, [`login:user:${probe}`]);
  await db.query(`delete from "SecurityEvent" where target like 'sec-probe-%' or target like '<img%'`);
  if (LOCAL) await db.query(`delete from "RateLimit" where key like 'login:ip:%' and key in ('login:ip:unknown', 'login:ip:::1', 'login:ip:127.0.0.1')`);
  await db.end();
}

// ───────── 6. Code & secrets ─────────
section("Code / secrets / packages");
const sh = (cmd) => {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch (e) {
    return e.stdout ?? "";
  }
};
check(!sh(`git grep -nI "dangerouslySetInnerHTML" -- src`).trim(), "No dangerouslySetInnerHTML (XSS)");
check(!sh(`git grep -nIE "\\$(query|execute)RawUnsafe" -- src scripts prisma`).trim(), "No unsafe raw SQL (parameterized queries only)");
check(sh(`git check-ignore .env.local .env`).includes(".env.local"), ".env files ignored by git");
const leaked = sh(`git log --all -p | grep -nE "sb_secret_[A-Za-z0-9]|postgres(ql)?://[^:@/ ]+:[^@ ]+@" | head -3`).trim();
check(!leaked, "No secrets in git history");
const nextPublic = sh(`grep -hoE "^NEXT_PUBLIC_[A-Z_]+" .env.local`).split("\n").filter(Boolean);
check(!nextPublic.some((k) => /SECRET|SERVICE_ROLE|PASSWORD|DATABASE/.test(k)), "No secret in NEXT_PUBLIC_ variables", nextPublic.join(", "));
const audit = JSON.parse(sh("npm audit --omit=dev --json") || "{}").metadata?.vulnerabilities ?? {};
const crit = audit.critical ?? 0;
const high = audit.high ?? 0;
report(crit ? "FAIL" : high ? "WARN" : "PASS", "npm audit (production deps)", `critical ${crit}, high ${high}${high && !crit ? " (Prisma CLI tooling — see report)" : ""}`);

const fails = results.filter((r) => r === "FAIL").length;
const warns = results.filter((r) => r === "WARN").length;
console.log(`\n${results.length - fails - warns} passed, ${warns} warnings, ${fails} failed`);
process.exit(fails ? 1 : 0);
