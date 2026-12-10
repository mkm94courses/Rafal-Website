import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Same env files Next.js reads (.env.local wins over .env)
config({ path: [".env.local", ".env"], quiet: true });

/**
 * Forces TLS for the Prisma CLI (the connection strings carry no sslmode, so it was plain text).
 * The CLI's engine on macOS rejects Supabase's private CA, so here it is encrypted without
 * certificate pinning; the app and the scripts verify the server with prisma/supabase-ca.crt.
 */
function withTls(raw: string) {
  if (!raw) return raw;
  const url = new URL(raw);
  if (!url.searchParams.has("sslmode")) {
    url.searchParams.set("sslmode", "require");
  }
  return url.toString();
}

// Migrations use the direct (non-pooled) Supabase connection.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: withTls(process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? ""),
  },
});
