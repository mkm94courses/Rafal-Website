import { db } from "@/lib/db";
import { getCurrentProfile, isPreview } from "@/lib/auth";
import { logSecurity } from "@/lib/security";

/** Excel-friendly CSV export (UTF-8 BOM keeps Arabic readable in Excel). */
export async function GET() {
  if (isPreview) return new Response("Not configured", { status: 503 });
  const me = await getCurrentProfile();
  if (!me || me.role === "TRAINEE") {
    await logSecurity("unauthorized", { actorId: me?.id, detail: "subscribers CSV export" });
    return new Response("Unauthorized", { status: 401 });
  }

  const rows = await db.profile.findMany({
    where: { role: "TRAINEE" },
    include: { subscriptions: { orderBy: { createdAt: "desc" }, take: 1, include: { plan: true } }, intake: true },
    orderBy: { memberCode: "asc" },
  });
  // Names and regions are typed by the public in the sign-up form: a value starting with = + - @
  // would run as a formula when the admin opens the file in Excel (CSV injection), so it is defused.
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = ["ID", "Name", "Phone", "Plan", "Status", "Start", "End", "Gender", "Age", "Weight", "Target", "Goal", "Region"];
  const lines = rows.map((p) => {
    const s = p.subscriptions[0];
    return [
      p.memberCode,
      p.fullName,
      p.phone,
      s?.plan.nameAr,
      s?.status,
      s?.startDate?.toISOString().slice(0, 10),
      s?.endDate?.toISOString().slice(0, 10),
      p.intake?.gender,
      p.intake?.age,
      p.intake?.weightKg,
      p.intake?.targetWeightKg,
      p.intake?.goals.join(" / "),
      p.intake?.region,
    ]
      .map(esc)
      .join(",");
  });
  return new Response("﻿" + [header.join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rafal-gym-subscribers.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
