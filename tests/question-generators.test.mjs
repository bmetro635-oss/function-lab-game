import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE1_COEFF_SETS, evalFunc } from '../src/math-engine.js';
import {
  generateStage1Rounds,
  checkStage1Attempt,
  generateStage2Rounds,
  generateStage3Rounds
} from '../src/question-generators.js';

test('Stage 1 rounds cover all 3 function types and each target point set uniquely identifies (type, coeff)', () => {
  const rounds = generateStage1Rounds(6);
  assert.equal(rounds.length, 6);
  const seenTypes = new Set(rounds.map((r) => r.targetType));
  assert.deepEqual(seenTypes, new Set(['ax2', 'ax3', 'inv']));

  for (const r of rounds) {
    assert.ok(r.points.length >= 2, 'at least 2 target points');
    for (const pt of r.points) {
      assert.ok(Math.abs(pt.x) <= 8 && Math.abs(pt.y) <= 8, `point (${pt.x}, ${pt.y}) within [-8,8]`);
      assert.notEqual(pt.x, 0, 'target points use non-zero x so they distinguish curves');
    }

    let matchCount = 0;
    for (const type of ['ax2', 'ax3', 'inv']) {
      for (const coeff of STAGE1_COEFF_SETS[type]) {
        const allHit = r.points.every((pt) => evalFunc(type, coeff, pt.x) === pt.y);
        if (allHit) matchCount++;
      }
    }
    assert.equal(matchCount, 1, `round ${r.targetType} (${r.targetCoeff}) must have unique match, got ${matchCount}`);

    const okRes = checkStage1Attempt(r, r.targetType, r.targetCoeff);
    assert.equal(okRes.passed, true);
    const wrongType = r.targetType === 'ax2' ? 'inv' : 'ax2';
    const failRes = checkStage1Attempt(r, wrongType, 2);
    assert.equal(failRes.passed, false);
    assert.ok(failRes.explanationHTML.length > 15);
  }
});

test('Stage 2 rounds alternate passport and find_lie with strictly 1 lie and 7th-grade terminology', () => {
  const rounds = generateStage2Rounds(12);
  assert.equal(rounds.length, 12);
  const kinds = new Set(rounds.map((r) => r.kind));
  assert.deepEqual(kinds, new Set(['passport', 'find_lie']));

  for (const r of rounds) {
    const serialized = JSON.stringify(r);
    assert.ok(!serialized.includes('∞'), 'no ∞ in Stage 2');
    assert.ok(!serialized.includes('∪'), 'no ∪ in Stage 2');

    if (r.kind === 'find_lie') {
      assert.equal(r.statements.length, 4);
      const lies = r.statements.filter((s) => s.isLie);
      assert.equal(lies.length, 1, 'exactly 1 false statement');
    } else if (r.kind === 'passport') {
      assert.equal(r.fields.length, 3);
      for (const f of r.fields) {
        assert.ok(f.options.includes(f.correctAnswer), `correctAnswer in options for ${f.label}`);
      }
    }
  }
});

test('Stage 3 rounds scale fairly by teamCount (8 solo, 6 for 2 teams, 9 for 3 teams) with valid single answer', () => {
  assert.equal(generateStage3Rounds(1).length, 8);
  assert.equal(generateStage3Rounds(2).length, 6);
  assert.equal(generateStage3Rounds(3).length, 9);

  const many = generateStage3Rounds(3);
  for (const q of many) {
    assert.equal(q.options.length, 4);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    const uniqueOpts = new Set(q.options.map((o) => o.label));
    assert.equal(uniqueOpts.size, 4, `all 4 options distinct in question: ${q.promptHTML}`);
    const serialized = JSON.stringify(q);
    assert.ok(!serialized.includes('∞') && !serialized.includes('∪'));
  }
});
