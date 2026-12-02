import { formatFormulaHTML, formatNumKz } from './math-engine.js';
import {
  generateStage1Rounds,
  checkStage1Attempt,
  generateStage2Rounds,
  generateStage3Rounds
} from './question-generators.js';

export function createGameSession({
  mode = 'solo',
  teamNames = ['Парабола', 'Гипербола'],
  stageSelection = 'full',
  rng = Math.random
} = {}) {
  const isTeam = mode === 'team';
  const cleanTeamNames = isTeam
    ? (teamNames.length >= 2 ? teamNames.slice(0, 3) : ['1-топ', '2-топ'])
    : ['Оқушы'];
  const teamCount = isTeam ? cleanTeamNames.length : 1;

  const stageQueue = stageSelection === 'full' ? [1, 2, 3] : [Number(stageSelection)];

  const stageRoundsMap = new Map();
  for (const st of stageQueue) {
    if (st === 1) stageRoundsMap.set(1, generateStage1Rounds(6, rng));
    else if (st === 2) stageRoundsMap.set(2, generateStage2Rounds(6, rng));
    else if (st === 3) stageRoundsMap.set(3, generateStage3Rounds(teamCount, rng));
  }

  let stagePtr = 0;
  let roundPtr = 0;
  let turnCounter = 0;
  let stage1AttemptsInRound = 0;
  let roundResolved = false;
  let streak = 0;
  let bestStreak = 0;
  let finished = false;

  const teams = cleanTeamNames.map((name) => ({
    name,
    score: 0,
    correct: 0,
    total: 0
  }));

  const mastery = {
    ax2: { correct: 0, total: 0 },
    ax3: { correct: 0, total: 0 },
    inv: { correct: 0, total: 0 }
  };

  const mistakes = [];

  function getStageNumber() {
    if (finished) return null;
    return stageQueue[stagePtr];
  }

  function getCurrentStageRounds() {
    if (finished) return [];
    return stageRoundsMap.get(stageQueue[stagePtr]) || [];
  }

  function getCurrentRound() {
    if (finished) return null;
    return getCurrentStageRounds()[roundPtr] || null;
  }

  function getActiveTeamIndex() {
    return isTeam ? (turnCounter % teamCount) : 0;
  }

  function getComboMultiplier() {
    if (isTeam) return 1;
    if (streak >= 4) return 3;
    if (streak >= 2) return 2;
    return 1;
  }

  function recordOutcome(targetType, passed, basePoints, mistakeEntry) {
    const activeIdx = getActiveTeamIndex();
    teams[activeIdx].total += 1;
    mastery[targetType].total += 1;

    let awarded = 0;
    if (passed) {
      const mult = getComboMultiplier();
      awarded = Math.round(basePoints * mult);
      teams[activeIdx].score += awarded;
      teams[activeIdx].correct += 1;
      mastery[targetType].correct += 1;
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
    } else {
      streak = 0;
      if (mistakeEntry) mistakes.push(mistakeEntry);
    }
    roundResolved = true;
    return awarded;
  }

  function submitStage1(chosenType, chosenCoeff) {
    const round = getCurrentRound();
    if (!round || round.stage !== 1) throw new Error('Not in Stage 1');
    if (roundResolved) return { alreadyResolved: true };

    stage1AttemptsInRound += 1;
    const check = checkStage1Attempt(round, chosenType, chosenCoeff);

    if (check.passed) {
      const base = stage1AttemptsInRound === 1 ? 150 : 100;
      const pointsAwarded = recordOutcome(round.targetType, true, base, null);
      return {
        passed: true,
        canRetry: false,
        pointsAwarded,
        combo: getComboMultiplier(),
        explanationHTML: check.explanationHTML,
        hitPoints: check.hitPoints
      };
    }

    if (stage1AttemptsInRound === 1) {
      return {
        passed: false,
        canRetry: true,
        pointsAwarded: 0,
        combo: getComboMultiplier(),
        explanationHTML: check.explanationHTML + ' <b>Тағы 1 мүмкіндігің бар — коэффициентті не функция түрін түзетіп көр!</b>',
        hitPoints: check.hitPoints
      };
    }

    recordOutcome(round.targetType, false, 0, {
      stage: 1,
      titleHTML: `График мергені: нысана ${round.points.map((p) => `${p.label}(${formatNumKz(p.x)}; ${formatNumKz(p.y)})`).join(', ')}`,
      correctHTML: `Дұрыс функция: ${round.formulaHTML}`,
      explanationHTML: `Дұрыс жауап — ${round.formulaHTML}. ${check.explanationHTML}`
    });

    return {
      passed: false,
      canRetry: false,
      pointsAwarded: 0,
      combo: 1,
      revealTarget: { type: round.targetType, coeff: round.targetCoeff },
      explanationHTML: check.explanationHTML + ` Дұрыс формула: <b>${round.formulaHTML}</b>.`
    };
  }

  function submitStage2(payload) {
    const round = getCurrentRound();
    if (!round || round.stage !== 2) throw new Error('Not in Stage 2');
    if (roundResolved) return { alreadyResolved: true };

    if (round.kind === 'passport') {
      const answers = payload.answers || {};
      const fieldResults = round.fields.map((f) => ({
        id: f.id,
        label: f.label,
        chosen: answers[f.id] || '—',
        correctAnswer: f.correctAnswer,
        ok: answers[f.id] === f.correctAnswer
      }));
      const correctCount = fieldResults.filter((r) => r.ok).length;
      const passed = correctCount === round.fields.length;
      const base = passed ? 120 : correctCount === 2 ? 50 : 0;

      let pointsAwarded = 0;
      if (passed) {
        pointsAwarded = recordOutcome(round.targetType, true, base, null);
      } else {
        recordOutcome(round.targetType, false, 0, {
          stage: 2,
          titleHTML: `Функция төлқұжаты: ${round.formulaHTML}`,
          correctHTML: fieldResults.map((r) => `${r.label}: <b>${r.correctAnswer}</b>`).join(' • '),
          explanationHTML: round.explanationHTML
        });
        if (base > 0) {
          teams[getActiveTeamIndex()].score += base;
          pointsAwarded = base;
        }
      }

      return {
        passed,
        fieldResults,
        pointsAwarded,
        combo: getComboMultiplier(),
        explanationHTML: round.explanationHTML
      };
    }

    // find_lie
    const chosenIdx = payload.index;
    const chosenStmt = round.statements[chosenIdx];
    const lieIdx = round.statements.findIndex((s) => s.isLie);
    const passed = Boolean(chosenStmt && chosenStmt.isLie);

    const pointsAwarded = recordOutcome(
      round.targetType,
      passed,
      120,
      passed
        ? null
        : {
            stage: 2,
            titleHTML: `Жалған тұжырымды тап: ${round.formulaHTML}`,
            correctHTML: `Жалған пікір: «${round.statements[lieIdx].text}»`,
            explanationHTML: round.explanationHTML
          }
    );

    return {
      passed,
      lieIndex: lieIdx,
      chosenIndex: chosenIdx,
      pointsAwarded,
      combo: getComboMultiplier(),
      explanationHTML: round.explanationHTML
    };
  }

  function submitStage3(optionIndex, timeRemainingSec = 10) {
    const round = getCurrentRound();
    if (!round || round.stage !== 3) throw new Error('Not in Stage 3');
    if (roundResolved) return { alreadyResolved: true };

    const passed = optionIndex === round.correctIndex;
    const speedBonus = passed ? Math.max(0, Math.min(40, Math.round(timeRemainingSec * 2))) : 0;
    const base = passed ? 100 + speedBonus : 0;
    const corrOpt = round.options[round.correctIndex];

    const pointsAwarded = recordOutcome(
      round.targetType,
      passed,
      base,
      passed
        ? null
        : {
            stage: 3,
            titleHTML: round.promptHTML,
            correctHTML: `Дұрыс жауап: <b>${corrOpt.labelHTML || corrOpt.label}</b>`,
            explanationHTML: round.explanationHTML
          }
    );

    return {
      passed,
      correctIndex: round.correctIndex,
      chosenIndex: optionIndex,
      pointsAwarded,
      speedBonus,
      combo: getComboMultiplier(),
      explanationHTML: round.explanationHTML
    };
  }

  function nextRound() {
    if (finished) return { finished: true };
    const stageRounds = getCurrentStageRounds();
    roundPtr += 1;
    turnCounter += 1;
    stage1AttemptsInRound = 0;
    roundResolved = false;

    if (roundPtr >= stageRounds.length) {
      stagePtr += 1;
      roundPtr = 0;
      if (stagePtr >= stageQueue.length) {
        finished = true;
        return { finished: true, stageChanged: false };
      }
      return { finished: false, stageChanged: true, newStage: stageQueue[stagePtr] };
    }
    return { finished: false, stageChanged: false, newStage: stageQueue[stagePtr] };
  }

  function getSummary() {
    const totalScore = teams.reduce((acc, t) => acc + t.score, 0);
    const totalCorrect = teams.reduce((acc, t) => acc + t.correct, 0);
    const totalQuestions = teams.reduce((acc, t) => acc + t.total, 0);
    const accuracyPct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    let badgeTitle = 'Жас зерттеуші';
    let stars = 1;
    if (accuracyPct >= 88) {
      badgeTitle = 'Функция шебері';
      stars = 3;
    } else if (accuracyPct >= 65) {
      badgeTitle = 'Координата білгірі';
      stars = 2;
    }

    let winnerLabel = '';
    if (isTeam) {
      const maxScore = Math.max(...teams.map((t) => t.score));
      const winners = teams.filter((t) => t.score === maxScore);
      winnerLabel = winners.length > 1
        ? `Достық тең ойын: ${winners.map((w) => w.name).join(' және ')}!`
        : `Жеңімпаз топ: «${winners[0].name}»!`;
    }

    const masteryByType = {};
    for (const key of ['ax2', 'ax3', 'inv']) {
      const m = mastery[key];
      masteryByType[key] = {
        correct: m.correct,
        total: m.total,
        percent: m.total > 0 ? Math.round((m.correct / m.total) * 100) : 0
      };
    }

    return {
      isTeam,
      teams: teams.map((t) => ({ ...t })),
      totalScore,
      totalCorrect,
      totalQuestions,
      accuracyPct,
      bestStreak,
      badgeTitle,
      stars,
      winnerLabel,
      masteryByType,
      mistakes: [...mistakes]
    };
  }

  function getProgressInfo() {
    const stageRounds = getCurrentStageRounds();
    return {
      isTeam,
      stageNumber: getStageNumber(),
      stageIndex: stagePtr + 1,
      totalStages: stageQueue.length,
      roundNumber: roundPtr + 1,
      totalRoundsInStage: stageRounds.length,
      activeTeamIndex: getActiveTeamIndex(),
      teams: teams.map((t) => ({ ...t })),
      streak,
      combo: getComboMultiplier(),
      roundResolved
    };
  }

  return {
    getStageNumber,
    getCurrentRound,
    getActiveTeamIndex,
    getProgressInfo,
    submitStage1,
    submitStage2,
    submitStage3,
    nextRound,
    isFinished: () => finished,
    getSummary
  };
}
