# Biology Lab (3D) — plan

A teaching simulation: see life processes live in 3D, at several levels you zoom through, on one timeline you can pause,
drag back and replay. Opened at `/biology`, from the Labs hub. All its code is in `app/_biology` and imports nothing from
exam making or the other labs (only `app/_lang/appLang.ts` for the app's language).

## Decided (2026-11-29)

- Biology only first. Other sciences maybe later.
- Lessons follow the official Algerian program, starting with **3AS sciences expérimentales**, learning domain I, unit 1:
  **protein synthesis** (site of synthesis, transcription, mRNA, genetic code, tRNA and amino-acid activation,
  translation). Each lesson is separate and is picked from a lesson menu.
- Look: clean and stylised, **black background** (to be looked at again after the prototype).
- Phase names show on screen and can be hidden. Element names (labels) in the scene can be hidden too.
- Clicking an element: a small window in a corner with its name, size, a short definition, what it is doing now, and a
  **small 3D version** of it turning.
- **Zoom into anything that has a deeper level**: levels form a tree (double-click, or "Zoom in" in the window).
- English, French and Arabic, following the app's language.
- No hint sentences in the interface (the definitions are content).

## How it works

- **Time.** Everything on screen is a function of the lesson time `t` (seconds at ×1). Nothing is stepped, so dragging the
  timeline back shows exactly what was there. One clock per lesson, shared by every level: zoom into the nucleus while
  the mRNA leaves and the nucleus level shows it leaving.
- **Phases.** A lesson is cut into phases (marks on the timeline, a click jumps to one; ⏮ ⏭ go phase by phase).
- **Levels.** Each level is its own 3D scene with its own unit and real size (scale bar). Going down: the camera dives
  to the element and fades to black, the inner level comes in diving too. Going up (level bar): the camera pulls back.
- **Elements.** Every clickable thing has an id, names, size, definition, a "now" text by phase, a mini model, and maybe a
  deeper level. All copies of a kind (every mitochondrion) are one element.

## Lesson 1 — protein synthesis

Phases (lesson time, seconds):

| # | Phase | t |
|---|-------|---|
| 1 | Transcription (in the nucleus) | 0–40 |
| 2 | mRNA leaves the nucleus | 40–55 |
| 3 | Initiation | 55–70 |
| 4 | Elongation (polysomes) | 70–125 |
| 5 | Termination | 125–135 |
| 6 | Folding into a 3D protein | 135–150 |

Labelled (radioactive) amino acids enter the cell from the start and gather on the polysomes in the cytoplasm: the
autoradiography result the program starts from (the site of synthesis is the cytoplasm).

Transcription has its own three steps inside phase 1 (shown under the phase name, marks on the timeline):
start 0–7 s, elongation 7–31 s, end 31–40 s.

Levels (tree):

```
Cell ─┬─ Nucleus ── Gene (several polymerases) ── Transcription (bubble) ── Nucleotides (atoms)
      └─ Polysome ── Ribosome (translation: P/A sites, tRNA, peptide bond) ── tRNA (cloverleaf ⇄ L)
Amino-acid activation (enzyme, ATP): its own lesson, offered by a button at the end of this one.
The genetic code: its own lesson, opened from the code table window ("Lesson").
```

The gene is the real human β-globin gene (HBB, NM_000518): codons 1–12 and 142–148 shown, the 387 nucleotides
between them cut out (drawn as a cut). mRNA `AUG GUG CAU CUG ACU CCU GAG GAG AAG UCU GCC GUU … CUG GCC CAC AAG UAU CAC UAA`
→ Met Val His Leu Thr Pro Glu Glu Lys Ser Ala Val … Leu Ala His Lys Tyr His: 147 amino acids, 146 once Met is off.
Later units can reuse it (sickle cell: GAG → GUG at codon 7, counting AUG).

## Phases of the build (the user tests each)

1. **Engine + Cell + Nucleus.** Route, hub tile, lesson menu, timeline (play, pause, drag, speed, phase marks), phase
   title, level bar and scale bar, black stylised scene, picking with highlight, corner window with the mini 3D model,
   labels on/off, dive in / pull out between levels. Cell level live (labelled amino acids, mRNA leaving the nucleus,
   polysomes forming, proteins). Nucleus level live (envelope, pores, chromatin, nucleolus, transcription sites, mRNA
   going out through the pores). **Done 2026-11-30, waiting for the user's test.**
2. **Transcription levels.** **Done 2026-11-30, waiting for the user's test.** Decided with the user from their course
   sheets (BAC 2025 notes): β-globin gene; a Gene level with polytranscription (Christmas tree); the bubble level
   (enzyme comes to the start region, breaks the H-bonds and opens the DNA, reads the template strand 3′→5′, free
   ribonucleotides pair A–U T–A G–C C–G and join 5′→3′, ATP used, DNA closes behind, mRNA leaves; at the end region the
   mRNA and the enzyme come off and the strands join again); a Nucleotide level as in the sheets (one phosphate, ribose
   C5H10O5 vs deoxyribose C5H10O4, purines two rings / pyrimidines one ring, 2 or 3 H-bonds, the bond to carbon 3′), on
   the same clock (the nucleotide joined there is the one joined in the bubble: watch it at 0.25× or drag). Letters on the
   bases where open and on the mRNA, 5′/3′ at the ends. Code: lessons/proteins/tx.ts (sequence + times, pure, tested),
   chem.ts (atoms), gene.tsx, bubble.tsx, nucleotides.tsx, minis2.tsx, els2.ts; engine: Phase.steps, per-level
   `deeper`, view3d/inst.tsx (instanced balls/sticks, text sprites, moving labels).
3. **Translation levels.** **Done 2026-11-30, waiting for the user's test.** Decided: straight polysome (free: β-globin
   stays in the cell); tRNA as an L in the ribosome, the tRNA level folding the cloverleaf into the L; amino acids as
   coloured beads with short names. Polysome (5 ribosomes, 7.5 s apart, chains short → long, each folds), Ribosome (one
   ribosome on the lesson's phases: small subunit, Met-tRNA UAC on AUG in P, large subunit; per codon 3.2 s: tRNA into A,
   peptide bond, move one codon, empty tRNA leaves; the cut crossed in 3.5 s; UAA in A, chain released, Met off, subunits
   apart, folding), tRNA level (yeast tRNA-Phe body, anticodon set per codon, every 16 s cloverleaf ⇄ L). Code:
   code.ts (genetic code + amino-acid names), trl.ts (times, pure, tested), trna.ts (both layouts), trnaDraw.ts,
   polysome.tsx, ribosome.tsx, trnaLevel.tsx, minis3.tsx, els3.ts; Lesson.next + ui/NextLesson.tsx (end-of-lesson
   button, shows once the next lesson exists).
4. **Amino-acid activation lesson.** **Done 2026-11-30, waiting for the user's test.** Its own lesson (lessons/activation),
   1 min, 5 phases from the course sheet (binding, activation with ATP → aa–AMP + P–P → 2 P, tRNA binding, the amino acid
   joined to its tRNA and AMP let go, the complex set free). Levels: Cytoplasm (4 enzymes: Met, Val, His, Leu, each with
   its tRNA, a little out of step) › Enzyme (Met close up: sites, ATP, tRNA seated) › Molecules (atoms: methionine with
   NH₂ COOH R(S), ATP, the bond to the first phosphate, then to the ribose of the tRNA's last A). The two lessons' end
   buttons lead to each other (activation → protein synthesis at the ribosome, 0:55, initiation). station.tsx is shared
   by the two first levels (StationLabels drawn outside scaled groups so labels keep their size).
5. **Genetic code.** **Done 2026-11-30, waiting for the user's test.** Decided: both a table window in protein synthesis
   and its own lesson; the classic grid; codons marked along the strands; the code's properties in the window. Table
   window (ui/CodeTable.tsx, `Lesson.code`): at the Polysome, Ribosome and tRNA levels, toggled in the top bar; the
   codon being read lit (trl.ts `readingAt`), the other codons of its amino acid tinted, a click on a codon picks its
   amino acid (all its codons lit, and its beads and codon bars in the 3D view); under the grid universal, redundant,
   unambiguous, non-overlapping, without gaps, start / stop; a "Lesson" button opens the code lesson. Codons along the
   strands: two tones one codon in two, a bar under each codon (the one read lit) and its number (Ribosome), tones and
   numbers on the mRNA and the matching triplets of the coding strand (Transcription), a striped sleeve over the coding
   part with a few numbers (Polysome). Lesson "The genetic code" (lessons/code, 80 s, one diagram level, no scale bar):
   why three letters (4 tiles, 16, a 64-codon cube coloured by amino acid, against a ring of 20 amino acids), the cube
   unfolds into the table, the β-globin mRNA read under it (a frame slides one nucleotide at a time to AUG, then three by
   three; a line to the codon's cell, the amino acid comes down and joins the chain; the cut crossed), the stop codon
   (lines to the 3 stop cells, the chain set free, the whole strand in view), then Val (GUG, GUU) and His (CAU, CAC)
   with their codons on the strand and in the table. Its end button opens protein synthesis at the ribosome, 0:55.
6. **Exam pictures + polish.** Decided 2026-12-01 (one question at a time): pictures on WHITE (textbook look:
   clean colours, dark outlines); the three label kinds of the Electricity Lab (names / numbers + key table / none);
   what is exported = THIS VIEW (level, moment, camera, microscope), cropped; the side windows (genetic code table,
   Chargaff, comparison) also go to exams as editable tables (Table Studio), filled or with blank cells; speed: BOTH
   automatic quality (lower resolution / lighter effects when the frame rate drops, as the 3D chemistry lab) and a
   Quality setting (Auto / Low / High). Build: 6a picture export, 6b tables to exams, 6c speed.
   **Done 2026-12-01, waiting for the user's test.** 6a: picture button in the top bar (ui/ExportMenu.tsx): to the
   exam's images with names / numbers + key (drawn under the picture) / no labels, or to a PNG file; core/photo.ts
   captures the canvas (labels register their point, hidden while the picture is taken and drawn by the capture),
   `textbook()` turns the glow on black into colours on white with dark outlines, cropped; one item per lesson, level
   and label kind (exported again, it replaces itself). 6b: "Add to the exam" (ui/AddTable.tsx) in the genetic code
   table, the comparison table and Chargaff's window (`panels[].table`): an editable table item in the exam library
   (`ExamTable`, kind "table", added to app/_labkit/examLibrary.ts), filled or blank (amino acids / + − / ratios left
   out). 6c: core/quality.ts (auto / low / high, kept on this computer), Stage `Speed` (adaptive pixel ratio; at most
   30 frames a second when low, or auto when still slow at the fewest pixels), low = no antialiasing (new canvas);
   menu ui/QualityMenu.tsx.

## 2AS — domain «وحدة الكائنات الحية» (decided 2026-11-30)

Source: the ministry's annual progression 2022–23 for 2AS sciences expérimentales (weeks 12–13, 10 h), and the user's
2AS course sheets (prof فراح عيسى) for the words and the drawings. Built before the exam pictures and the polish.

Decided with the user:
1. **Two lessons**, one per unit, with a button at the end of the first to the second:
   - «الخلية وحدة بنيوية» (The cell, structural unit): light microscope (whatever their shapes, cells share one plan: a
     cell membrane around a cytoplasm holding the genetic material, wrapped by a nuclear envelope in eukaryotes), then
     electron microscope (eukaryotic cells share an internal membrane system: organelles bounded by one or two membranes,
     the compartmented structure; prokaryotes are not compartmented), and the organelles at work.
   - «الوحدة البنيوية للـADN» (The structural unity of DNA): the genetic material is DNA in every living being; DNA is a
     chain of nucleotides (base, deoxyribose, phosphoric acid; A T C G); two strands in a double helix, A–T and C–G
     joined by hydrogen bonds; the same structure everywhere.
2. **Six cells in full**, each its own level under a root «Living beings» (the specimens of the program): cheek cells
   (animal), elodea leaf (plant), yeast, paramecium, chlorella, yoghurt bacteria (rods and cocci).
3. **Light ⇄ electron microscope**: a switch in the top bar, and the timeline turns it by itself at each phase.
4. **Cells cut away in 3D** (a quarter removed, the cut faces showing the inside), black glowing look. A whole-cell view
   may be added later.
5. **Organelles at work**: mitochondria (energy), chloroplasts (light, photosynthesis), Golgi (vesicles budding),
   ribosomes on the reticulum (proteins, with a button to the protein synthesis lesson), definitions worded as the
   sheets.
6. **Comparison** animal / plant / bacterium: optional, opened by a button; the shared parts light together.
7. **DNA lesson with its experiments animated**: staining, nuclei treated with ADNase, a chromosome treated with protease,
   the burst bacterium (1.2 µm, 1.5 mm of DNA), partial and total hydrolysis, Chargaff's ratios, Franklin's picture, the
   double helix, transgenesis (a DNA piece of one strain injected into a cell of another).
8. No mesosome (an artefact of preparation).

Build (the user tests each):
- A. Engine (microscope switch + auto by phase, cut-away with cut faces) + lesson 1 root «Living beings» + animal cell.
  **Done 2026-12-01, waiting for the user's test.** Lesson `cell-unit` (lessons/cells, 2 min, first in the menu): phases
  Living beings 0–14, Light microscope 14–44 (stain 15–19, membrane / cytoplasm / nucleus named in turn), Electron
  microscope 44–80 (envelope + pores, chromatin + nucleolus, RER + ribosomes, SER, Golgi, mitochondria, centrosome come
  into view one by one; switching to electron earlier shows them all), At work 80–120 (filled in B). Root: six round
  microscope fields, each with its own scale bar (level unit 0). Engine: `Lesson.scope` + view `scope` (top-bar switch
  Light / Electron, set at each phase change, core/scope.ts cross-fade), view3d/cut.tsx (CUT planes x>0 & z>0, `Cut`,
  cut faces from blob / ellipsoid outlines, `Fade`, `eachRole`), glow shader clips, Pick ignores cut-away or hidden
  hits, `useAfter(t)`. cellParts.tsx is shared with the plant cell.
- B. Plant cell + the organelles at work. **Done 2026-12-01, waiting for the user's test.** Plant level (plant.tsx): an
  elodea cell as a rounded box cut away: pecto-cellulosic wall, membrane against it, a large vacuole (red with neutral red
  under the light microscope), nucleus pushed aside, 34 chloroplasts flat along the walls (grana showing), RER, Golgi by
  the nucleus, ribosomes, SER, mitochondria, no centrosome. Electron phase steps: "The organelles" 44–66, "Compartments
  bounded by membranes" 66–80 (nucleus, RER, Golgi, mitochondria, vacuole, chloroplasts lit in turn). Work phase steps
  (80–120, 7–9 s each): nucleus (mRNA leaving by the pores), ribosomes + RER (vesicles to the Golgi), Golgi (secretion
  vesicles emptying at the membrane), mitochondria (glow + sparks), chloroplasts (light rays, plant only); each organelle
  lit in its step (`Lit` in Pick.tsx, `litAt` in timing.ts) with a "now" text. `ElementDef.lesson` gives a button in the
  window: ribosome → protein synthesis (ribosome, 1:12), RER and mRNA → protein synthesis (cell).
- C. Bacterium, yeast, paramecium, chlorella. **Done 2026-12-01, waiting for the user's test.** All six specimens now
  open their cell. Bacterium (bacterium.tsx, a lactobacillus 3 µm long): capsule (electron only), cell wall, membrane,
  cytoplasm stained violet (light), circular chromosome free in the cytoplasm, 260 ribosomes; nothing lights in the
  compartments step. Yeast (yeast.tsx): wall, membrane, vacuole, nucleus, RER, Golgi, mitochondria, ribosomes, a bud.
  Paramecium (paramecium.tsx, 200 µm): slipper body, 900 beating cilia, oral groove + gullet, macronucleus (cut) and
  micronucleus, two contractile vacuoles filling and emptying, food vacuoles carried round, mitochondria (electron).
  Chlorella (chlorella.tsx): cellulose wall, cup-shaped chloroplast (lathe) with its pyrenoid (dark with iodine under the
  light microscope), nucleus in the cup, small vacuole, mitochondria, Golgi, ribosomes. Shared: `Layer` (surface + cut
  section), `useTints` (section colours per microscope and stain), `surfaceOutline` / `roundedRectOutline` in cut.tsx.
- D. Comparison (button). **Done 2026-12-01, waiting for the user's test.** "Compare" in the top bar (from Living
  beings, the animal cell, the plant cell, the bacterium; again: back out) opens the level `compare` (compare.tsx): the
  three cells side by side at about the same size (diagram, real sizes in their titles), each cut through its own centre
  (`CutOrigin` context in cut.tsx), with the microscope switch. Its table (ui/CompareTable.tsx, `Lesson.compare`): Common
  plan (membrane, cytoplasm, DNA, ribosomes: ✓✓✓) then Differences (nucleus, compartments, mitochondria, reticulum and
  Golgi, wall cellulose / not cellulose, chloroplasts, large vacuole, centrosome, capsule). A row lights its parts in every
  cell (view `marked`, pulsing in Pick.tsx); leaving the level clears it.
- E. DNA lesson «الوحدة البنيوية للـADN» (2AS · Unit 2), its own lesson, opened from the end of the cell lesson.
  Decided 2026-12-01 (one question at a time): experiments BOTH on the lesson's one timeline (program order: staining →
  ADNase and protease → burst bacterium → hydrolysis → Chargaff → Franklin → double helix → transgenesis) AND each
  replayable alone as its own bench; transgenesis = the giant mouse (rat growth-hormone gene injected into a fertilised
  mouse egg); Chargaff in a side window (table + bars for several species, A = T and G = C, A/G varies); Franklin's
  picture shown being made (beam through a DNA fibre, the X pattern builds, then the helix that explains it); pairs as
  coloured blocks in the helix (2 or 3 H-bond lines) AND a deeper atom-level Nucleotides level (reused from 3AS); a DNA
  calculations window to type into (% of a base, number of pairs, length at 0.34 nm per pair; the helix redrawn).
  Build: E1 lesson + Cells (Feulgen staining, ADNase) + Chromosome (protease) + burst bacterium; E2 hydrolysis,
  Chargaff window, Franklin, the double helix (+ Nucleotides level); E3 transgenesis + the experiment benches;
  E4 calculations window.
  **E1 done 2026-12-01, waiting for the user's test.** Lesson `dna-unity` (lessons/dna, second in the menu, the cell
  lesson's end button leads to it), 64 s so far: Staining 0–18 (Feulgen: the chromatin of an animal and a plant cell and
  the bacterium's chromosome turn red-violet), ADNase 18–32 (enzymes come in, the colour goes: what was coloured is DNA),
  Protease 32–48 (level Chromosome: two coiled chromatids with their proteins; the proteins go, the DNA thread comes loose
  in loops), Bacterium 48–64 (level Burst bacterium: the wall breaks in two, the closed DNA ring spreads out far beyond
  the cell; ≈ 1.5 mm for 1.2 µm). Levels: Cells (diagram) › Chromosome, › Burst bacterium.
  **E2 done 2026-12-01, waiting for the user's test.** Lesson now 140 s. Hydrolysis 64–86 (level DNA analysis: two chains
  of 12 nucleotides; partial hydrolysis cuts the links: nucleotides in four groups; total cuts each in three: piles of
  phosphoric acid 24, deoxyribose 24, A 7, T 7, G 5, C 5), Chargaff 86–100 (the piles + the side window: 6 species, %,
  A/T, G/C, (A+T)/(G+C), bars; `Lesson.panel` with `from`, ui/SidePanel.tsx, top-bar switch), Franklin 100–116 (level
  X-ray picture: tube, beam, DNA fibre, plate facing the camera; the spots build an X with arcs, then a helix beside it),
  Double helix 116–140 (level Double helix, Å: a flat ladder of 12 pairs twists into the helix, 10 pairs a turn, 2 nm wide,
  3.4 nm a turn, 5′/3′ antiparallel, A–T 2 H-bonds, G–C 3) › Nucleotides (atoms, from the 3AS chemistry). New engine:
  `Lesson.phaseLevel`: while playing, the view dives to the level of each new phase.
  **E3 done 2026-12-01, waiting for the user's test.** Lesson now 172 s. Transgenesis 140–172 (level Transgenesis,
  mouse.tsx, stylised rodents of our own): the rat, its DNA, restriction enzymes cut out the growth-hormone gene, carried
  into a micropipette; a fertilised mouse egg (two nuclei) held by a pipette, the gene injected into one nucleus; a control
  mouse and the transgenic one, which grows about twice as big. Benches (ui/Benches.tsx): an "Experiments" menu in the
  top bar lists `Lesson.experiments` (Feulgen, ADNase, protease, burst bacterium, hydrolysis, Franklin, transgenesis);
  picking one goes to its level and plays only its stretch (`clock.setRange`: seek and play stay inside, it stops at the
  end; the stretch is outlined on the timeline); a bar under the phase title names it, replays it, or goes back to the
  whole lesson.
  **E4 done 2026-12-01, waiting for the user's test.** "DNA calculations" window at the Double helix (calc.ts pure +
  tested, calcPanel.tsx): type the % of one base (A/T/G/C, 0–50, red when impossible), the number of pairs N, or the
  length L (nm); shown: % of the four bases, nucleotides 2N, how many of each base, hydrogen bonds 2 n(A–T) + 3 n(G–C),
  turns N/10, and the rules. While it is open the helix is drawn with that make-up (up to 40 pairs) and the camera backs
  off to frame it (`view.frame`, `homeZoom`). Engine: `Lesson.panels` (several side windows, each with its top-bar
  switch; closed ones remembered in `panelsShut`).
- then step 6 above (exam pictures + polish).

## 3AS — unit 2 «العلاقة بين بنية ووظيفة البروتين» (decided 2026-12-01)

Program (2020 progression, read from a teacher's unit file): proteins have varied 3D shapes set by the number, kind
and order of their amino acids; an amino acid = an amine (–NH₂) and an acid (–COOH) on carbon α + a side chain R (20
kinds: acidic, basic, neutral); amphoteric: its charge depends on the pH (cation / dipolar ion at pHi / anion),
electrophoresis separates them; the peptide bond CO–NH; the levels of structure (primary, secondary, tertiary,
quaternary); the bonds holding the shape (disulfide, ionic, hydrogen, hydrophobic) at precise places of the chain as the
genetic message sets them; RasTop models; insulin and glucagon compared.

Decided with the user (one question at a time):
1. Both proteins: **hemoglobin** the main one (its β chain = the β-globin of the protein synthesis lesson's HBB gene;
   2α + 2β, heme, carries O₂) and **insulin** (A 21 + B 30 amino acids, disulfide bridges; compared with glucagon).
2. **Electrophoresis as a bench you control**: gel tank, wells, + and − electrodes, buffer pH set by the user;
   amino acids or proteins move toward the anode or the cathode, or stay, by their charge; bands as in exam documents.
3. **A pH window**: a pH slider, the amino acid shown changing form (–NH₃⁺ / –COO⁻), its overall charge, its pHi; a
   table of pHi.
4. **Denaturation as an experiment**: heat (or a strong acid) breaks the bonds of the 3D shape one kind after another,
   the protein unfolds and loses its function; the sequence stays.
5. **Sickle cell, the whole chain of causes**: codon GAG → GUG (linked to the protein synthesis lesson's gene), Glu →
   Val at position 6 of β, hemoglobin S molecules sticking into fibres, the red cell bent into a sickle blocking a
   small vessel.
6. **Beads, then ribbons**: primary structure as beads with short names; secondary / tertiary as ribbons (α helices
   as spirals, β sheets as arrows, bonds marked); down to the atoms of a peptide bond and of side chains.

Build (the user tests each):
- U1. Lesson + levels (Proteins › Chain › Amino acids): shapes and functions, amino acids and their classes, the
  peptide bond, the levels of structure, the bonds, the quaternary structure; insulin beside hemoglobin.
  **Built 2026-12-01** (`lessons/structure/`): seq.ts (real HBB/HBA/insulin sequences, helices, classes), fold.ts
  (primary snake → secondary helices → tertiary up-and-down helix bundle, heme pocket; pure, tested), timing.ts (8
  phases, 142 s), proteins.tsx (hemoglobin's 4 chains apart/together, hemes, O₂; insulin A/B beads + S–S),
  chain.tsx (the β chain folding, H-bonds, ionic bonds, heme), molecules.tsx (general formula, Gly/Val/Ser/Glu/Lys by
  class, peptide bond with water leaving, trans N–H, a third joining), minis.tsx, index.ts (`protein-structure`).
  β sheets are not drawn (globins have none).
- U2. The pH window (amphoteric) and the electrophoresis bench.
  **Built 2026-12-01**: two phases put after the amino acids (program order): "charge" (42–60, the pH sweeps 1 → 13
  then back to the pHi) and "electrophoresis" (60–84, steps deposit / run / reveal); later phases moved by 42 s
  (lesson 184 s). ph.ts (pure, tested: pKa table of 9 amino acids, pHi from the pKa, the course's forms: cation below
  the pHi, dipolar ion at pHi ± 0.2, anion above; the other groups at their own pKa, so Lys +2 / Glu −2 at the ends;
  mobility = charge × √(75 / mass); the shared store: pH by hand or the lesson's, the amino acid shown, 4 lanes).
  molecules.tsx: the picked amino acid at the medium's pH (extra H on –NH₃⁺, H gone from –COO⁻, ± marks, pH and form
  words). gel.tsx: the bench (tank, buffer, gel, cathode − left / anode + right, generator 200 V, wells, pipette,
  ninhydrin spray, violet spots). phPanel.tsx: "pH and charge" window (slider, picker, formula, pH scale, pHi table,
  exam table: charge at pH 2 / 6 / 11) and "Electrophoresis" window (buffer pH, 4 wells, Run, which way each goes,
  exam table). Experiments menu: "An amino acid at different pH", "Electrophoresis of amino acids".
- U3. Denaturation, the sickle-cell chain of causes, insulin vs glucagon.
  **Built 2026-12-02**: three phases after "function" (lesson 282 s, 13 phases). "denature" (chain level: 37 → 70 °C,
  ionic then hydrogen bonds break, helices unwind, the chain opens into a loose coil (fold.ts `coil`), the heme falls
  out; then the names come back: same sequence, work lost). "sickle" with steps that name their own level (BiologyApp
  now follows `phaseLevel[step.id]` first): mutation.tsx (codons 1–8 of the HBB gene from the protein synthesis
  lesson, healthy vs sick, GAG → GTG / GUG, Glu → Val at 6), fibres.tsx (HbA stays apart; HbS without O₂ lines into a
  fibre by its valine patches), blood.tsx (capillaries with a narrow place: biconcave discs fold through, sickles jam
  and block), hbgel on the bench at pH 8.6 (healthy HbA, sick HbS, carrier both; HbS less far toward the anode;
  hemoglobin red, no ninhydrin). Bench runs keyed "aa" / "hb" (timing GEL_RUNS, own lanes and own hand-set pH each).
  "hormones": hormones.tsx (insulin globule, two chains + S–S; glucagon rod, 29 aa, real sequence; each docks into its
  own receptor on a liver cell membrane; blood sugar ↓ / ↑) + hormonePanel.tsx (comparison window + exam table).
  Experiments: denaturation by heat, electrophoresis of HbA and HbS.

## 3AS — unit 3 «النشاط الإنزيمي للبروتينات» (decided 2026-12-02)

Program (teacher's unit sheet «البطاقة الفنية رقم 3», 5 h): the enzyme's role through illnesses (lactase missing:
lactose intolerance; glucose-6-phosphatase missing: low blood sugar); enzyme activity shown by classic experiments
(germinating wheat seeds on starch agar + iodine) and by ExAO (glucose oxidase, oxygen probe: O₂ used when glucose is
added, again after a second dose: the enzyme is not used up; speed vs [glucose] levels off: saturation of the active
sites; fructose: nothing, specificity); RasTop models: active site (binding + catalytic amino acids), enzyme–substrate
complex, complementary shapes; kinds of action (breaking down, building up; glucose oxidase, catalase); effect of pH
(optimum 7: charges of the site's side chains) and of temperature (optimum 35 °C, slow at 10 °C, none at 60–70 °C:
the shape of the site lost), alike and different.

Decided with the user (one question at a time):
1. Both enzymes: **glucose oxidase** the main one (ExAO, site, specificity, pH, temperature), **amylase** for starch.
2. **The ExAO bench you control**: what to inject (glucose at a concentration, fructose, enzyme, a second dose), pH,
   temperature; the O₂ curve drawn live on the computer's screen.
3. **The enzyme as beads, then atoms in the active site** (binding and catalytic amino acids, glucose held).
4. Classic experiments: **wheat seeds on starch agar** (iodine, halo) and **the illnesses as the introduction**.
5. **A results window**: each run's initial speed collected; Vi against [glucose], pH or temperature drawn as in the
   course; curve and table to exams (filled or blank).
6. **Lock and key** as the course: glucose fits, fructose does not.

Build (the user tests each):
- N1. Lesson + levels: the illnesses (intro), the enzyme (folded chain, its pocket), the active site (atoms; glucose
  fits and is changed, fructose does not; the enzyme comes out unchanged), the wheat-seed experiment.
  **Built 2026-12-02** (`lessons/enzymes/`, lesson `enzymes`, 92 s): timing.ts (phases built from lengths: role,
  seeds, enzyme, site; `span`/`T` helpers so N2 can insert the ExAO phase after "seeds"), sugars.tsx (rings for sugars,
  `Rings` pool, glucose and fructose in atoms with real bond lengths), illness.tsx (intestine: lactase / lactose
  intolerance; liver: glucose-6-phosphatase / low blood sugar), seeds.tsx (two dishes, 48 h, iodine, halos round living
  seeds only), enzyme.tsx (glucose oxidase: chain inside a surface with a pocket; glucose after glucose, counter;
  fructose turned away), site.tsx (Arg, Asn, Glu, Tyr hold glucose's OH by H-bonds; two His + FAD take 2 H; O₂ → H₂O₂;
  fructose: no fit). Levels: Enzymes in the body (root) › Glucose oxidase › Active site; Wheat seeds.
- N2. The ExAO bench (beaker, stirrer, O₂ probe, syringes, screen with the live curve) and the results window.
  **Built 2026-12-02**: phase "exao" put after the seeds (lesson 142 s; the site's fructose step renamed "nofit"),
  steps o2 / again / speed / fructose = the course's experiments 1–4, time-lapsed runs of 240 s. exao.ts (pure,
  tested: O₂ 8 mg/L, Vmax 14 mg/L/min, Km 0.3 mmol/L, O₂-limited, pH factor peaked at 7, temperature factor peaked
  near 35 °C and nil above ~50 °C; injections at 30 s and 130 s; initial speed = O₂ used in 15 s), exaoState.ts (draft,
  the user's run replacing experiment 1 while the bench is on, results), chart.ts (O₂ and speed graphs on canvas: screen,
  window, paper), exaoScene.tsx (vessel, stirrer, probe, syringes, computer whose screen texture draws live),
  exaoPanel.tsx (bench + results windows; curve and table to exams). Benches now stop 0.05 s before their end.
- N3. pH and temperature at the active site (charges changed; the site's shape lost by heat), alike and different;
  exam pictures and polish.
  **Built 2026-12-02** (lesson 215 s, 7 phases): "ph" (phcurve on the bench: pH 4…10 series; phsite at the site:
  pH 7 held, pH 3 (Glu loses its charge, His gains one) and pH 10 (Tyr –O⁻) not held, back to 7 held: reversible) and
  "temp" (tcurve: 10…60 °C series; tsite: 10 °C slow but held, 60 °C the site's amino acids shake apart, cooled to
  35 °C still broken: irreversible; compare: comparePanel.tsx window + exam table). timing `siteCondition`,
  `runAt` over all bench steps; results add each series once run, the curve keeps the rows with one factor changed.
  Exam pictures checked (bench, illnesses, site); the site shows glucose in place when visited outside its phase.
