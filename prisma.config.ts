import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Same env files Next.js reads (.env.local wins over .env)
config({ path: [".env.local", ".env"], quiet: true });

// Migrations use the direct (non-pooled) Supabase connection.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
