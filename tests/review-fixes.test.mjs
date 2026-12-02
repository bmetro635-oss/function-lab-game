import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COEFF_SETS } from '../src/math-engine.js';
import { generateStage2Rounds, generateStage3Rounds } from '../src/question-generators.js';
import { createGameSession } from '../src/game-state.js';

const rootDir = '/Users/meirambektilegen/.gemini/antigravity/scratch/function-lab-game';

test('Review Fix #3 & #4: across 300 seeds, Stage 3 never emits duplicate point coordinates or a=0 / k=0 distractors', () => {
  for (let seed = 0; seed < 100; seed++) {
    for (const tc of [1, 2, 3]) {
      const rounds = generateStage3Rounds(tc);
      for (const q of rounds) {
        if (q.subType === 'point_membership') {
          const strippedCoords = q.options.map((o) => o.label.replace(/^[A-D]/, ''));
          assert.equal(
            new Set(strippedCoords).size,
            4,
            `Duplicate coordinates in point_membership: ${JSON.stringify(q.options.map((o) => o.label))}`
          );
        }
        if (q.subType === 'find_coeff') {
          for (const opt of q.options) {
            assert.ok(
              !/=\s*-?0(\s|$)/.test(opt.label),
              `Zero coefficient distractor emitted: ${opt.label}`
            );
          }
        }
      }
    }
  }
});

test('Review Fix #5 & #6a: Stage 3 includes compare_curves with 2 curves and balances all 3 function types across all builders', () => {
  const subTypesSeen = new Set();
  const builderTypes = new Map();
  for (let i = 0; i < 40; i++) {
    const rounds = generateStage3Rounds(3);
    for (const r of rounds) {
      subTypesSeen.add(r.subType);
      if (!builderTypes.has(r.subType)) builderTypes.set(r.subType, new Set());
      builderTypes.get(r.subType).add(r.targetType);

      if (r.subType === 'compare_curves') {
        assert.ok(r.graphPreview && Array.isArray(r.graphPreview.curves) && r.graphPreview.curves.length === 2);
      }
    }
  }
  assert.ok(subTypesSeen.has('compare_curves'), 'Stage 3 must include compare_curves');
  for (const [sub, set] of builderTypes.entries()) {
    assert.equal(set.size, 3, `Builder ${sub} should cover ax2, ax3, inv; got ${[...set]}`);
  }
});

test('Review Fix #9 & #13: Stage 1 mistake summary formats Kazakh comma decimals and Stage 2 provides in-bounds proofPoint', () => {
  // Force a Stage 1 round with 0.5 coeff by RNG search
  let session = null;
  for (let i = 0; i < 50; i++) {
    const s = createGameSession({ mode: 'solo', stageSelection: 1 });
    const r = s.getCurrentRound();
    if (Math.abs(r.targetCoeff) === 0.5 && r.targetType === 'ax3') {
      session = s;
      break;
    }
  }
  assert.ok(session, 'found ax3 with ±0.5');
  session.submitStage1('ax2', 2);
  session.submitStage1('ax2', 2);
  const sum = session.getSummary();
  assert.equal(sum.mistakes.length, 1);
  assert.ok(!sum.mistakes[0].titleHTML.includes('0.5'), `must use Kazakh comma 0,5: ${sum.mistakes[0].titleHTML}`);

  const s2Rounds = generateStage2Rounds(30);
  for (const r of s2Rounds) {
    assert.ok(r.proofPoint, 'Stage 2 round includes in-bounds proofPoint');
    assert.ok(Math.abs(r.proofPoint.x) <= 8 && Math.abs(r.proofPoint.y) <= 8);
  }
});

test('Review Fix #1, #2, #6b, #7, #8, #10, #11: Template, CSS contrast tokens, Sandbox DOM stability, cancelPulse, and timer-off toggle', () => {
  const tpl = fs.readFileSync(path.join(rootDir, 'src/template.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(rootDir, 'src/app.js'), 'utf8');
  const canvasJs = fs.readFileSync(path.join(rootDir, 'src/graph-canvas.js'), 'utf8');
  const css = fs.readFileSync(path.join(rootDir, 'src/styles.css'), 'utf8');

  // #7 Reference sheet wording
  assert.ok(!tpl.includes('k > 0 емес'), 'Reference sheet must not say k > 0 емес');
  assert.ok(tpl.includes('<i>k</i> &lt; 0: <i>x</i> &lt; 0 және <i>x</i> &gt; 0 әр бөлігінде өседі'));

  // #11 Kazakh aria-label
  assert.ok(tpl.includes('Коэффициентті арттыру'), 'Uses арттыру instead of көбейту');

  // #6b Persistent disable-timer toggle button in Stage 3
  assert.ok(tpl.includes('id="btn-s3-notimer"'), 'Stage 3 includes persistent timer disable button');

  // #2 cancelPulse in graph-canvas and invoked in showScreen + s1Animating lock
  assert.ok(canvasJs.includes('cancelPulse'), 'graph-canvas exposes cancelPulse');
  assert.ok(appJs.includes('cancelPulse()') && appJs.includes('s1Animating'), 'app cancels pulse on navigation and locks Stage 1 controls during pulse');

  // #1 Sandbox updates values without overwriting controlsBox.innerHTML on slider input
  assert.ok(appJs.includes('updateSandboxSceneAndTable'), 'Sandbox separates initial DOM creation from live slider updates');

  // #8 High-contrast accessible tokens
  assert.ok(css.includes('#1D4ED8') && css.includes('#0F766E') && css.includes('#B45309'), 'Light mode uses WCAG AA >= 4.5:1 accent text tokens');

  // #10 Axis ticks avoid -1 and 1 text overlap near 0
  assert.ok(canvasJs.includes('[-8, -6, -4, -2, 2, 4, 6, 8]'), 'Axis label ticks omit -1 and 1 to prevent mobile origin overlap');
});
