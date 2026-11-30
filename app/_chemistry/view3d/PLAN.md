# Chemistry Lab in 3D — the plan

Decided with the user (2026-11-28): a 3D lab **and** the 2D lab (the drawing) kept; **one row** along the table
(the bench model keeps x and height; depth is worked out, never stored); **clean and stylised** like the Electricity Lab;
built **in phases**, each one tested by the user before the next. The chemistry engine (core/) is not rewritten: the 3D
view reads the same store. The prototype (one titration) was done first.

The 3D lab and the 2D lab are **separate pages** (/chemistry/3d and /chemistry), chosen in a window from the Labs hub
like the Electricity Lab; one code (ui/mode.ts), each keeps its own bench, View → "Open this bench in the 2D/3D lab".

The user's rule for the whole build: **the physics must hold** — pieces never cross each other, things rest on what is
under them, nothing floats or sinks into the table, and the 2D and 3D views always agree.

| Phase | What | Done when |
|---|---|---|
| 1 ✅ | **Physics of solid bodies.** Every piece gets real 3D bodies in mm (core/bodies.ts): glassware as rings from its inner profile (hollow: what is inside it does not touch it), stands, clamps, devices as boxes. Depth worked out (core/depth.ts): things lying down in lanes in front, probes and electrodes sharing a beaker spread round it and kept off the stir bar. A clash test (core/collide.ts) and one rule in the store: whatever is let go, added, pasted, slid on a rod or turned round lands at the nearest place where it crosses nothing, or goes back where it was. The landing mark shows it (red: no room). | Every ready bench (assembled and equipment) is clash-free; tests for burette over a flask, clamps on one rod, probes in one beaker, bottles under a clamp arm, lying lanes; the 3D view uses the depths. |
| 2 ✅ | **Every piece modelled**, matching its bodies: test tubes + rack, funnel, separating funnel, pipettes, condenser, distillation set-up, round flask on its ring, boats, holder, rod, wash bottle, jars, stoppers with holes, trough, gas syringe, balance, water/ice bath, mantle, burner, tripod, meters, supply, electrodes, salt bridge, pH paper, splint, wire loop, conductance cell, pressure sensor, migration strip. | No grey blocks left; each piece checked close up. |
| 3 ✅ | **Liquids in depth**: meniscus, two layers and the emulsion, mixing plume, colour turning, precipitate settling, solids and grains, tubes upside down in the trough with their gas. | Each liquid effect of the diagram has its 3D form. |
| 4 ✅ | **Pouring and transfers**: the bottle tilting over the target, a curved stream, ripples and splashes, pipette filling and emptying, wash bottle, spatula and solids, overflow and spills on the table. | A dilution and a weighing done start to finish in 3D. |
| 5 ✅ | **Connections**: delivery tubes (curves that go round bodies), sensor cables, electric wires, stopper holes. | Gas collection and the Daniell cell wired in 3D. |
| 6 ✅ | **Heat, gas and fire**: hot plate and mantle glow, bath water and ice, steam, bubbles, boiling, condensation in condensers, burner flame, splint flame / ember / pop, stopper flying off, syringe plunger, limewater clouding. | Reflux, distillation and gas tests look right. |
| 7 ✅ | **Instruments up close**: logger screen, meters (needle / LCD), balance display, thermometer column, pH paper colour, flame-test colours. | Every reading can be read on the piece itself. |
| 8 ✅ | **Camera and reading**: focus from 6 sides like the Electricity Lab, reading a meniscus at eye level, keyboard. | A burette and a cylinder read like in class. |
| 9 ✅ | **Photos, exports, polish**: bench photo to the exam library, Low quality for weak school PCs, performance, French/Arabic checks. | Both languages, both themes, a weak-PC run. |
