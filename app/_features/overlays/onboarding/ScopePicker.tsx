import type { Ctx } from "@/app/_features/core/types";
import { formatPageList, parsePageList } from "@/app/_lib/onboarding";
import type { PageScope } from "@/app/_lib/types";

const MODES = [
  { mode: "all", label: "Every page" },
  { mode: "first", label: "First page only" },
  { mode: "pages", label: "Chosen pages" },
] as const;

interface Props {
  ctx: Ctx;
  name: string; // radio group name, one per band ("header" / "footer")
  label: string; // English key of the row's label
  scope: PageScope;
  onChange: (scope: PageScope) => void;
}

// Where a header or footer appears: every page, the first one, or a list of pages.
// It sits inside the band's region (see OnboardingModal), so it draws no border of its own.
export default function ScopePicker({ ctx, name, label, scope, onChange }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-muted">{ctx.t(label)}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {MODES.map((m) => (
          <label key={m.mode} className="flex cursor-pointer items-center gap-1.5 text-xs text-ink">
            <input
              type="radio"
              name={name}
              checked={scope.mode === m.mode}
              onChange={() => onChange(m.mode === "pages" ? { mode: "pages", pages: scope.mode === "pages" ? scope.pages : [1] } : { mode: m.mode })}
            />
            {ctx.t(m.label)}
          </label>
        ))}
        {scope.mode === "pages" && (
          <input
            type="text"
            dir="ltr"
            defaultValue={formatPageList(scope.pages)}
            onChange={(e) => onChange({ mode: "pages", pages: parsePageList(e.target.value) })}
            aria-label={ctx.t("Page numbers (e.g. 1, 3-4)")}
            placeholder="1, 3-4"
            className="w-32 rounded-md border border-line bg-white px-2 py-1 text-xs"
          />
        )}
      </div>
    </fieldset>
  );
}
