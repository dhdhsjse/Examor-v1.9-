# History lessons

What every history lesson shares, whatever style its scenes use. Each style's own look is in its file (table below). How to write
the lesson file: [`../../README.md`](../../README.md); map scenes: [`../../maps.md`](../../maps.md).

References: `lesson-refs/topics/history/` (local only, not in git). Inspiration, not templates: take the mood, colours, motion and
pacing; never copy logos, branding, artwork or layouts frame for frame. Every visual we ship is drawn in code by us,
public-domain art, or art we are allowed to use (portraits: see section 3). The lemo-opuscar skill guides motion and style: read its relevant styles before designing a scene
(its style texts are never copied into this project).

## The feel in one line

A living atlas: the camera never stops moving, the map is always the stage, and something new appears every second or so.

## Styles

| Style | For | State |
|---|---|---|
| [`atlas.md`](atlas.md) | the map: overviews, who rules what, alliances, spreading power | built (Cold War) |
| `war.md` | battles and troop movements, close up | not built |
| `relief.md` | when geography matters: mountains, passes, rivers | not built |
| `documents.md` | old documents, engravings, battle paintings between map moments | not built |
| [`diorama.md`](diorama.md) | 3D cities, and the map → model move | first test (`3d-test.json`) |

A style that is "not built" needs work in the player first (see "Not built yet").

## Rules

1. **Colour = side.** Each side has one strong colour for the whole lesson, in every style: blue `#3f7fe0` and red `#d8392f` for the
   two main sides when there are two; then yellow, green, purple. Gold `#d9a441` is the player's accent (kickers, the progress bar),
   not a side.
2. **Quiet captions:** one or two short lines; the word being read brightens a little; no box.
3. **Real people:** an illustrated portrait (vector painting, paper cut-out, engraving or a similar look), never a silhouette in a
   finished lesson.
4. **Sounds are few, real (CC0), and approved by ear** by the user.
5. **No hard cuts:** every change of scene moves (0.6–1.2 s).

## 1. Scenes

- **Map** scenes carry the lesson (style: [`atlas.md`](atlas.md)); most of a history lesson is map scenes joined into one
  continuous camera journey.
- **Title** opens the lesson and each chapter (kicker: the period or chapter; title: the subject).
- **Compare** for two sides, two leaders, two systems, what is said and what is meant.
- **Timeline** to sum up a chapter's dates.
- **Checkpoint** after each chapter (every 3–5 scenes), one question about what was just shown, three short options, with
  `replay` pointing at the scene that answers it.
- A typical lesson: title → map scenes (a chapter) → compare or timeline → checkpoint → next chapter… → a final map or timeline.

## 2. Text

- **Captions:** small, one or two short lines. Write them as the narration, plain and short.
- **Titles:** a few words; the kicker gives the period (`"1945 – 1991"`) or the chapter.
- **Cards and kickers:** the kicker is the date and place (`"1946 · Fulton"`), the title a few words, the text one line or a short
  quote.

## 3. People and pictures

A person appears in a `compare` column with a portrait. Preferred: an illustrated portrait in a vector-painting, paper cut-out
or engraving look (or a similar drawn look), not a photo; it doesn't have to be public domain. One look for all the people of a
lesson, graded to the lesson's look, with a nameplate (name and role) in their side's colour. Note each picture's source in the
lesson's outline.

## 4. Sound

- Few sounds, only on key moments (a year appearing, a big camera move, an explosion), never on every label.
- Real recordings, CC0 only (e.g. Openverse filtered to CC0), 2–3 variations so nothing repeats. The user listens and approves them;
  generated sounds were rejected as wrong-sounding.
- Calm, steady background music (about 110–120 BPM), low under the voice.

## 5. Writing tips

- **Timing:** write the caption, say it aloud, and place each event on the word that names it.
- **Outline first:** name each scene's style in the outline (`m-1945 — map, atlas — …`).
- Reference lessons: `public/lesson-files/cold-war.json` (the full style), `rashidun.json` (an older, simpler parchment map).

## Not built yet

- **War:** warm parchment or dark-green relief close up, roads and woods, units as small coloured blocks moving along paths, flag
  markers, a small clock or date badge; fire and smoke on cities.
- **Relief:** pale grey relief, almost white; the one country in focus in strong colour with a thin outline, the rest faded.
- **Documents:** sepia paper, a burnt vignette, period engravings; people and ideas in oval medallions with a thin ink arrow to whom
  they belong; smoke or dust wipes between pictures; a battle painting with a slow push in and drifting smoke.
- **Portraits** sliding in over the map (today a person appears only in a compare column).
