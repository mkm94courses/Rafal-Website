// TLS options for the helper scripts' Postgres connections (encrypted + server verified).
import { readFileSync } from "node:fs";

export const dbSsl = { ca: readFileSync(new URL("./supabase-ca.crt", import.meta.url), "utf8") };
