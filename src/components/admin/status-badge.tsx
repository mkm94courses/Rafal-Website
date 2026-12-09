import { Badge, type Tone } from "@/components/ui/misc";
import type { Dict } from "@/i18n/dictionaries/ar";

type Sub = { status: "PENDING" | "PREPARING" | "ACTIVE" | "PAUSED" | "EXPIRED"; endDate: Date | null } | undefined;

export function subState(sub: Sub) {
  if (!sub) return null;
  const now = Date.now();
  if (sub.status === "ACTIVE" && sub.endDate && sub.endDate.getTime() < now) return "EXPIRED" as const;
  if (sub.status === "ACTIVE" && sub.endDate && sub.endDate.getTime() - now < 7 * 86_400_000) return "EXPIRING" as const;
  return sub.status;
}

const tones: Record<string, Tone> = { PENDING: "ink", PREPARING: "ink", ACTIVE: "success", PAUSED: "muted", EXPIRED: "danger", EXPIRING: "accent" };

export function StatusBadge({ sub, t }: { sub: Sub; t: Dict }) {
  const s = subState(sub);
  if (!s) return <Badge>—</Badge>;
  return <Badge tone={tones[s]}>{t.status[s]}</Badge>;
}
