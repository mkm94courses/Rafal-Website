import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { SUPABASE_ROOT_CA } from "@/lib/db-ca";

const globalForPrisma = globalThis as unknown as { prisma?: { $disconnect(): Promise<void> } };

function createClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
    // Without this the connection to Supabase was plain text (password + all data readable on the network)
    ssl: { ca: SUPABASE_ROOT_CA },
  });
  return new PrismaClient({ adapter });
}

// In dev the client is kept across reloads; after `prisma generate` the class changes, so a client
// from the old schema (missing new fields) is closed and replaced instead of being reused.
const cached = globalForPrisma.prisma;
if (cached && !(cached instanceof PrismaClient)) void cached.$disconnect().catch(() => {});
export const db = cached instanceof PrismaClient ? cached : createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
