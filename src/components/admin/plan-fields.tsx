import { F } from "@/components/admin/ui";
import type { Dict } from "@/i18n/dictionaries/ar";

type Nums = { calories?: number | null; proteinG?: number | null; carbsG?: number | null; fatG?: number | null };

/** The plan's figures the coach types in: calories, protein, carbs, fat. */
export function PlanNumberFields({ a, values = {} }: { a: Dict["admin"]; values?: Nums }) {
  const fields = [
    { name: "calories", label: a.calories, v: values.calories },
    { name: "proteinG", label: a.proteinG, v: values.proteinG },
    { name: "carbsG", label: a.carbsG, v: values.carbsG },
    { name: "fatG", label: a.fatG, v: values.fatG },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {fields.map((f) => (
        <F key={f.name} label={f.label}>
          <input name={f.name} type="number" min={0} defaultValue={f.v ?? ""} dir="ltr" className="input font-mono" />
        </F>
      ))}
    </div>
  );
}
