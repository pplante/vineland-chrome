# Checkbox Hotkeys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keys 1-9 select radio or answerable-checkbox options exclusively and focus Next.

**Architecture:** Extend `entrypoints/content.ts` with unified answer-input selector; checkbox path unchecks siblings before clicking; reuse hint/focus logic; scope `e` to matrix Estimated boxes.

**Tech Stack:** TypeScript, WXT content script, Angular Material DOM (no new deps).

**Spec:** `docs/superpowers/specs/2026-10-26-checkbox-hotkeys-design.md`

## Global Constraints

- Only modify `entrypoints/content.ts`.
- Use `.click()` on native inputs, never set `.checked` directly.
- Answerable checkbox group = `form-checkbox` with `.answerable-item` (Conners answers); Estimated = `form-matrix form-checkbox` (Vineland).
- No auto-click of `>>`; only focus via existing `scheduleFocusNext()`.

## Review Focus

- Conners page with 4 checkboxes + timer: keys 1-4 each leave exactly one checked — test in Task 1.
- Vineland matrix page (radios + Estimated box): 1-3 still hit radios, `e` toggles Estimated only — test in Task 1.
- Section-break page (no question): number keys do nothing, Next focused — test in Task 1.
- Second press of same number does not uncheck (idempotent) — test in Task 1.
- Rapid keypress across page transition does not focus stale button — covered by existing debounce; no new test.

---

### Task 1: Unified answer hotkeys + hints

**Files:**
- Modify: `entrypoints/content.ts:30-82,100-114,131-143,169-180`
- Test: manual DOM check (no harness in repo) + `npx tsc --noEmit`

**Interfaces:**
- Consumes: existing `scheduleFocusNext()`, `findNavButton()`, `HINT_MARKER`.
- Produces: `getAnswerInputs(): HTMLInputElement[]`, `selectAnswer(i: number): boolean` (replaces `getRadioByIndex`/`selectRadio` call sites; keep old names or remove).

- [ ] **Step 1: Add failing manual check**

Run in devtools console on Conners sample: `document.querySelectorAll('form-checkbox.answerable-item input.mdc-checkbox__native-control').length` — Expected: `4` (proves selector targets answers, not Estimated).

- [ ] **Step 2: Implement `getAnswerInputs` in `entrypoints/content.ts`**

Signature: `function getAnswerInputs(): HTMLInputElement[]`. Returns radio inputs if `mat-radio-group` exists, else answerable-checkbox inputs (`form-checkbox.answerable-item input.mdc-checkbox__native-control`, fallback: `form-checkbox .answerable-item input...` to match sample nesting). Empty array if none.

- [ ] **Step 3: Implement `selectAnswer(index: number): boolean` in `entrypoints/content.ts`**

Signature: `function selectAnswer(index: number): boolean`. If target already checked → return true (idempotent, still focus). If checkbox group → click each checked sibling to uncheck, then click target. If radio → click target if unchecked. Return false if index out of range.

- [ ] **Step 4: Rewire `onKeydown` 1-9 through `selectAnswer`**

Replace `if (key === '1' || '2' || '3')` gate with `/^[1-9]$/` → `selectAnswer(Number(key)-1)` + `scheduleFocusNext()`. Keep text-input and modifier guards.

- [ ] **Step 5: Scope `e` to Estimated only**

Change `getEstimatedCheckbox` query to `form-matrix form-checkbox input.mdc-checkbox__native-control`. Conners answerable pages: `e` does nothing.

- [ ] **Step 6: Extend `hasQuestion`, `computePageState`, `renderHints` to checkbox**

`hasQuestion()` = radio group OR answerable-checkbox group present. `computePageState()` appends checkbox qid (`data-qid` of first answer input). `renderHints()` also iterates `form-checkbox.answerable-item mat-checkbox` (skip existing hints, cap 9).

- [ ] **Step 7: Verify compile**

Run: `npx tsc --noEmit` (or `npm run compile`). Expected: PASS, no errors.

- [ ] **Step 8: Verify behavior manually**

Conners page: press 1-4 → exactly one checked each time, Next focused. Vineland matrix: 1-3 → radios, `e` → Estimated. Section break: 1-4 → nothing. Expected: all pass.

- [ ] **Step 9: Commit**

```bash
git add entrypoints/content.ts docs/superpowers/specs/2026-10-26-checkbox-hotkeys-design.md docs/superpowers/plans/2026-10-26-checkbox-hotkeys.md
git commit -m "feat: checkbox 1-4 hotkeys, exclusive select"
```
