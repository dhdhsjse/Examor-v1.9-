"use client";

import "./chemistry.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadAutosave, startAutosave } from "./core/autosave";
import { fileState } from "./core/labFiles";
import { startKeeping } from "./core/library";
import { startClock } from "./core/clock";
import { labStore } from "./core/store";
import { useLab } from "./core/useLab";
import { I18nCtx, dirOf, loadLang, makeT, saveLang, type I18n, type Lang } from "./i18n";
import { Bench } from "./ui/Bench";
import { Properties } from "./ui/Properties";
import { Shelf } from "./ui/Shelf";
import { TopBar } from "./ui/TopBar";
import { usePanels } from "./ui/layout";
import { FileDialogs } from "./ui/FileDialogs";
import { loadTheme, saveTheme, type Theme } from "./ui/theme";

/** The chemistry lab: the top bar, then Properties (start side), the bench, and the shelf (end side). In Arabic the whole
 *  layout mirrors. The bench kept last time is opened first; then every change is kept. The clock runs while the lab is
 *  open; it only moves time while playing. */
export default function ChemistryApp() {
  const snap = useLab();
  const [lang, setLangState] = useState<Lang>(loadLang);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [fitTick, setFitTick] = useState(0);
  const shown = usePanels();

  useEffect(() => startClock(labStore), []);
  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    void loadAutosave().then((saved) => {
      if (gone) return;
      if (saved) {
        labStore.actions.load(saved.bench, saved.clock);
        setFitTick((n) => n + 1); // show what was on it
      }
      fileState.set({ saved: labStore.getSnapshot().bench });
      // kept only once the old bench is back, so an empty bench never overwrites it; and kept in My labs
      const a = startAutosave(labStore);
      const b = startKeeping(labStore);
      stop = () => {
        a();
        b();
      };
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    saveLang(l);
    setLangState(l);
  }, []);
  const i18n = useMemo<I18n>(() => ({ lang, t: makeT(lang), setLang }), [lang, setLang]);

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    saveTheme(next);
    setTheme(next);
  };

  return (
    <I18nCtx.Provider value={i18n}>
      <div
        className="chem flex h-screen flex-col overflow-hidden select-none"
        dir={dirOf(lang)}
        lang={lang}
        data-chem-theme={theme}
        data-testid="chemistry"
      >
        <TopBar snap={snap} theme={theme} onTheme={toggleTheme} onFit={() => setFitTick((n) => n + 1)} />
        <FileDialogs snap={snap} onOpened={() => setFitTick((n) => n + 1)} />
        <main className="flex min-h-0 flex-1">
          {shown.props && <Properties snap={snap} />}
          <Bench snap={snap} fitTick={fitTick} />
          {shown.shelf && <Shelf level={snap.bench.level} />}
        </main>
      </div>
    </I18nCtx.Provider>
  );
}
