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
6. **Exam pictures + polish.** Export a picture (numbered labels + key), speed on weak computers.
