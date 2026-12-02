# Function Lab Game (7-сынып «Функция зертханасы») Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 100% offline, Kazakh-language interactive web game teaching 7th-grade students $y=ax^2$, $y=ax^3$, and $y=\frac{k}{x}$ ($k \neq 0$), their graphs, and their properties across 3 stages plus a Teacher Sandbox.

**Architecture:** Modular ES-module / browser-compatible JS split into three clean boundaries: (1) `src/math-engine.js` — pure deterministic 7th-grade math model, curve sampler, and question generators; (2) `src/graph-canvas.js` — HiDPI HTML5 `<canvas>` coordinate plane renderer with laser pulse and hover readout; (3) `src/game-controller.js` + `src/styles.css` + `build.mjs` — game state machine (Solo & 2–3 Team modes, 3 stages, Sandbox, Web Audio) bundled into a standalone single-file `index.html` and Antigravity HTML artifact.

**Tech Stack:** HTML5, CSS3, Vanilla JavaScript (ES2022), Node.js built-in test runner (`node --test`), zero external runtime dependencies.

**Spec:** `/Users/meirambektilegen/.gemini/antigravity/brain/cceec579-7be7-4087-8394-3d43a398bf8c/2026-12-02-function-lab-game-design.md`

## Global Constraints
- Strictly 7th-grade Kazakhstan Algebra terminology and notation: no $(-\infty; 0) \cup (0; +\infty)$ or formal $f(-x) = -f(x)$; use $x \neq 0$, $y \ge 0$, $y \le 0$, quadrants I–IV, symmetry wrt $Oy$ or $(0;0)$, and separate $x < 0$ / $x > 0$ monotonicity statements.
- Mental-math friendly numbers only: $y=ax^2$ with $a \in \{-3,-2,-1,-0.5,0.5,1,2,3\}$; $y=ax^3$ with $a \in \{-2,-1,-0.5,0.5,1,2\}$ and $|x| \le 3$; $y=\frac{k}{x}$ with $k \in \{\pm 2,\pm 3,\pm 4,\pm 6,\pm 8,\pm 12\}$ and integer divisor $x$.
- Zero network/CDN runtime dependencies; works 100% offline on smartboards (~1920px) and mobile (~360px).
- Hyperbola $y=\frac{k}{x}$ branches MUST never connect across $x = 0$.

## Review Focus
1. Hyperbola $x=0$ singularity: evaluating `evalFunc('inv', k, 0)` returns `null` (not `Infinity`/`NaN`), and `sampleCurveSegments('inv', k, -8, 8)` returns two separate branch arrays so canvas never draws a vertical line across $x=0$.
2. Uniqueness of Stage 1 ("График мергені") target points: a single point like $(1; 2)$ lies on $y=2x^2$, $y=2x^3$, AND $y=\frac{2}{x}$! Every Stage 1 round must generate at least 2 non-zero target points that uniquely identify ONE `(type, coeff)` pair among all valid choices.
3. False-statement ("Қате тұжырымды тап") unambiguity in Stage 2: exactly 1 of the 4 statements must be false and 3 strictly true for the given `(type, coeff)`, verified programmatically against `getFunctionProperties`.
4. Team mode fairness in Stage 3 ("Блиц-дуэль"): round count must be a multiple of `teamCount` (6 rounds for 2 teams, 9 rounds for 3 teams, 8 rounds for Solo) so every team gets equal turns.
5. Zero coefficient guard: discrete coefficient stepper/slider never lands on `0` when stepping or switching function types (e.g. switching from `ax2` with $a=0.5$ to `inv` snaps to nearest valid $k \in \{\pm 1, \pm 2, \dots\}$).

---

### Task 1: Deterministic 7th-Grade Math Core & Curve Sampler (`src/math-engine.js`)

**Files:**
- Create: `src/math-engine.js`
- Test: `tests/math-engine.test.mjs`

**Interfaces:**
- Produces:
  - `COEFF_SETS`: `{ ax2: number[], ax3: number[], inv: number[] }`
  - `evalFunc(type, coeff, x) -> number | null`
  - `formatFormulaHTML(type, coeff) -> string` and `formatFormulaText(type, coeff) -> string`
  - `getFunctionProperties(type, coeff) -> { graphName, domain, range, quadrants, branchDir, symmetry, oppositeXRule, monotonicity, passesOrigin }`
  - `sampleCurveSegments(type, coeff, minX, maxX, minY, maxY, step) -> Array<Array<{x:number, y:number}>>`
  - `snapCoeffForType(type, currentCoeff) -> number`

- [ ] **Step 1: Write failing unit tests in `tests/math-engine.test.mjs`** covering `evalFunc` (including `x=0` returning `null` for `inv`), `getFunctionProperties` for positive/negative coefficients of all 3 types using 7th-grade Kazakh strings (no `∪` or `∞`), `sampleCurveSegments` returning 2 disjoint segments for `inv` and 1 segment for `ax2`/`ax3`, and `snapCoeffForType` never returning `0`.
- [ ] **Step 2: Run `node --test tests/math-engine.test.mjs` and confirm FAIL.**
- [ ] **Step 3: Implement `src/math-engine.js` exports** satisfying all 7th-grade rules and formatting clean fractions (`-x²`, `0,5x³`, `-6/x`).
- [ ] **Step 4: Run `node --test tests/math-engine.test.mjs` and confirm PASS.**

---

### Task 2: Parametric 7th-Grade Question Generators (`src/question-generators.js`)

**Files:**
- Create: `src/question-generators.js`
- Test: `tests/question-generators.test.mjs`

**Interfaces:**
- Consumes: `COEFF_SETS`, `evalFunc`, `getFunctionProperties`, `formatFormulaHTML`, `formatFormulaText` from `src/math-engine.js`
- Produces:
  - `generateStage1Rounds(count, rng?) -> Array<Stage1Round>` (each round has `targetType`, `targetCoeff`, `points: [{label, x, y}]` within `[-8, 8]`, uniquely solvable by `(targetType, targetCoeff)` only, plus `checkStage1Attempt(round, chosenType, chosenCoeff) -> { passed, hitPoints, missedPoint, explanationHTML }`)
  - `generateStage2Rounds(count, rng?) -> Array<Stage2Round>` (alternates `'passport'` and `'find_lie'` tasks with 7th-grade explanations)
  - `generateStage3Rounds(teamCount, rng?) -> Array<Stage3Round>` (8 rounds if `teamCount <= 1`, 6 if `2`, 9 if `3`; covers point-membership, find-$a$-or-$k$ from point, value-table completion, and comparing two curves)

- [ ] **Step 1: Write failing tests in `tests/question-generators.test.mjs`** asserting: (a) every Stage 1 round's `points` lie inside `[-8, 8]×[-8, 8]` and NO other `(type, coeff)` in `COEFF_SETS` passes through all `points`; (b) every Stage 2 `'find_lie'` round has `options.filter(o => o.isLie).length === 1`; (c) Stage 3 returns 8, 6, 9 rounds for `teamCount` 1, 2, 3 respectively, all with mental-math bounds and exactly 1 correct option; (d) zero occurrences of `∞` or `∪` across 50 generated rounds.
- [ ] **Step 2: Run `node --test tests/question-generators.test.mjs` and confirm FAIL.**
- [ ] **Step 3: Implement `src/question-generators.js`** with seeded/default RNG and step-by-step Kazakh 7th-grade hints & explanations.
- [ ] **Step 4: Run `node --test` and confirm all tests PASS.**

---

### Task 3: Game State Machine & Scoring Engine (`src/game-state.js`)

**Files:**
- Create: `src/game-state.js`
- Test: `tests/game-state.test.mjs`

**Interfaces:**
- Consumes: `src/math-engine.js`, `src/question-generators.js`
- Produces:
  - `createGameSession({ mode: 'solo'|'team', teamNames?: string[], stageSelection: 'full'|1|2|3 })`
  - Methods on session: `getCurrentRound()`, `getActiveTeamIndex()`, `submitStage1(type, coeff)`, `submitStage2(answerPayload)`, `submitStage3(optionIndex, timeRemainingSec)`, `nextRound()`, `getSummary()` (returns total/team scores, badge title, per-function mastery `%` for `ax2`/`ax3`/`inv`, and `mistakes` review list).

- [ ] **Step 1: Write failing tests in `tests/game-state.test.mjs`** verifying solo streak/combo multipliers (`×1 -> ×2 -> ×3`), Stage 1 two-attempt retry scoring (`+150` first try, `+100` second try), team turn rotation, stage transitions (`1 -> 2 -> 3 -> summary` in `'full'`, or `N -> summary` in single-stage mode), and per-function mastery percentages.
- [ ] **Step 2: Run `node --test tests/game-state.test.mjs` and confirm FAIL.**
- [ ] **Step 3: Implement `src/game-state.js`.**
- [ ] **Step 4: Run `node --test` and confirm all tests PASS.**

---

### Task 4: Coordinate Plane Renderer, Interactive UI, Offline Bundle & Artifact (`src/graph-canvas.js`, `src/app.js`, `src/styles.css`, `build.mjs`)

**Files:**
- Create: `src/graph-canvas.js`, `src/sound.js`, `src/styles.css`, `src/app.js`, `build.mjs`
- Generated: `index.html` (portable single-file offline bundle) and `/Users/meirambektilegen/.gemini/antigravity/brain/cceec579-7be7-4087-8394-3d43a398bf8c/function-lab-game.html`
- Test: `tests/bundle-smoke.test.mjs`

**Interfaces:**
- Consumes: `src/math-engine.js`, `src/question-generators.js`, `src/game-state.js`
- Produces: Self-contained `index.html` with Lobby (Solo / 2–3 Teams / Stage picker / Teacher Sandbox / Reference sheet toggle / Smartboard Big-Font toggle / Light-Dark toggle / Mute toggle), Stage 1 interactive slider + canvas laser animation, Stage 2 interactive Passport & Find-the-Lie cards, Stage 3 Blitz timer with Pause button, Summary screen with mastery bars & mistake review.

- [ ] **Step 1: Write failing smoke & DOM-contract test `tests/bundle-smoke.test.mjs`** checking that `node build.mjs` produces `index.html` with zero external `http://` or `https://` script/stylesheet links, valid inline JS syntax (`new Function` parse check), all required UI view IDs, and Kazakh 7th-grade UI labels.
- [ ] **Step 2: Run `node --test tests/bundle-smoke.test.mjs` and confirm FAIL.**
- [ ] **Step 3: Implement `src/graph-canvas.js`, `src/sound.js`, `src/styles.css`, `src/app.js`, and `build.mjs`, then build `index.html` and copy to the user-facing artifact.**
- [ ] **Step 4: Run full `node --test` suite and verify visual rendering & interactions in headless/browser check, then commit.**
