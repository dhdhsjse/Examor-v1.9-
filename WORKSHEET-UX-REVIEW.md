# Worksheet consistency review

Date: 2026-11-06

⚠️ DEGRADED: single-context, source-based review. Approval for independent sub-agents was not received. Browser launch was rejected by automatic approval review, and the Impeccable detector could not load its uninstalled engine.

Scope: the editable exam worksheet, its questions and content blocks, the associated properties and answer controls, and print preview. The correction-sheet workflow was inspected where it affects these elements. This is an analysis; application source was not changed.

The editor has a coherent foundation: question families share layout helpers, app language and paper language are explicitly separate, and undo, autosave, and correction-sheet reconciliation exist. The main inconsistencies are between what a page appears to do and what its controls actually change, and between the editing and printing treatment of the same content.

## Priority findings

### 1. P1 — Print checks can incorrectly confirm that every question has an answer

`app/_components/export/ExportPreview.tsx:133` checks missing open-question answers and fill-in-the-blank answers, then reports “Every question has its answer for the correction sheet.” It does not check multiple-choice selections, missing corrections for false statements when justification is required, or empty matching, ordering, and classification items.

Reproduction: create a multiple-answer MCQ and deselect every correct option. With no open or blank questions, the existing check still satisfies the condition for the positive message. A code probe reproduced an empty `mcqAnswers()` result alongside that condition evaluating to true. This branch applies when a separate correction sheet has not yet been made; the separate-sheet branch checks marks and links instead.

User impact: teachers can trust a positive print check while their answer key is incomplete. Newly created single-answer MCQs also start with the first option marked correct (`app/_lib/blocks.ts:240`), so a selected default is not evidence that a teacher reviewed it.

Recommendation: validate every question family, including required corrections and nonempty content. Distinguish a default answer from a reviewed answer, or qualify the message to describe only the checks actually performed.

### 2. P1 — Empty-question hints can extend beyond the block's measured bounds

`app/_components/canvas/BlockNode.tsx:73` renders `withHints()` for empty fields. However, `app/_lib/blocks.ts:411` measures the actual empty content, and `screenHeights()` at line 418 only accounts for specific open-question and classification hints. MCQ, true/false, blank, matching, and ordering hints can wrap into more lines than their reserved height.

Reproduction: narrow an empty question to 180 page pixels. Using the project's non-browser text measurement fallback, a matching block measured 161 pixels while its hinted content needed 544 pixels; its screen height remained 161. An MCQ measured 147 versus 168 pixels with hints. Exact browser measurements will differ, but the mismatch in which content is measured is confirmed.

The transformer also allows widths down to 40 pixels (`app/_components/canvas/ExamCanvas.tsx:893`), while true/false uses a fixed 150-pixel choice column (`app/_lib/blockLayout.ts:45`). Very narrow true/false blocks can therefore leave no usable width for the statement.

User impact: hints can run into neighboring blocks, and selection handles and the answer bar can be placed above the actual end of the visible question.

Recommendation: measure the same hinted content used for screen rendering; keep export measurements based on actual content. Add minimum widths appropriate to each question family, or let its internal columns respond to available width.

### 3. P1 — Classification answers can lose content in the printed correction sheet

`app/_components/canvas/blocks/MoreQuestionViews.tsx:90` renders classification answers with `OneLine` after applying `plainText()`. `OneLine` uses `wrap="none"` and ellipsis (`app/_components/canvas/blocks/shared.tsx:226`). The classification row height depends on font line spacing rather than the wrapped answer (`app/_lib/blockLayout.ts:394`).

Reproduction: use a classification question with two categories and a long phrase as one answer. At a block width of 210 pixels, the probe found only 83 pixels available for each answer. Its answer renderer is explicitly single-line. The word bank and ordinary tables use wrapped rich text, making this treatment inconsistent within the worksheet.

User impact: the answer can appear in full in its editing field or word bank but be shortened in the correction output. Styling in the answer is also discarded.

Recommendation: wrap classification answers with the shared rich-text renderer and measure each row from its tallest answer. Essential answer content should not be ellipsized in print.

### 4. P1 — Student-view answer markers change the key without showing their selected state

`app/_components/canvas/BlockNode.tsx:279` installs answer-changing click targets in every interactive view. MCQ and true/false markers only display their checked state in `mode === "key"` (`app/_components/canvas/blocks/QuestionViews.tsx:45` and line 99).

Reproduction: click an MCQ circle while viewing the exam. The correct answer changes, but the circle remains visually empty. The state is visible in the answer bar or properties, rather than at the click location; folding the answer bar or hiding the properties makes the mismatch especially confusing.

User impact: a teacher may mistake the marker for a selection control, repeat a click because nothing appears to happen, or accidentally change the answer key.

Recommendation: make answer-setting an explicit action or editing state. If markers remain interactive in student view, show a temporary authoring indicator and clearly label that it affects the answer key without printing the indicator.

### 5. P2 — The same question field uses different Enter behavior on the page and in properties

`QuestionBasics` uses a multiline `RichInput` for question text (`app/_components/inspector/QuestionEditors.tsx:23`). The page's title region sets `multiline: false` (`app/_lib/editRegions.ts:95`). `app/_components/workspace/InlineEditor.tsx:130` finishes editing on Enter for that region, but adds a new row for option, statement, and sub-question fields.

User impact: teachers learn different keyboard behavior for the same content depending on where they edit it. Pressing Enter can finish a question, insert a line break in properties, or add another option on the page.

Recommendation: use a documented, consistent convention for line breaks, adding list items, and finishing edits. Show the relevant shortcut near fields with special behavior.

### 6. P2 — Option identities differ between the worksheet and properties

The worksheet and answer bar identify MCQ options with `optionLabel()`: A/B/C in French and أ/ب/ج in Arabic (`app/_lib/blockLayout.ts:188`, `app/_components/workspace/AnswerBar.tsx:89`). The properties option list has numeric placeholders such as “Option 1” and no persistent corresponding option letter (`app/_components/inspector/QuestionEditors.tsx:90`). True/false uses full paper-language words on the page but app-language abbreviations in properties.

User impact: a teacher must mentally translate between identities when locating or selecting a correct answer, especially when app language and paper language differ.

Recommendation: display the printed option letter beside every option in properties. For true/false, retain translated interface labels while showing the corresponding paper label where helpful.

### 7. P2 — Adding a shape to a table changes how the entire table can be edited

`isFixedTable()` returns true for any table containing shapes (`app/_lib/table/model.ts:97`). Such tables have no page cell-editing regions (`app/_lib/editRegions.ts:177`) and no table resize handles. Their properties show a clear warning and a Table Studio button (`app/_components/table/TablePanel.tsx:53`), which is useful, but the worksheet itself does not communicate the changed editing behavior.

`app/_components/Editor.tsx:481` reopens several diagram and image studios on double-click but has no corresponding table-to-Table-Studio path.

User impact: an otherwise familiar table appears to stop accepting cell edits after a shape or image is added. The user must discover the explanation in properties.

Recommendation: add a contextual “Edit in Table Studio” action on the table and route double-click on a fixed table to that studio. Preserve the existing explanation in properties.

### 8. P2 — Ordering questions lose direct item editing in sentence mode

`layoutOrder()` returns no item rows for sentence mode (`app/_lib/blockLayout.ts:361`). `editRegions()` builds editable item fields only from those rows (`app/_lib/editRegions.ts:150`). The probe confirmed that the displayed sentence has only the question title as an editable field.

User impact: list-mode items are editable directly on the worksheet, but changing to sentence mode moves editing into properties. Clicking the visible mixed words cannot edit them.

Recommendation: offer a visible “Edit sentence” action that focuses the correct-sentence field, or provide a direct editing region that safely edits the source sentence rather than its shuffled display.

### 9. P2 — The answer toolbar follows paper direction while its controls follow app language

`app/_components/workspace/AnswerBar.tsx:71` sets the whole toolbar's direction from the paper language. Labels such as “Answer,” “Model answer: Properties panel,” “Option,” and “pts” come from `useT()`, which follows app language. The main application follows app-language direction (`app/_components/Editor.tsx:1049`).

User impact: with English UI and Arabic paper, the answer toolbar reverses the order of English interface controls while neighboring application controls remain left-to-right. With Arabic UI and French paper, the reverse happens. This mixes interface direction and content direction.

Recommendation: use app direction for toolbar chrome and paper direction only within paper-derived labels, option sequences, and content fields. Visually verify both mixed-language combinations before shipping a fix.

### 10. P2 — Points have different limits in two editors for the same value

The properties panel clamps question points to 0–100 (`app/_components/inspector/QuestionEditors.tsx:29`, `app/_components/inspector/fields.tsx:158`). The answer bar only clamps the lower bound and accepts values over 100 (`app/_components/workspace/AnswerBar.tsx:160`).

Reproduction: enter 125 in the answer bar, then edit the same value in properties. The properties input applies a maximum of 100.

User impact: a valid value in one control can unexpectedly change when edited in another.

Recommendation: use one shared validation rule and consistent field constraints for every editor of question points.

### 11. P2 — Numbering disappears while inline text is edited

`questionTitle()` renders the question number, text, and points as one string (`app/_lib/blockLayout.ts:169`). MCQ options similarly include their option label. Their editing region covers that string's full width, but `InlineEditor` inserts only `fieldValue()` and gives the editor an opaque white background (`app/_components/workspace/InlineEditor.tsx:121` and line 146).

User impact: clicking a title or option temporarily removes its number/letter and points, and the editable text begins where its prefix used to be. On completion, the prefix returns and the text shifts. This conflicts with the impression of editing the text exactly where it is printed.

Recommendation: keep generated labels outside the editable region and position the editor over only the actual content, using shared layout offsets.

## User perspectives

- **First-time teacher:** answer circles do not show the change where clicked; tables unexpectedly require a studio; sentence mode removes direct editing. Explicit contextual editing actions would reduce trial and error.
- **Frequent worksheet author:** changing Enter behavior, differing option identities, and inconsistent point constraints add friction during repeated edits.
- **Teacher preparing a correction sheet:** the inaccurate answer assurance and truncation of classification answers are the highest-risk issues because they affect confidence in the printed material.

## Suggested order of work

1. Correct print validation and preserve complete classification answers.
2. Reconcile hinted screen layout with measured bounds and prevent unusable narrow questions.
3. Make answer-key changes explicit at the click location.
4. Unify editing gestures, labels, point constraints, and language direction.

## Verification and limitations

- Read the canvas renderers, layout and hit-region helpers, inline editor, question inspectors, answer toolbar, table-locking rules, application editing routes, and print checks.
- Ran temporary probes against the existing TypeScript helpers to verify empty-MCQ answer assurance, hinted-versus-measured heights, sentence edit regions, and classification column geometry. Probes passed through an in-memory TypeScript transpilation loader after the `tsx` launcher failed on the environment's user-information lookup.
- Layout probes used the project's approximate non-browser text measurement. Their exact pixel outputs are diagnostic examples, not verified browser dimensions.
- The Impeccable context command and detector both failed because engine 0.1.18 is not installed and its cache location is not writable in this environment. No detector findings or visual overlay are claimed.
- A separate headless browser launch was rejected by automatic approval review because sandbox approvals are disabled. Visual appearance, actual contrast, and viewport-dependent overlap were not verified.
- The existing development server on port 3000 was left running. Both attempted additional development servers exited; no review server or browser was left running.
- No screenshot fixtures, PRODUCT.md, DESIGN.md, or critique ignore list were found in the inspected project. No visual-health score is assigned without rendered evidence.
- The temporary probe was removed. This report is the only intended retained addition.

Questions skipped: the user requested analysis; no implementation decision is needed to deliver these findings.
