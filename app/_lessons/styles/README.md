# Lesson styles

How lessons **look**, per subject. Each subject has a folder; in it, a `README.md` with what all its lessons share, and one file per
**style** (a look for a kind of scene: a history map, a chalkboard proof, a lab bench…). Written down once, so every lesson comes out
the same way, whoever makes it and whenever.

What a lesson file can contain (the same for every subject) is in [`../README.md`](../README.md), and for map scenes
[`../maps.md`](../maps.md). These files say **which** of it to use, and **how**.

```
styles/
  README.md          this page: the subjects, the templates, how to keep styles steady
  history/
    README.md        what every history lesson shares, and its list of styles
    atlas.md         one style
  <subject>/         made with the subject's first lesson
```

## The subjects

| Subject (`"subject"` in the lesson) | Folder | Styles |
|---|---|---|
| `history` | [`history/`](history/README.md) | atlas (built); diorama (first test); war, relief, documents (planned) |
| `geography` | — | not written yet |
| `math` | — | not written yet |

A lesson's `subject` says which folder applies. Each scene uses one style of that subject; the lesson's outline names it. A lesson
with no subject ("Other") follows the closest subject; its outline says which.

## Starting a subject, or a new style

1. **Find references.** A few real videos or lessons of the kind we want, kept locally in `lesson-refs/topics/<subject>/` (not in
   git). Study them frame by frame (contact sheets of stills).
2. **Write the files** from the templates below: a new subject gets its folder and `README.md`; every look gets its style file.
   Turn what the references show (mood, colours, motion, pacing) into rules we can follow with the player's scenes.
3. **Build one sample scene** in that style, compare it with the references, show it to the user.
4. **Fix the files** with what the review taught (as rules, see below), then make lessons.

A look the player can't draw yet still gets its style file, marked "not built" in the subject's list, with what the player needs.

## Template: a subject's `README.md`

What every lesson of the subject shares, whatever style its scenes use.

```markdown
# <Subject> lessons

What every <subject> lesson shares. Each style's own look is in its file. Lesson file: ../../README.md.
References: lesson-refs/topics/<subject>/ (inspiration, not templates: never copy logos, branding, artwork or layouts).

## The feel in one line
## Styles             table: style file, what it is for, built or not
## Rules              numbered, the ones that matter most, each checkable on a screenshot
## 1. Scenes          which scene types the subject uses, for what, in what order; how a lesson opens and ends; checkpoints
## 2. Text            captions, titles, cards: tone and length
## 3. People and pictures   who or what appears, where pictures come from (public domain, checked)
## 4. Sound           when there are sounds, what kind, music
## 5. Writing tips    timing, outlines, reference lessons
## Not built yet      looks or features the player cannot do yet
```

## Template: a style file

Only what is particular to this look; the subject's shared rules are not repeated.

```markdown
# <Subject> — <style>

What the style is and which scenes use it. Read the subject's README.md first. Built example: <lesson file and scenes>.

## The feel in one line
## Rules              numbered, checkable on a screenshot
## 1. Scenes          which scene types, how long, how they join
## 2. Picture         background, colours, the map look if any
## 3. Motion          camera or movement, rhythm, transitions, reveals
## 4. Text            text particular to this look (labels, cards…)
## 5. Writing tips    which fields and values, typical timings, how to make its assets
## Not built yet      what this look still needs from the player
```

## Keeping styles steady

- **Write rules, not history.** When a review rejects something, add the rule it teaches ("No flat colour shapes on a plain sea") to
  the right section; don't log review rounds. These files are read before making a lesson, not as a diary.
- **Every rule checkable.** "Something new every 1–2 s" can be checked; "make it dynamic" cannot.
- **One home per fact.** What a field does: `../README.md` or `../maps.md`. What a whole subject shares: its `README.md`. What one
  look does: its style file. Never copy a rule into two places; link instead.
- **Keep "Not built yet" current:** when the player gains something, move it into the style's sections and mark the style built.
