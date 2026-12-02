import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COEFF_SETS,
  evalFunc,
  formatFormulaText,
  formatFormulaHTML,
  getFunctionProperties,
  sampleCurveSegments,
  snapCoeffForType
} from '../src/math-engine.js';

test('COEFF_SETS exclude 0 and stick to 7th-grade mental-math numbers', () => {
  for (const key of ['ax2', 'ax3', 'inv']) {
    assert.ok(Array.isArray(COEFF_SETS[key]) && COEFF_SETS[key].length >= 6);
    assert.ok(!COEFF_SETS[key].includes(0), `${key} must not include 0`);
  }
});

test('evalFunc computes y=ax^2, y=ax^3, and y=k/x accurately and handles x=0 singularity', () => {
  assert.equal(evalFunc('ax2', 2, -3), 18);
  assert.equal(evalFunc('ax2', -0.5, 4), -8);
  assert.equal(evalFunc('ax3', 2, -2), -16);
  assert.equal(evalFunc('ax3', -1, -2), 8);
  assert.equal(evalFunc('inv', 6, -2), -3);
  assert.equal(evalFunc('inv', -8, 4), -2);
  assert.equal(evalFunc('inv', 6, 0), null);
});

test('formatFormulaText and formatFormulaHTML format 1, -1, decimals cleanly in Kazakh style', () => {
  assert.equal(formatFormulaText('ax2', 1), 'y = x²');
  assert.equal(formatFormulaText('ax2', -1), 'y = -x²');
  assert.equal(formatFormulaText('ax3', 0.5), 'y = 0,5x³');
  assert.equal(formatFormulaText('inv', -6), 'y = -6/x');
  const html = formatFormulaHTML('inv', -6);
  assert.ok(html.includes('math-frac'), 'hyperbola HTML uses stacked fraction');
});

test('getFunctionProperties returns strictly 7th-grade Kazakh properties (no ∞ or ∪)', () => {
  const pPos = getFunctionProperties('ax2', 2);
  assert.equal(pPos.graphName, 'Парабола');
  assert.equal(pPos.quadrants, 'I және II ширек');
  assert.equal(pPos.range, 'y ≥ 0');
  assert.equal(pPos.passesOrigin, true);

  const pNeg = getFunctionProperties('ax2', -2);
  assert.equal(pNeg.quadrants, 'III және IV ширек');
  assert.equal(pNeg.range, 'y ≤ 0');

  const cNeg = getFunctionProperties('ax3', -1);
  assert.equal(cNeg.graphName, 'Кубтық парабола');
  assert.equal(cNeg.quadrants, 'II және IV ширек');
  assert.ok(cNeg.monotonicity.includes('кемиді'));

  const hPos = getFunctionProperties('inv', 4);
  assert.equal(hPos.graphName, 'Гипербола');
  assert.equal(hPos.domain, 'x ≠ 0 (0-ден басқа сандар)');
  assert.equal(hPos.range, 'y ≠ 0 (0-ден басқа сандар)');
  assert.equal(hPos.quadrants, 'I және III ширек');
  assert.equal(hPos.passesOrigin, false);
  assert.ok(hPos.monotonicity.includes('әр бөлігінде кемиді'));

  for (const [t, c] of [['ax2', 1], ['ax2', -1], ['ax3', 2], ['ax3', -2], ['inv', 6], ['inv', -6]]) {
    const props = JSON.stringify(getFunctionProperties(t, c));
    assert.ok(!props.includes('∞'), 'no infinity symbol for 7th grade');
    assert.ok(!props.includes('∪'), 'no set union symbol for 7th grade');
  }
});

test('sampleCurveSegments splits hyperbola across x=0 so branches never connect', () => {
  const hypSegs = sampleCurveSegments('inv', 4, -8, 8, -10, 10, 0.05);
  assert.equal(hypSegs.length, 2, 'hyperbola must have 2 disjoint branch segments');
  assert.ok(hypSegs[0].every((pt) => pt.x < 0));
  assert.ok(hypSegs[1].every((pt) => pt.x > 0));

  const parSegs = sampleCurveSegments('ax2', 0.5, -8, 8, -10, 10, 0.1);
  assert.equal(parSegs.length, 1, 'parabola is a single connected curve');
});

test('snapCoeffForType never returns 0 and snaps to nearest valid value', () => {
  assert.equal(snapCoeffForType('inv', 0), 2);
  assert.equal(snapCoeffForType('inv', -0.5), -2);
  assert.equal(snapCoeffForType('ax2', 0), 0.5);
  assert.equal(snapCoeffForType('ax3', -3), -2);
});
