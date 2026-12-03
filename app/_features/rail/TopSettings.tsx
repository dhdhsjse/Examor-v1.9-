"use client";

import { ChevronDown, Languages, Target } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Row, Segmented, Stepper, Toggle } from "@/app/_components/inspector/fields";
import type { Ctx } from "@/app/_features/core/types";
import { Popover } from "@/app/_features/inspectors/format/ribbonUi";
import { examFullMark } from "@/app/_lib/examMark";
import { EXAM_LANGS } from "@/app/_lib/i18n";

// A button of the top bar that shows its setting's value; a click opens the setting in a small bar under it (a press outside or
// Escape closes it).
function SettingButton({ icon, value, title, testId, children }: { icon: ReactNode; value: string; title: string; testId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  return (
    <div ref={anchor} className="relative">
      <button
        type="button"
        data-testid={testId}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          open ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-hover"
        }`}
      >
        <span aria-hidden className="text-muted [&_svg]:size-[15px]">
          {icon}
        </span>
        <span className="whitespace-nowrap">{value}</span>
        <ChevronDown size={12} strokeWidth={2} aria-hidden className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <Popover anchor={anchor} onClose={() => setOpen(false)} width={260}>
          <div role="dialog" aria-label={title} data-testid={`${testId}-bar`} className="flex flex-col gap-2 p-1.5">
            <h3 className="px-0.5 text-xs font-semibold text-ink">{title}</h3>
            {children}
          </div>
        </Popover>
      )}
    </div>
  );
}

// The exam's language (it was in Exam settings): Arabic flips the page right to left and translates the printed labels. Not on the
// correction sheet (it has its own settings).
export function ExamLanguageButton({ ctx }: { ctx: Ctx }) {
  const { t, doc, shell } = ctx;
  if (shell.sheet) return null;
  const lang = doc.meta.lang;
  return (
    <SettingButton testId="exam-language" icon={<Languages />} value={EXAM_LANGS.find((l) => l.value === lang)?.label ?? lang} title={t("Exam language")}>
      <Segmented value={lang} options={EXAM_LANGS} onChange={(value) => shell.setMeta({ lang: value })} />
      <p className="px-0.5 text-[11px] leading-snug text-muted">{t("Arabic flips the page right-to-left and translates the printed labels. The app's own language is in the File menu.")}</p>
    </SettingButton>
  );
}

// The points of the exam (they were in Exam settings): what it is graded out of, and whether the paper shows the points.
export function PointsButton({ ctx }: { ctx: Ctx }) {
  const { t, doc, shell } = ctx;
  if (shell.sheet) return null;
  const full = examFullMark(shell.fullDoc);
  return (
    <SettingButton testId="exam-points" icon={<Target />} value={`${full} ${t("pts")}`} title={t("Points")}>
      <div className="flex flex-col gap-1.5 rounded-[10px] bg-subtle p-2">
        <Row label={t("Full mark")}>
          <Stepper value={full} min={1} max={200} onChange={shell.setFullMark} />
        </Row>
        <Toggle checked={!!doc.meta.hidePoints} onChange={(hidePoints) => shell.setMeta({ hidePoints })} label={t("Hide the points on the paper")} />
      </div>
    </SettingButton>
  );
}
