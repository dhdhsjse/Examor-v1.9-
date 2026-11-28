# Electricity Lab — full plan (2026-11-26)

3D bench decided after the prototype: clean and stylised look, both kits (school modules with banana
sockets + breadboard), free orbit camera. Route `/electricity`, code in `app/_electricity`, imports nothing
from exam making or the other Labs (merge into one "Examor Lab" later, only if asked).

## 1. What the program asks for

Sources: middle school — the ministry's 2016 program (منهاج العلوم الفيزيائية والتكنولوجيا، مرحلة التعليم
المتوسط) and 2017 yearly plans (المخططات السنوية), plus a teacher's 1AM lesson set that follows them. 3AS — the ministry's التدرجات السنوية, Sept 2022 (Sciences; Math / Tech-math).

| Year | Content (official) | Experiments / equipment named |
|---|---|---|
| 1AM | Simple circuit; conductors and insulators; short circuit; protecting the circuit; loop model of current | Batteries, lamps rated 2 V / 4.5 V / 12 V on 4.5 V and 9 V sources, switch, motor, LED; series and parallel; two-way switch (ذهاب-إياب); short circuit that ignites steel wool; insulating tape, fuses, circuit breaker; home installation plan |
| 2AM | Magnets, poles, magnetic / non-magnetic materials; permanent vs temporary magnet; magnetic field and its spectrum; Earth's field; field made by a current; coil → electromagnet; magnet acting on a wire carrying current; principle of the DC motor | Magnets, compass needles, iron filings, coil, nail, build and run a motor |
| 3AM | Energy and power (energy chain, power rating, electricity bill); DC circuit: direction of current, intensity and the law of intensities, voltage and the law of voltages, EMF of a generator, resistance, measuring an ohmic conductor | Ammeter, voltmeter, multimeter, ceramic resistors, rheostat, stabilised DC supply, LED / motor / compass to show direction |
| 4AM | Electrification (friction, contact, influence), charges, atom model, conservation of charge; AC: producing it (magnet turning in front of a coil), its characteristics on the oscilloscope, measuring it; safety: mains socket (phase, neutral, earth), finding the phase, fuse, breaker, short circuit, overcurrent, earthing, danger to people | Electrostatics kit, electroscope, oscilloscope, multimeter, phase tester, fuse, breaker |
| 1AS | To confirm before phase 7 (probably no electricity unit) | |
| 2AS | Electricity domain; unit 07 "electromagnetic interactions" confirmed: Laplace force (two-rail experiment), moving frame, loudspeaker, motor, generator and microphone (reverse effect). Units on energy in a circuit (P = UI, Joule, generator U = E − rI, receiver) and the magnetic field: to confirm before phase 7 | U magnet, 12 V supply, copper rails and rod, teslameter, rheostat, switch |
| 3AS | Confirmed (progressions Sept 2022, all streams). Unit 3 "دراسة ظواهر كهربائية": capacitor (symbol, charge/discharge, capacitors in series/parallel, finding C), RC dipole (lab: charge/discharge circuit, factors on τ, differential equation, stored energy), RL dipole (lab: coil + ohmic conductor, current rising to a constant and falling to zero, L, τ, energy). Unit 7 "التطورات المهتزة": free oscillations of an electrical system (capacitor discharging into a coil, RLC, damping) with lab work, and maintained oscillations (damping compensated) | Capacitor, coil, ohmic conductors, curves uc(t), ur(t), i(t), oscilloscope or data logger, simulation (TICE) |

## 2. The lab's parts (screens)

1. **Home**: pick a level (1AM … 3AS) → that level's ready benches + Free bench + My benches.
2. **Bench (3D)**: the table, parts, cables; free orbit; Low/High quality.
3. **Schematic panel (2D)**, two uses (decided: both):
   - **Auto**: the bench's circuit drawn with standard symbols, always in sync (series/parallel layout),
     symbols can be dragged to tidy.
   - **Draw it yourself**: the student draws the schematic from a symbol palette; the app says whether it
     matches the circuit on the bench (same connections), and can also go the other way (a drawn schematic
     to build on the bench).
4. **Instruments close-up**: click a meter or the oscilloscope → it fills the view, dial and knobs usable.
5. **Data drawer**: table of measurements (add a point from the meters), graph, fit line, exports.
6. **No guided mode** (decided): no steps, no instructions. Each lesson's experiment is a **ready bench**
   (parts laid out, maybe already wired) that the student or teacher opens and uses freely.
7. **Scenes** beside the table bench: a **house wall** (panel, sockets, two-way lamp circuit, appliances, a
   person) and a **magnetism table** (magnets, filings, compass, rails).

## 3. Parts catalogue (data-driven: one definition = 3D model + sockets + electrical model + symbol)

- **Sources**: 4.5 V flat battery, 1.5 V cell, 9 V battery, stabilised DC supply (0–12 V, current limit),
  low-voltage AC supply (6 V~ 50 Hz), signal generator (sine/square/triangle, f, amplitude, offset), mains
  socket 230 V (house scene only).
- **Receivers**: lamps 2 / 3.5 / 4.5 / 6 / 12 V, LEDs (colours), diode, DC motor (with fan), buzzer,
  resistors (colour code, power rating), rheostat, potentiometer, capacitor, coil (with iron core), loudspeaker.
- **Control & protection**: simple switch, push button, two-way switch, knife switch, fuse holder + fuses,
  circuit breaker, differential breaker.
- **Materials tester**: copper, iron nail, aluminium foil, pencil lead, plastic, wood, glass, rubber, salt
  water, steel wool.
- **Instruments**: analog ammeter / voltmeter (needle, ranges), digital multimeter (V / A / mA / Ω, DC / AC,
  COM–A–mA–VΩ sockets, internal fuse), oscilloscope (2 channels, time/div, V/div, coupling), teslameter,
  compass, phase-tester screwdriver, data logger with voltage/current sensors (3AS).
- **Magnetism**: bar and U magnets, iron filings, compass needles, wire for Oersted, coil/solenoid, nail
  electromagnet, two-rail Laplace set, motor model, magnet + coil generator.
- **Electrostatics**: glass and plastic rods, wool and silk cloths, electroscope, paper bits, pith ball.
- **Breadboard**: free placement of resistors, LEDs, diodes, capacitors, push buttons, jumpers.

## 4. Engine

- **Circuit**: netlist from sockets and cables (done) → modified nodal analysis stepped in time
  (backward Euler / trapezoid) for capacitors, coils and AC; Newton iterations for diodes, LEDs and the
  lamp filament (resistance grows when hot, so a lamp is not ohmic — a 3AM point).
- **Instruments are circuit elements**: ammeter = tiny resistance, voltmeter = huge one. Misuse behaves as in
  real life: ammeter across a battery blows its fuse, voltmeter in series turns the lamp off, wrong range
  shows "1." (over-range), reversed needle on an analog meter.
- **Realistic faults**: lamp burns out above its rating, resistor overheats and smokes above its power,
  fuse melts (I²t), breaker trips, differential breaker trips on a 30 mA leak, steel wool glows on a short.
- **Magnetism**: field of magnets (dipoles), wires and coils (Biot–Savart), compass needles turn, filings
  draw the spectrum, Laplace force moves the rod, motor turns with back-EMF.
- **Electrostatics**: simple charge transfer model (rub, touch, influence), electroscope leaves.
- **Time**: play / pause / slow motion; RLC at kHz shown slowed down; oscilloscope shows real time.

## 5. Measurements and exam

- Readings table filled from the meters, graphs (U = f(I), uc(t), i(t)), fit line (slope = R),
  τ by tangent and by 63 %, period / frequency / max value on the oscilloscope with cursors.
- Exports to the exam library: schematic (SVG), 3D "photo" on white, graph, table; a student version with
  readings hidden.
- Benches saved like the chemistry lab: My benches + one ready bench per lesson experiment.

## 6. Build order (each phase ships its parts, its engine pieces and its ready benches, and is tested)

1. **Foundations**: part registry, save/load, undo/redo, panel layout, schematic panel (auto + draw).
   All interface text in English, kept in one strings file so translation is easy later.
   **Done 2026-11-26.** catalog/parts.ts (one definition per part: plate/sockets or legs, settings, elements,
   overload, glow, symbol); core/ (doc, geometry, solver, netlist + circuit check, store with undo/redo, files,
   library = autosave + My benches + Save/Open); view3d/ (bench, parts, cables); schematic/ (symbols, auto layout,
   panel with Auto and Draw + Check); ui/ (top bar, library, inspector, My benches); strings.ts. Resistor and LED are
   now real breadboard parts (slide along holes, turn round, value/colour). Lamp ratings 2 / 4.5 / 6 / 12 V.
   Not yet: building the bench from a drawn schematic (the other way round), exam exports.
2. **1AM circuits**: lamps with ratings, switches (incl. two-way), motor, LED, materials tester, short circuit
   with steel wool, fuse; 1AM ready benches.
   **Done 2026-11-26.** New parts: 9 V battery, motor (fan turns, reverses with polarity), LED module (resistor
   inside), two-way switch (3 sockets), fuse (melts: 250 ms well above its rating, 2 s a little above), circuit breaker
   (trips, switched on again by hand), material tester (10 materials), steel wool (glows, burns after 1.8 s).
   Symbols can have any number of terminals (schematic/symbolDefs.ts: places + allowed swaps). Auto schematic turns
   symbols round when that shortens their lines. 7 ready benches for 1AM (File → Ready benches…). Schematic check
   stays strict (decided).
3. **3AM measurement**: DC supply, multimeter, analog meters, resistors, rheostat, laws of I and U, Ohm,
   power and energy; 3AM ready benches.
   **Done 2026-11-26.** Solver: lab supply (fixed voltage / fixed current at its limit), current sources, resistances
   that depend on their current (lamp filament: not ohmic). Parts (catalog/instruments.ts): DC supply 0–12 V with current
   limit, digital multimeter (COM/VΩ/mA/10A, 13 dial positions, 3½ digits, "1." over range, internal 250 mA fuse),
   analog ammeter and voltmeter (needle, ranges), ceramic resistor modules, rheostat (drag its slider). Multimeter's
   symbol follows its dial (voltmeter / ammeter / ohmmeter). Data drawer: Record → table → graph with fitted line and
   slope. "Look closer" flies the camera to an instrument. Sockets win over cables passing in front of them.
   9 ready benches for 3AM. Not done: energy / electricity bill (comes with the house wall, phase 4).
4. **House wall** (1AM plan + 4AM safety): panel, earth, appliances, person, phase tester.
   **Done 2026-11-26.** catalog/house.ts: the whole installation is one part with a fixed circuit (mains 230 V with
   the neutral earthed, energy meter, 30 mA differential breaker, lights 10 A and sockets 16 A breakers or fuses,
   lamp + switch on the phase or the neutral, two sockets with appliances, the house earth, a person with three kinds
   of footing, a phase tester). Faults are settings (insulation fault, earth wire cut, damaged cord). Trips: breakers /
   fuses on overload and short circuit, the differential breaker on a leak (PartDef.trips). Energy meter counts kWh
   (1 s = 1 h) and the cost. view3d/House3D.tsx draws the wall; the switch, breakers and appliances are clicked.
   6 ready benches (1AM home, 3AM energy and bill, 4AM phase, switch on neutral, overload/short circuit, earthing).
   Not done: a house plan in the schematic panel.
5. **Magnetism** (2AM, 2AS): magnets, filings, compass, Oersted, electromagnet, Laplace rails, motor,
   loudspeaker, teslameter.
   **Done 2026-11-26.** core/field.ts: field engine (poles, finite wires by Biot–Savart, coils: uniform inside +
   poles outside, iron core ×40, uniform box for the rails' magnet, the Earth towards −z). catalog/magnets.ts: bar
   and U magnets, compass (needle follows the field), iron-filings sheet (filings along the field), small objects
   (magnetic ones slide to a pole), straight wire on posts (Oersted), coil 200/500/1000 turns with or without an
   iron core, teslameter (probe tip), Laplace rails (F = B·I·L, the rod rolls; click it to put it back),
   loudspeaker (cone moves with the current). Parts without a plate ("bare"); plain conductors drawn as wires in the
   schematic; coil and loudspeaker symbols. North marked on the mat. 10 ready benches (7 for 2AM, 3 for 2AS).
   Not done: the reverse effect (generator, microphone) — it comes with induction in phase 6.
6. **AC and electrostatics** (4AM): magnet + coil generator, AC supply, oscilloscope, AC on the multimeter;
   rods, cloths, electroscope.
   **Done 2026-11-26.** Solver takes a time; "VAC" sources. core/ac.ts analyses a period (48 instants): average
   (DC meters, needles, field), effective values and average power (AC meters, glow, failures), oscilloscope traces
   over its window; slow AC (< 5 Hz) runs live (lamps flicker, LEDs blink, needles swing). Parts: AC supply
   (3/6/12 V~, 1–100 Hz), alternator (0.6 V peak per turn/s, up to 10 turns/s), 2-channel oscilloscope (time/div,
   volts/div), multimeter V~/A~. Static electricity (core/charges.ts): glass/plastic rods (on the table, on a pivot or
   held in the hand), rub / touch with hand, electroscope (contact shares charge, influence spreads the leaves),
   paper bits, rods on a pivot attract or repel. 7 ready benches for 4AM.
7. **2AS energy** — reshaped 2026-11-26 after reading the current 2AS progression (teacher's copy of the
   experimental-sciences progression; the official PDF could not be fetched): 2AS electricity is only the magnetic
   field and the Laplace force (phase 5); energy in circuits is in its energy units — the electrical transfer in
   energy chains (unit 1) and the Joule effect Q = R·I²·Δt (unit 4). The generator characteristic U = E − rI,
   receivers and efficiency are not in it (older program). 1AS (official progression, Sept 2018/2019): no
   electricity unit; Coulomb's law qualitatively in unit 7 (cohesion of matter).
   **Done 2026-11-26.** Bench clock (core/clock.ts: start/pause, ×1/×10/×60, reset; timed state not saved),
   calorimeter (water 100–400 g, resistor 5–22 Ω, thermometer; losses to the room), motor lifting a load (about
   15 % efficient: We = U·I·Δt in, Ep = m·g·h out), data rows keep the bench time, auto-record every 10/30/60 s,
   graph axis starts near the values when they are far from zero. Ready benches: 2AS Joule effect, 2AS energy
   chain, 1AS Coulomb's law. Ready-bench levels sorted 1AM → 3AS.
8. **3AS**: capacitor, coil, signal generator, 2-channel oscilloscope, data logger; RC, RL, free and
   maintained RLC oscillations.
   **Done 2026-11-26.** Solver: capacitors and coils with trapezoidal companions, each step started from the circuit
   as it really is (switch flips handled); between steps the bench shows the circuit in its present state
   (capacitor = its voltage, coil = its current). Clock speeds ×0.001 … ×60; up to 400 steps a frame. Parts
   (catalog/rlc.ts): capacitor 10 µF – 4.7 mF, inductor 0.1/0.5/1 H with r 2/10/20 Ω, signal generator (square 0/E,
   square ±E, sine, triangle, 0.5 Hz – 1 kHz, 1–10 V), maintaining device −R. Oscilloscope scrolls on these benches
   (history recorded while the clock runs); the data drawer is the data logger (auto-record down to 0.01 s).
   Inspector: U, I, q, ½CU², ½LI². 5 ready benches (RC with a switch, RC with GBF and scope, RL, free RLC,
   maintained RLC). Checked: τ, 63 %, e^(−t/τ), L/(R+r), 2π√(LC), −R = r keeps the amplitude.
9. **Exam exports and polish** across all levels.
   **Done 2026-11-26.** app/_labkit/examLibrary.ts (shared with the chemistry lab: writes the exam editor's "My images" —
   library/my-items.json on desktop, IndexedDB "examBuilder" in a browser; subject Physics, level college/lycee from
   the bench's level). File menu → Export: schematic, bench photo, bench photo with readings hidden (displays blank,
   needles at rest, scope empty) to the exam images; schematic / photo to a PNG file. Data drawer: graph → exam,
   table → exam, copy table (tab-separated). Photos leave the current dots out; letters inside symbols stay upright.
   Parts library search.
10. **Arabic and French** (decided: English first, the two translations only after the whole lab is done).
   **Done 2026-11-26.** The language is the exam app's ("examBuilder.uiLang"), read on mount and again on focus or
   storage events; the whole view is drawn again when it changes (key on the root). strings.ts holds EN/FR/AR (S is
   swapped in place); i18n/catalog.ts translates the 193 catalogue texts (part names, settings, options, materials,
   appliances, ready benches, symbols, 3D labels) keyed by the English text, read through L(). Arabic as in the exam
   app: html lang="ar", layout not mirrored, words right to left; quantities ("4.5 V", "0–12 V") kept in order in an
   isolate. Test: every catalogue and interface text has fr and ar.

## 7. Decisions

- 2026-11-26: 3D bench; clean and stylised; both kits; free orbit.
- 2026-11-26: no steps or guides anywhere (ready benches only).
- 2026-11-26: English first; Arabic and French after the whole lab is finished.
- 2026-11-26: schematic both automatic and "draw it yourself".
- 2026-11-26: the lab follows the exam app's language (no language menu of its own).
- 2026-11-26: 3AS confirmed from the official progressions; 1AS confirmed (official); 2AS from a teacher's copy of the progression (official PDF not reachable).

Still open: Arduino / robot projects (outside the program): later or never.

## Study of parts (2026-11-27)

A screen beside the bench (toolbar **Study**, or **Study** on a part in the Inspector) where one part floats in 3D,
alone, to see how it is made and how it works. Code in `study/`.

Decided with the user: light and clean scene (follows the dark look like the bench), parts stylised like the bench,
a **short** summary on the side (what it is, symbol, formulas, unit, uses, this model), 3AS parts first.

- Four views for every part: **Outside**, **Cut open** (the front-right quarter taken away, cut faces filled),
  **Exploded** (pieces pulled apart, each named), **X-ray** (casings see-through).
- The model and the values can be changed; the 3D part follows (size, printing on the case).

| Phase | Content | State |
|---|---|---|
| 1 | Study screen, the 4 views, labels, summary, links from the toolbar and the Inspector; the **capacitor**: plane (S, d, insulator → C = ε0·εr·S/d), ceramic (code 104), electrolytic (rolled foils, oxide, polarity), film (stacked metal-coated film) | done |
| 2 | The capacitor working: charge and discharge in a small circuit (generator, R, switch), electrons moving, +q/−q on the plates, field between them, uc(t) and i(t) with τ = RC, energy ½CU² | done |
| 3 | The coil: solenoid (N, ℓ, r, core → L = μ0·μr·N²·S/ℓ), lab coil (laminated core in/out), ferrite (code); RL circuit K 1 rise / 2 fall / open = spark; electrons round the turns, field lines, N and S | done |
| 4 | Resistor (carbon / metal film with bands, wirewound; heats past its rating), lamp (screw bulb, halogen; filament T from the power balance, burns at 2.2 × P like the bench), diode (PN junction made large with carriers and depletion zone, 1N4007, LED); DC card with I(U) and the working point | done |
| 5 | Cell (Daniell with ions, zinc–carbon AA, flat 4.5 V; U = E − r·I on a load, U(I)), DC motor (school model with Laplace forces, small 130 motor; back e.m.f., start current, held shaft, speed and current curves), loudspeaker and microphone (cone moved by the current, sound waves, induced voltage, tone played) | done |
| 6 | Fuse (glass, ceramic with sand, car blade; the wire heats with I², glows, melts; time–current curve), breaker (MCB: bimetal thermal trip, coil and plunger magnetic trip, arc chute, trip curve; RCD 30 mA: toroid, leak, test button), switches (knife, push button, two-way with a staircase circuit) | done |
| 7 | Export menu in the Study screen: picture with names, with numbers (+ key table), without labels → exam images (white, cropped, labels drawn in the language in use); circuit card's graph → exam images; picture to a file | done |
