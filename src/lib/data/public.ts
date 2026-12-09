import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { isDbConfigured } from "@/lib/env";

export type SiteContentMap = Record<string, { ar: string; en: string }>;

/** Editable site content (Settings → Site content). Empty until DB is connected. */
export async function getSiteContent(): Promise<SiteContentMap> {
  "use cache";
  cacheTag("site-content");
  cacheLife("hours");
  if (!isDbConfigured) return {};
  const rows = await db.siteContent.findMany({ where: { published: true } });
  return Object.fromEntries(rows.map((r) => [r.key, { ar: r.valueAr, en: r.valueEn }]));
}

export async function getPublicPlans() {
  "use cache";
  cacheTag("plans");
  cacheLife("hours");
  if (!isDbConfigured) return [];
  return db.plan.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { price: "asc" }] });
}

export type PublicPlan = Awaited<ReturnType<typeof getPublicPlans>>[number];

export async function getPlanBySlug(slug: string) {
  "use cache";
  cacheTag("plans");
  if (!isDbConfigured) return null;
  return db.plan.findUnique({ where: { slug } });
}

export async function getTestimonials() {
  "use cache";
  cacheTag("testimonials");
  cacheLife("hours");
  if (!isDbConfigured) return [];
  return db.testimonial.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, take: 9 });
}
