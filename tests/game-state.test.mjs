import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameSession } from '../src/game-state.js';

test('Solo full mission progresses through Stage 1 -> 2 -> 3 -> summary with retry & combo scoring', () => {
  const session = createGameSession({ mode: 'solo', stageSelection: 'full' });
  assert.equal(session.getStageNumber(), 1);

  // Stage 1: first round wrong once, then right on retry (+100)
  const r1 = session.getCurrentRound();
  const wrongType = r1.targetType === 'ax2' ? 'inv' : 'ax2';
  const attempt1 = session.submitStage1(wrongType, 2);
  assert.equal(attempt1.passed, false);
  assert.equal(attempt1.canRetry, true);

  const attempt2 = session.submitStage1(r1.targetType, r1.targetCoeff);
  assert.equal(attempt2.passed, true);
  assert.equal(attempt2.pointsAwarded, 100);
  session.nextRound();

  // Finish remaining 5 rounds of Stage 1 on first try (+150 base * combo)
  for (let i = 1; i < 6; i++) {
    const r = session.getCurrentRound();
    const res = session.submitStage1(r.targetType, r.targetCoeff);
    assert.equal(res.passed, true);
    assert.ok(res.pointsAwarded >= 150);
    session.nextRound();
  }

  assert.equal(session.getStageNumber(), 2);

  // Play all 6 rounds of Stage 2
  for (let i = 0; i < 6; i++) {
    const r = session.getCurrentRound();
    if (r.kind === 'passport') {
      const answers = {};
      for (const f of r.fields) answers[f.id] = f.correctAnswer;
      const res = session.submitStage2({ kind: 'passport', answers });
      assert.equal(res.passed, true);
    } else {
      const lieIdx = r.statements.findIndex((s) => s.isLie);
      const res = session.submitStage2({ kind: 'find_lie', index: lieIdx });
      assert.equal(res.passed, true);
    }
    session.nextRound();
  }

  assert.equal(session.getStageNumber(), 3);

  // Play 8 rounds of Stage 3 (1 intentional mistake to test mistakes list)
  for (let i = 0; i < 8; i++) {
    const r = session.getCurrentRound();
    const chosen = i === 0 ? (r.correctIndex + 1) % 4 : r.correctIndex;
    const res = session.submitStage3(chosen, 14);
    assert.equal(res.passed, i !== 0);
    session.nextRound();
  }

  assert.equal(session.isFinished(), true);
  const summary = session.getSummary();
  assert.ok(summary.totalScore > 1000);
  assert.equal(summary.mistakes.length, 1);
  assert.ok(summary.masteryByType.ax2.total >= 1);
  assert.ok(summary.masteryByType.ax3.total >= 1);
  assert.ok(summary.masteryByType.inv.total >= 1);
});

test('Team mode rotates turns evenly across 3 teams and single-stage mode ends right after chosen stage', () => {
  const session = createGameSession({
    mode: 'team',
    teamNames: ['Парабола', 'Куб', 'Гипербола'],
    stageSelection: 3
  });
  assert.equal(session.getStageNumber(), 3);

  const turnCounts = [0, 0, 0];
  while (!session.isFinished()) {
    const activeIdx = session.getActiveTeamIndex();
    turnCounts[activeIdx]++;
    const r = session.getCurrentRound();
    session.submitStage3(r.correctIndex, 10);
    session.nextRound();
  }

  assert.deepEqual(turnCounts, [3, 3, 3], 'each of the 3 teams gets 3 blitz questions');
  const summary = session.getSummary();
  assert.equal(summary.teams.length, 3);
  assert.ok(summary.winnerLabel.length > 0);
});
