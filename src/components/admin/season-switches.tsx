"use client";
import { useOptimistic, useTransition } from "react";
import { Snowflake, type LucideIcon } from "lucide-react";
import { setSeason } from "@/app/actions/admin";
import type { SeasonId } from "@/lib/seasons";
import { SettingRow, Switch } from "@/components/admin/setting-switch";

const ICONS: Record<SeasonId, LucideIcon> = { christmas: Snowflake };

type Item = { id: SeasonId; title: string; sub: string };

/** One switch per season. Only one can be on: turning one on turns the rest off. Saves straight away. */
export function SeasonSwitches({ items, active, onText, offText }: { items: Item[]; active: SeasonId | null; onText: string; offText: string }) {
  const [current, setCurrent] = useOptimistic(active);
  const [pending, start] = useTransition();

  const toggle = (id: SeasonId) =>
    start(async () => {
      const next = current === id ? null : id;
      setCurrent(next);
      const fd = new FormData();
      fd.set("season", next ?? "");
      await setSeason(fd);
    });

  return (
    <ul className="divide-y divide-line" aria-busy={pending}>
      {items.map((it) => {
        const on = current === it.id;
        const Icon = ICONS[it.id];
        return (
          <SettingRow key={it.id} icon={<Icon />} title={it.title} sub={it.sub} on={on}>
            <Switch on={on} onToggle={() => toggle(it.id)} label={it.title} onText={onText} offText={offText} />
          </SettingRow>
        );
      })}
    </ul>
  );
}
