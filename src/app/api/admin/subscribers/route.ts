import { db } from "@/lib/db";
import { getCurrentProfile, isPreview } from "@/lib/auth";

/** Excel-friendly CSV export (UTF-8 BOM keeps Arabic readable in Excel). */
export async function GET() {
  if (isPreview) return new Response("Not configured", { status: 503 });
  const me = await getCurrentProfile();
  if (!me || me.role === "TRAINEE") return new Response("Unauthorized", { status: 401 });

  const rows = await db.profile.findMany({
    where: { role: "TRAINEE" },
    include: { subscriptions: { orderBy: { createdAt: "desc" }, take: 1, include: { plan: true } }, intake: true },
    orderBy: { memberCode: "asc" },
  });
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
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
    },
  });
}
