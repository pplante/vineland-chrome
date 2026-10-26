# Checkbox Hotkeys — Short Design (2026-10-26)

## Intent / Why
Conners-4 style items render answers as `form-checkbox` with 4x `mat-checkbox` (Not true → Completely true). Want same speed entry as Vineland radios: `1-4` top-to-bottom, exclusive, focus `>>`.

## Goals
- `1..9` selects nth option in current question, radio or answerable checkbox.
- Exclusive for checkbox: uncheck siblings, check picked.
- Show numeric hints on checkbox options like radios.
- After select, focus Next (`scheduleFocusNext`, same 400ms).
- `hasQuestion` / page-state treats answerable checkbox as question, not section break.

## Non-goals
- No auto-advance (click `>>`), only focus — same as radios.
- No multi-select support; Conners items are single-value.
- No changes to `n`/`b` nav.

## Anti-goals
- Must not leave two boxes checked.
- Must not break Vineland Estimated (`e` key).

## Constraints
- Existing file: `entrypoints/content.ts` only.
- Selectors from samples:
  - Radio: `mat-radio-group input.mdc-radio__native-control`
  - Checkbox answers: `form-checkbox.answerable-item?` — sample new test uses `form-checkbox .dynamic-field.answerable-item`, Vineland Estimated uses `form-matrix form-checkbox` without `answerable-item`. Distinguish by `.answerable-item`.
  - Estimated `e` must scope to `form-matrix form-checkbox input`, not global.
- Angular Material: use `.click()` on native input, not setting `checked` directly.

## Approaches
- A (picked): unified answer selector. `getAnswerInputs()` returns radio inputs if present else answerable-checkbox inputs. `selectAnswer(i)` handles exclusive uncheck for checkbox. Hints render for both. `e` scoped to matrix.
- B (rejected): blind click nth checkbox, no exclusivity/hints. Rejected — leaves multi-checked state.

## Decided
- Approach A.
- Keys `1-9` (4 real options, 9 for future).
- `e` only when no answerable checkbox question? Actually scope to `form-matrix` so Conners pages ignore `e`.
- `computePageState` includes checkbox qid.

## Left to builder
- Exact sibling-uncheck loop + hint CSS reuse.
- Verify on live Q-OSA (no test harness in repo).
