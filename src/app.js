import {
  COEFF_SETS,
  STAGE1_COEFF_SETS,
  evalFunc,
  formatNumKz,
  formatFormulaHTML,
  getFunctionProperties,
  snapCoeffForType
} from './math-engine.js';
import { createGameSession } from './game-state.js';
import { createGraphPlane } from './graph-canvas.js';
import { createSoundController } from './sound.js';

export function initFunctionLabApp() {
  const sound = createSoundController();
  const $ = (id) => document.getElementById(id);

  // Screens
  const screens = {
    lobby: $('screen-lobby'),
    stage1: $('screen-stage1'),
    stage2: $('screen-stage2'),
    stage3: $('screen-stage3'),
    sandbox: $('screen-sandbox'),
    summary: $('screen-summary')
  };

  // Planes
  const planes = {
    lobby: createGraphPlane($('canvas-lobby')),
    stage1: createGraphPlane($('canvas-stage1')),
    stage2: createGraphPlane($('canvas-stage2')),
    stage3: createGraphPlane($('canvas-stage3')),
    sandbox: createGraphPlane($('canvas-sandbox'))
  };

  // App state
  let gameMode = 'solo';
  let teamCount = 2;
  let lastStageSelection = 'full';
  let session = null;
  let refLocked = false;

  // Stage 1 UI state
  let s1Type = 'ax2';
  let s1Coeff = 1;
  let s1Animating = false;

  // Stage 2 UI state
  let s2PassportAnswers = {};

  // Stage 3 Timer state
  let blitzInterval = null;
  let blitzRemaining = 20;
  let blitzPaused = false;
  let blitzNoTimer = false;

  // Sandbox state
  const sandboxLayers = {
    ax2: { active: true, coeff: 1, label: 'Парабола', colorVar: 'ax2' },
    ax3: { active: true, coeff: 0.5, label: 'Кубтық парабола', colorVar: 'ax3' },
    inv: { active: true, coeff: 4, label: 'Гипербола', colorVar: 'inv' }
  };
  let sandboxInitialized = false;

  function stopBlitzTimer() {
    if (blitzInterval) {
      clearInterval(blitzInterval);
      blitzInterval = null;
    }
  }

  function showScreen(name) {
    stopBlitzTimer();
    s1Animating = false;
    Object.values(planes).forEach((p) => p.cancelPulse());

    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle('hidden', key !== name);
    });
    const inPlay = name === 'stage1' || name === 'stage2' || name === 'stage3';
    $('status-strip').classList.toggle('hidden', !inPlay);
    $('btn-home').classList.toggle('hidden', name === 'lobby');

    requestAnimationFrame(() => {
      if (planes[name]) planes[name].render();
    });
  }

  // Topbar controls
  $('btn-home').addEventListener('click', () => {
    sound.tick();
    showScreen('lobby');
    renderLobbyDemo('all');
  });

  $('btn-cheatsheet').addEventListener('click', () => {
    if (refLocked) return;
    sound.tick();
    $('modal-cheatsheet').classList.remove('hidden');
  });

  $('btn-close-cheatsheet').addEventListener('click', () => {
    $('modal-cheatsheet').classList.add('hidden');
  });

  $('modal-cheatsheet').addEventListener('click', (e) => {
    if (e.target === $('modal-cheatsheet')) {
      $('modal-cheatsheet').classList.add('hidden');
    }
  });

  $('btn-lock-ref').addEventListener('click', () => {
    refLocked = !refLocked;
    $('btn-lock-ref').textContent = refLocked ? 'Анықтама жабық' : 'Анықтама ашық';
    $('btn-lock-ref').classList.toggle('active', refLocked);
    $('btn-cheatsheet').disabled = refLocked;
    $('btn-cheatsheet').style.opacity = refLocked ? '0.45' : '1';
    if (refLocked) $('modal-cheatsheet').classList.add('hidden');
  });

  $('btn-board-scale').addEventListener('click', () => {
    const active = document.documentElement.classList.toggle('board-scale');
    $('btn-board-scale').classList.toggle('active', active);
    Object.values(planes).forEach((p) => p.render());
  });

  function syncThemeButton() {
    const isDark = document.documentElement.classList.contains('dark');
    $('btn-theme').textContent = isDark ? 'Күндізгі режим' : 'Түнгі режим';
    $('btn-theme').classList.toggle('active', isDark);
  }

  $('btn-theme').addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    syncThemeButton();
    Object.values(planes).forEach((p) => p.render());
  });

  window.addEventListener('themechange', syncThemeButton);
  syncThemeButton();

  $('btn-sound').addEventListener('click', () => {
    const on = sound.toggle();
    $('btn-sound').textContent = on ? 'Дыбыс: Қосулы' : 'Дыбыс: Өшірулі';
    $('btn-sound').classList.toggle('active', on);
  });

  // Lobby Demo Graph
  function renderLobbyDemo(filter = 'all') {
    const allCurves = [
      { type: 'ax2', coeff: 1 },
      { type: 'ax3', coeff: 1 },
      { type: 'inv', coeff: 4 }
    ];
    const curves = filter === 'all' ? allCurves : allCurves.filter((c) => c.type === filter);
    const pts = filter === 'ax2'
      ? [{ label: 'A', x: 2, y: 4 }, { label: 'B', x: -2, y: 4 }]
      : filter === 'ax3'
        ? [{ label: 'A', x: 2, y: 8 }, { label: 'B', x: -2, y: -8 }]
        : filter === 'inv'
          ? [{ label: 'A', x: 2, y: 2 }, { label: 'B', x: -2, y: -2 }]
          : [{ label: 'P', x: 2, y: 4 }, { label: 'H', x: 4, y: 1 }];
    planes.lobby.setScene({ curves, points: pts });
  }

  document.querySelectorAll('.demo-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.demo-filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sound.tick();
      renderLobbyDemo(btn.dataset.demo);
    });
  });

  // Lobby Mode & Team Setup
  $('mode-solo-btn').addEventListener('click', () => {
    gameMode = 'solo';
    $('mode-solo-btn').classList.add('selected');
    $('mode-team-btn').classList.remove('selected');
    $('team-setup-box').classList.add('hidden');
    sound.tick();
  });

  $('mode-team-btn').addEventListener('click', () => {
    gameMode = 'team';
    $('mode-team-btn').classList.add('selected');
    $('mode-solo-btn').classList.remove('selected');
    $('team-setup-box').classList.remove('hidden');
    sound.tick();
  });

  $('team-count-2').addEventListener('click', () => {
    teamCount = 2;
    $('team-count-2').classList.add('active');
    $('team-count-3').classList.remove('active');
    $('team-input-2').classList.add('hidden');
  });

  $('team-count-3').addEventListener('click', () => {
    teamCount = 3;
    $('team-count-3').classList.add('active');
    $('team-count-2').classList.remove('active');
    $('team-input-2').classList.remove('hidden');
  });

  function getConfiguredTeams() {
    const names = [];
    for (let i = 0; i < teamCount; i++) {
      const val = ($('team-input-' + i).value || '').trim();
      names.push(val || `${i + 1}-топ`);
    }
    return names;
  }

  function startNewGame(stageSelection) {
    lastStageSelection = stageSelection;
    session = createGameSession({
      mode: gameMode,
      teamNames: getConfiguredTeams(),
      stageSelection
    });
    sound.tick();
    loadActiveStageRound();
  }

  $('btn-start-full').addEventListener('click', () => startNewGame('full'));
  $('btn-start-s1').addEventListener('click', () => startNewGame(1));
  $('btn-start-s2').addEventListener('click', () => startNewGame(2));
  $('btn-start-s3').addEventListener('click', () => startNewGame(3));
  $('btn-open-sandbox').addEventListener('click', () => {
    sound.tick();
    showScreen('sandbox');
    initSandboxDOM();
    updateSandboxSceneAndTable();
  });

  // Status bar renderer
  function updateStatusStrip() {
    if (!session || session.isFinished()) return;
    const info = session.getProgressInfo();
    const stageTitles = {
      1: '1-кезең: График мергені',
      2: '2-кезең: Қасиеттер детективі',
      3: '3-кезең: Блиц-дуэль'
    };
    $('status-stage-name').textContent = stageTitles[info.stageNumber] || '';
    $('status-round-count').textContent = `${info.roundNumber} / ${info.totalRoundsInStage} тапсырма`;

    const board = $('status-score-area');
    if (info.isTeam) {
      board.innerHTML = info.teams.map((t, idx) => `
        <div class="team-chip ${idx === info.activeTeamIndex ? 'active-turn' : ''}">
          ${idx === info.activeTeamIndex ? 'Кезек: ' : ''}${escapeHTML(t.name)} — ${t.score} ұпай
        </div>
      `).join('');
    } else {
      const comboBadge = info.combo > 1 ? ` • Комбо ×${info.combo}` : '';
      board.innerHTML = `
        <div class="team-chip active-turn">
          Ұпай: ${info.teams[0].score}${comboBadge}
        </div>
      `;
    }
  }

  function loadActiveStageRound() {
    if (!session || session.isFinished()) {
      renderSummaryScreen();
      return;
    }
    const st = session.getStageNumber();
    updateStatusStrip();
    if (st === 1) renderStage1Round();
    else if (st === 2) renderStage2Round();
    else if (st === 3) renderStage3Round();
  }

  // ================= STAGE 1 =================
  function isStage1Locked() {
    return !session || s1Animating || session.getProgressInfo().roundResolved;
  }

  function syncStage1Controls() {
    const pool = STAGE1_COEFF_SETS[s1Type];
    if (!pool.includes(s1Coeff)) {
      s1Coeff = snapCoeffForType(s1Type, s1Coeff, true);
    }
    const idx = pool.indexOf(s1Coeff);

    document.querySelectorAll('#screen-stage1 .func-type-btn').forEach((btn) => {
      const t = btn.dataset.ftype;
      btn.classList.remove('active-ax2', 'active-ax3', 'active-inv');
      if (t === s1Type) btn.classList.add(`active-${t}`);
    });

    const paramSym = s1Type === 'inv' ? 'k' : 'a';
    $('s1-param-label').textContent = `2. Коэффициент мәні (${paramSym} ≠ 0):`;
    $('s1-live-formula').innerHTML = formatFormulaHTML(s1Type, s1Coeff);

    const slider = $('s1-slider');
    slider.min = '0';
    slider.max = String(pool.length - 1);
    slider.value = String(idx);

    const chipsBox = $('s1-coeff-chips');
    chipsBox.innerHTML = pool.map((val) => `
      <button type="button" data-cval="${val}" class="coeff-chip ${val === s1Coeff ? 'selected' : ''}">
        ${paramSym} = ${formatNumKz(val)}
      </button>
    `).join('');

    chipsBox.querySelectorAll('.coeff-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (isStage1Locked()) return;
        s1Coeff = Number(chip.dataset.cval);
        sound.tick();
        syncStage1Controls();
        updateStage1Canvas();
      });
    });
  }

  function updateStage1Canvas(extraCurves = [], pointStatuses = null) {
    const round = session.getCurrentRound();
    if (!round) return;
    const pts = round.points.map((p) => ({
      ...p,
      status: pointStatuses ? pointStatuses(p) : 'pending'
    }));
    planes.stage1.setScene({
      curves: [{ type: s1Type, coeff: s1Coeff }, ...extraCurves],
      points: pts
    });
  }

  function renderStage1Round() {
    showScreen('stage1');
    const round = session.getCurrentRound();
    s1Type = round.targetType === 'ax2' ? 'ax3' : 'ax2';
    s1Coeff = 1;
    s1Animating = false;

    $('s1-targets-text').textContent = `Нысана нүктелер: ${round.points.map((p) => `${p.label}(${formatNumKz(p.x)}; ${formatNumKz(p.y)})`).join(', ')}`;
    $('s1-hint-box').classList.add('hidden');
    $('s1-hint-box').textContent = round.hintText;
    $('s1-feedback').classList.add('hidden');
    $('btn-s1-fire').classList.remove('hidden');
    $('btn-s1-fire').disabled = false;
    $('btn-s1-next').classList.add('hidden');

    syncStage1Controls();
    updateStage1Canvas();
  }

  document.querySelectorAll('#screen-stage1 .func-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isStage1Locked()) return;
      s1Type = btn.dataset.ftype;
      s1Coeff = snapCoeffForType(s1Type, s1Coeff, true);
      sound.tick();
      syncStage1Controls();
      updateStage1Canvas();
    });
  });

  $('s1-slider').addEventListener('input', (e) => {
    if (isStage1Locked()) return;
    const pool = STAGE1_COEFF_SETS[s1Type];
    s1Coeff = pool[Number(e.target.value)];
    sound.tick();
    syncStage1Controls();
    updateStage1Canvas();
  });

  $('btn-s1-minus').addEventListener('click', () => {
    if (isStage1Locked()) return;
    const pool = STAGE1_COEFF_SETS[s1Type];
    const idx = Math.max(0, pool.indexOf(s1Coeff) - 1);
    s1Coeff = pool[idx];
    sound.tick();
    syncStage1Controls();
    updateStage1Canvas();
  });

  $('btn-s1-plus').addEventListener('click', () => {
    if (isStage1Locked()) return;
    const pool = STAGE1_COEFF_SETS[s1Type];
    const idx = Math.min(pool.length - 1, pool.indexOf(s1Coeff) + 1);
    s1Coeff = pool[idx];
    sound.tick();
    syncStage1Controls();
    updateStage1Canvas();
  });

  $('btn-s1-hint').addEventListener('click', () => {
    sound.tick();
    $('s1-hint-box').classList.toggle('hidden');
  });

  $('btn-s1-fire').addEventListener('click', () => {
    if (isStage1Locked()) return;
    const capturedSession = session;
    const capturedType = s1Type;
    const capturedCoeff = s1Coeff;
    s1Animating = true;
    $('btn-s1-fire').disabled = true;

    planes.stage1.animatePulse(() => {
      s1Animating = false;
      if (session !== capturedSession || screens.stage1.classList.contains('hidden')) return;
      if (session.getStageNumber() !== 1 || session.getProgressInfo().roundResolved) return;

      const res = session.submitStage1(capturedType, capturedCoeff);
      const fb = $('s1-feedback');
      fb.classList.remove('hidden', 'ok', 'err');

      if (res.passed) {
        sound.success();
        fb.classList.add('ok');
        fb.innerHTML = `${res.explanationHTML} <b>(+${res.pointsAwarded} ұпай)</b>`;
        updateStage1Canvas([], () => 'hit');
        $('btn-s1-fire').classList.add('hidden');
        $('btn-s1-next').classList.remove('hidden');
      } else if (res.canRetry) {
        sound.wrong();
        fb.classList.add('err');
        fb.innerHTML = res.explanationHTML;
        const hitSet = new Set((res.hitPoints || []).map((p) => p.label));
        updateStage1Canvas([], (p) => (hitSet.has(p.label) ? 'hit' : 'miss'));
        $('btn-s1-fire').disabled = false;
      } else {
        sound.wrong();
        fb.classList.add('err');
        fb.innerHTML = res.explanationHTML;
        const extra = res.revealTarget
          ? [{ type: res.revealTarget.type, coeff: res.revealTarget.coeff, color: '#15803D', dashed: true }]
          : [];
        updateStage1Canvas(extra, () => 'miss');
        $('btn-s1-fire').classList.add('hidden');
        $('btn-s1-next').classList.remove('hidden');
      }
      updateStatusStrip();
    });
  });

  $('btn-s1-next').addEventListener('click', () => {
    sound.tick();
    session.nextRound();
    loadActiveStageRound();
  });

  // ================= STAGE 2 =================
  function renderStage2Round() {
    showScreen('stage2');
    const round = session.getCurrentRound();
    s2PassportAnswers = {};

    $('s2-feedback').classList.add('hidden');
    $('btn-s2-next').classList.add('hidden');
    $('s2-formula-banner').innerHTML = `Зерттелетін функция: ${round.formulaHTML}`;

    if (round.showGraph) {
      planes.stage2.setScene({
        curves: [{ type: round.targetType, coeff: round.targetCoeff }],
        points: []
      });
      $('s2-canvas-note').textContent = 'Сызбадағы графикті мұқият бақылап, қасиеттерін анықта.';
    } else {
      planes.stage2.setScene({ curves: [], points: [] });
      $('s2-canvas-note').textContent = 'Алдымен формула бойынша жауап бер — тексерген сәтте график осында сызылады!';
    }

    if (round.kind === 'passport') {
      $('s2-heading').textContent = 'Функция төлқұжатын толтыр';
      $('s2-passport-container').classList.remove('hidden');
      $('s2-lie-container').classList.add('hidden');
      $('btn-s2-submit-passport').classList.remove('hidden');
      $('btn-s2-submit-passport').disabled = true;

      const box = $('s2-passport-fields');
      box.innerHTML = round.fields.map((f) => `
        <div class="passport-field" data-field-id="${f.id}">
          <span class="passport-field-label">${escapeHTML(f.label)}:</span>
          <div class="chip-choices">
            ${f.options.map((opt) => `
              <button type="button" class="choice-pill" data-opt="${escapeHTML(opt)}">${escapeHTML(opt)}</button>
            `).join('')}
          </div>
        </div>
      `).join('');

      box.querySelectorAll('.passport-field').forEach((fieldEl) => {
        const fid = fieldEl.dataset.fieldId;
        fieldEl.querySelectorAll('.choice-pill').forEach((pill) => {
          pill.addEventListener('click', () => {
            if (session.getProgressInfo().roundResolved) return;
            fieldEl.querySelectorAll('.choice-pill').forEach((p) => p.classList.remove('selected'));
            pill.classList.add('selected');
            s2PassportAnswers[fid] = pill.dataset.opt;
            sound.tick();
            $('btn-s2-submit-passport').disabled = Object.keys(s2PassportAnswers).length < round.fields.length;
          });
        });
      });
    } else {
      $('s2-heading').textContent = 'Жалған деректі әшкереле';
      $('s2-passport-container').classList.add('hidden');
      $('s2-lie-container').classList.remove('hidden');

      const list = $('s2-statements-list');
      list.innerHTML = round.statements.map((st, idx) => `
        <button type="button" class="statement-btn" data-sidx="${idx}">
          ${idx + 1}. ${escapeHTML(st.text)}
        </button>
      `).join('');

      list.querySelectorAll('.statement-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (session.getProgressInfo().roundResolved) return;
          const chosenIdx = Number(btn.dataset.sidx);
          const res = session.submitStage2({ kind: 'find_lie', index: chosenIdx });

          list.querySelectorAll('.statement-btn').forEach((b, bIdx) => {
            b.disabled = true;
            if (bIdx === res.lieIndex) b.classList.add('correct');
            else if (bIdx === chosenIdx && !res.passed) b.classList.add('wrong');
          });

          revealStage2ProofGraph(round);
          showStage2Feedback(res);
        });
      });
    }
  }

  function revealStage2ProofGraph(round) {
    const pts = round.proofPoint
      ? [{ ...round.proofPoint, status: 'hit' }]
      : [];
    planes.stage2.setScene({
      curves: [{ type: round.targetType, coeff: round.targetCoeff }],
      points: pts
    });
    $('s2-canvas-note').textContent = 'Дәлел ретінде функцияның нақты графигі көрсетілді.';
  }

  function showStage2Feedback(res) {
    if (res.passed) sound.success();
    else sound.wrong();

    const fb = $('s2-feedback');
    fb.classList.remove('hidden', 'ok', 'err');
    fb.classList.add(res.passed ? 'ok' : 'err');
    const ptsNote = res.pointsAwarded > 0 ? ` <b>(+${res.pointsAwarded} ұпай)</b>` : '';
    fb.innerHTML = `${res.passed ? 'Тамаша! ' : 'Мұқият қара: '}${res.explanationHTML}${ptsNote}`;

    $('btn-s2-next').classList.remove('hidden');
    updateStatusStrip();
  }

  $('btn-s2-submit-passport').addEventListener('click', () => {
    if (!session || session.getProgressInfo().roundResolved) return;
    const round = session.getCurrentRound();
    const res = session.submitStage2({ kind: 'passport', answers: s2PassportAnswers });

    $('s2-passport-fields').querySelectorAll('.passport-field').forEach((fieldEl) => {
      const fid = fieldEl.dataset.fieldId;
      const fResult = res.fieldResults.find((r) => r.id === fid);
      fieldEl.querySelectorAll('.choice-pill').forEach((pill) => {
        pill.disabled = true;
        if (pill.dataset.opt === fResult.correctAnswer) pill.classList.add('correct');
        else if (pill.classList.contains('selected') && !fResult.ok) pill.classList.add('wrong');
      });
    });

    $('btn-s2-submit-passport').classList.add('hidden');
    revealStage2ProofGraph(round);
    showStage2Feedback(res);
  });

  $('btn-s2-next').addEventListener('click', () => {
    sound.tick();
    session.nextRound();
    loadActiveStageRound();
  });

  // ================= STAGE 3: BLITZ =================
  function renderStage3Round() {
    showScreen('stage3');
    const round = session.getCurrentRound();

    $('s3-feedback').classList.add('hidden');
    $('btn-s3-next').classList.add('hidden');
    $('s3-prompt').innerHTML = round.promptHTML;

    if (round.graphPreview) {
      const curves = round.graphPreview.curves || [{ type: round.graphPreview.type, coeff: round.graphPreview.coeff }];
      planes.stage3.setScene({
        curves,
        points: round.graphPreview.points || []
      });
      $('s3-canvas-note').textContent = curves.length > 1
        ? 'Екі графиктің орналасуы мен тіктігін салыстыр.'
        : 'Сызбадағы график пен белгіленген нүктеге назар аудар.';
    } else {
      planes.stage3.setScene({ curves: [], points: [] });
      $('s3-canvas-note').textContent = 'Жауап берген соң график осы жазықтықта тексеріледі.';
    }

    const optBox = $('s3-options');
    optBox.innerHTML = round.options.map((opt, idx) => `
      <button type="button" class="blitz-opt-btn" data-opt-idx="${idx}">
        <span class="opt-key">${idx + 1}</span>
        <span>${opt.labelHTML || escapeHTML(opt.label)}</span>
      </button>
    `).join('');

    optBox.querySelectorAll('.blitz-opt-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleStage3Answer(Number(btn.dataset.optIdx)));
    });

    blitzRemaining = 20;
    blitzPaused = false;
    $('btn-s3-pause').textContent = 'Пауза';
    $('btn-s3-pause').classList.remove('active');
    $('btn-s3-pause').disabled = blitzNoTimer;
    $('btn-s3-notimer').classList.toggle('active', blitzNoTimer);
    $('btn-s3-notimer').textContent = blitzNoTimer ? 'Таймер қосу' : 'Таймерсіз';
    updateBlitzTimerUI();

    stopBlitzTimer();
    if (!blitzNoTimer) {
      blitzInterval = setInterval(() => {
        if (blitzPaused || blitzNoTimer || session.getProgressInfo().roundResolved) return;
        blitzRemaining = Math.max(0, +(blitzRemaining - 0.2).toFixed(1));
        updateBlitzTimerUI();
        if (blitzRemaining <= 0) {
          handleStage3Answer(-1);
        }
      }, 200);
    }
  }

  function updateBlitzTimerUI() {
    const fill = $('s3-timer-fill');
    if (blitzNoTimer) {
      $('s3-timer-label').textContent = 'Еркін уақыт';
      fill.style.width = '100%';
      fill.classList.remove('urgent');
      return;
    }
    const secs = Math.ceil(blitzRemaining);
    $('s3-timer-label').textContent = blitzPaused ? 'Пауза' : `${secs} сек`;
    const pct = Math.max(0, (blitzRemaining / 20) * 100);
    fill.style.width = `${pct}%`;
    fill.classList.toggle('urgent', blitzRemaining <= 5);
  }

  function handleStage3Answer(chosenIdx) {
    if (!session || session.getProgressInfo().roundResolved) return;
    stopBlitzTimer();
    const round = session.getCurrentRound();
    const effectiveRemaining = blitzNoTimer ? 10 : blitzRemaining;
    const res = session.submitStage3(chosenIdx, effectiveRemaining);

    $('s3-options').querySelectorAll('.blitz-opt-btn').forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === res.correctIndex) btn.classList.add('correct');
      else if (idx === chosenIdx && !res.passed) btn.classList.add('wrong');
    });

    const afterCurves = round.graphPreview && round.graphPreview.curves
      ? round.graphPreview.curves
      : [{ type: round.targetType, coeff: round.targetCoeff }];
    planes.stage3.setScene({
      curves: afterCurves,
      points: round.graphPreview ? (round.graphPreview.points || []) : []
    });

    if (res.passed) sound.success();
    else sound.wrong();

    const fb = $('s3-feedback');
    fb.classList.remove('hidden', 'ok', 'err');
    fb.classList.add(res.passed ? 'ok' : 'err');
    const timeoutPrefix = chosenIdx === -1 ? 'Уақыт аяқталды! ' : res.passed ? 'Дұрыс! ' : 'Қате! ';
    const ptsText = res.passed ? ` <b>(+${res.pointsAwarded} ұпай)</b>` : '';
    fb.innerHTML = `${timeoutPrefix}${res.explanationHTML}${ptsText}`;

    $('btn-s3-next').classList.remove('hidden');
    updateStatusStrip();
  }

  $('btn-s3-pause').addEventListener('click', () => {
    if (!session || blitzNoTimer || session.getProgressInfo().roundResolved) return;
    blitzPaused = !blitzPaused;
    $('btn-s3-pause').textContent = blitzPaused ? 'Жалғастыру' : 'Пауза';
    $('btn-s3-pause').classList.toggle('active', blitzPaused);
    updateBlitzTimerUI();
  });

  $('btn-s3-notimer').addEventListener('click', () => {
    blitzNoTimer = !blitzNoTimer;
    $('btn-s3-notimer').classList.toggle('active', blitzNoTimer);
    $('btn-s3-notimer').textContent = blitzNoTimer ? 'Таймер қосу' : 'Таймерсіз';
    $('btn-s3-pause').disabled = blitzNoTimer;
    if (blitzNoTimer) {
      stopBlitzTimer();
      blitzPaused = false;
      $('btn-s3-pause').textContent = 'Пауза';
      $('btn-s3-pause').classList.remove('active');
    } else if (session && !session.getProgressInfo().roundResolved && !screens.stage3.classList.contains('hidden')) {
      stopBlitzTimer();
      blitzInterval = setInterval(() => {
        if (blitzPaused || blitzNoTimer || session.getProgressInfo().roundResolved) return;
        blitzRemaining = Math.max(0, +(blitzRemaining - 0.2).toFixed(1));
        updateBlitzTimerUI();
        if (blitzRemaining <= 0) handleStage3Answer(-1);
      }, 200);
    }
    updateBlitzTimerUI();
  });

  $('btn-s3-next').addEventListener('click', () => {
    sound.tick();
    session.nextRound();
    loadActiveStageRound();
  });

  // Keyboard shortcuts 1-4 for Stage 3 (ignored when modal open or paused)
  window.addEventListener('keydown', (e) => {
    if (screens.stage3.classList.contains('hidden')) return;
    if (!$('modal-cheatsheet').classList.contains('hidden')) return;
    if (blitzPaused) return;
    if (!session || session.getProgressInfo().roundResolved) return;
    if (['1', '2', '3', '4'].includes(e.key)) {
      handleStage3Answer(Number(e.key) - 1);
    }
  });

  // ================= SANDBOX (TEACHER LAB) =================
  function initSandboxDOM() {
    if (sandboxInitialized) return;
    sandboxInitialized = true;
    const controlsBox = $('sandbox-controls');
    const types = ['ax2', 'ax3', 'inv'];

    controlsBox.innerHTML = types.map((t) => {
      const layer = sandboxLayers[t];
      const pool = COEFF_SETS[t];
      const idx = pool.indexOf(layer.coeff);
      return `
        <div class="sandbox-layer-card" data-sb-card="${t}">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap;">
            <label style="display:flex; align-items:center; gap:0.5rem; font-weight:800;">
              <input type="checkbox" data-sb-toggle="${t}" ${layer.active ? 'checked' : ''} />
              <span>${layer.label}:</span>
              <span data-sb-formula="${t}" class="formula-badge ${t}" style="padding:0.15rem 0.55rem;"></span>
            </label>
            <span data-sb-quads="${t}" style="font-size:0.82rem; color:var(--ink-muted); font-weight:600;"></span>
          </div>
          <div class="stepper-row" style="margin-top:0.5rem;">
            <span data-sb-param="${t}" style="font-size:0.84rem; font-weight:700; min-width:3.8rem;"></span>
            <input type="range" class="coeff-slider" data-sb-slider="${t}" min="0" max="${pool.length - 1}" step="1" value="${idx}" />
          </div>
          <div data-sb-props="${t}" style="font-size:0.81rem; color:var(--ink-muted); margin-top:0.3rem;"></div>
        </div>
      `;
    }).join('');

    controlsBox.querySelectorAll('[data-sb-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const t = chk.dataset.sbToggle;
        sandboxLayers[t].active = chk.checked;
        sound.tick();
        updateSandboxSceneAndTable();
      });
    });

    controlsBox.querySelectorAll('[data-sb-slider]').forEach((sl) => {
      sl.addEventListener('input', () => {
        const t = sl.dataset.sbSlider;
        sandboxLayers[t].coeff = COEFF_SETS[t][Number(sl.value)];
        updateSandboxSceneAndTable();
      });
    });
  }

  function updateSandboxSceneAndTable() {
    const controlsBox = $('sandbox-controls');
    const types = ['ax2', 'ax3', 'inv'];

    for (const t of types) {
      const layer = sandboxLayers[t];
      const props = getFunctionProperties(t, layer.coeff);
      const param = t === 'inv' ? 'k' : 'a';

      const formulaEl = controlsBox.querySelector(`[data-sb-formula="${t}"]`);
      const quadsEl = controlsBox.querySelector(`[data-sb-quads="${t}"]`);
      const paramEl = controlsBox.querySelector(`[data-sb-param="${t}"]`);
      const propsEl = controlsBox.querySelector(`[data-sb-props="${t}"]`);
      const sliderEl = controlsBox.querySelector(`[data-sb-slider="${t}"]`);

      if (formulaEl) formulaEl.innerHTML = formatFormulaHTML(t, layer.coeff);
      if (quadsEl) quadsEl.textContent = props.quadrants;
      if (paramEl) paramEl.textContent = `${param} = ${formatNumKz(layer.coeff)}`;
      if (propsEl) propsEl.textContent = `${props.symmetry} • ${props.monotonicity}`;
      if (sliderEl) sliderEl.disabled = !layer.active;
    }

    const activeCurves = types
      .filter((t) => sandboxLayers[t].active)
      .map((t) => ({ type: t, coeff: sandboxLayers[t].coeff }));
    planes.sandbox.setScene({ curves: activeCurves, points: [] });

    const xs = [-3, -2, -1, 0, 1, 2, 3];
    const headRow = `<tr><th>Функция \\ x</th>${xs.map((x) => `<th>${x}</th>`).join('')}</tr>`;
    const bodyRows = types
      .filter((t) => sandboxLayers[t].active)
      .map((t) => {
        const c = sandboxLayers[t].coeff;
        const cells = xs.map((x) => {
          const val = evalFunc(t, c, x);
          if (val === null) return '<td style="color:var(--ink-muted);">жоқ</td>';
          return `<td>${formatNumKz(Math.round(val * 100) / 100)}</td>`;
        }).join('');
        return `<tr><td><b>${formatFormulaHTML(t, c)}</b></td>${cells}</tr>`;
      }).join('');

    $('sandbox-table').innerHTML = headRow + (bodyRows || '<tr><td colspan="8">Кемінде бір функцияны қосыңыз.</td></tr>');
  }

  // ================= SUMMARY SCREEN =================
  function renderSummaryScreen() {
    showScreen('summary');
    sound.fanfare();
    const sum = session.getSummary();

    $('sum-stars').textContent = '★ '.repeat(sum.stars) + '☆ '.repeat(3 - sum.stars);

    if (sum.isTeam) {
      $('sum-title').textContent = sum.winnerLabel;
      $('sum-subtitle').textContent = `Жалпы дәлдік: ${sum.totalQuestions} есептің ${sum.totalCorrect}-і дұрыс (${sum.accuracyPct}%)`;
      const pod = $('sum-team-podium');
      pod.classList.remove('hidden');
      pod.innerHTML = sum.teams.map((t) => `
        <div class="mastery-card">
          <strong style="font-size:1.05rem;">${escapeHTML(t.name)}</strong>
          <div style="font-size:1.45rem; font-weight:800; color:var(--blue-ax2); margin:0.2rem 0;">${t.score} ұпай</div>
          <span style="font-size:0.84rem; color:var(--ink-muted);">Дұрыс жауап: ${t.correct} / ${t.total}</span>
        </div>
      `).join('');
    } else {
      $('sum-title').textContent = `${sum.badgeTitle}!`;
      $('sum-subtitle').textContent = `Жинаған ұпайың: ${sum.totalScore} • Дұрыс жауап: ${sum.totalCorrect} / ${sum.totalQuestions} (${sum.accuracyPct}%) • Ең үздік серия: ${sum.bestStreak}`;
      $('sum-team-podium').classList.add('hidden');
    }

    const typeMeta = [
      { key: 'ax2', titleHTML: '<span class="math-expr"><i>y</i> = <i>ax</i><sup>2</sup></span> (Парабола)', color: 'var(--blue-ax2)' },
      { key: 'ax3', titleHTML: '<span class="math-expr"><i>y</i> = <i>ax</i><sup>3</sup></span> (Кубтық парабола)', color: 'var(--violet-ax3)' },
      { key: 'inv', titleHTML: '<span class="math-expr"><i>y</i> = <span class="math-frac"><span class="num"><i>k</i></span><span class="den"><i>x</i></span></span></span> (Гипербола)', color: 'var(--teal-inv)' }
    ];

    $('sum-mastery-grid').innerHTML = typeMeta.map((tm) => {
      const stat = sum.masteryByType[tm.key];
      return `
        <div class="mastery-card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span>${tm.titleHTML}</span>
            <strong>${stat.total > 0 ? stat.percent + '%' : '—'}</strong>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width:${stat.percent}%; background:${tm.color};"></div>
          </div>
          <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:0.3rem;">${stat.correct} / ${stat.total} тапсырма дұрыс</div>
        </div>
      `;
    }).join('');

    const mistakesList = $('sum-mistakes-list');
    if (sum.mistakes.length === 0) {
      mistakesList.innerHTML = '<div class="feedback-banner ok">Бірде-бір қате жоқ! Барлық тапсырманы мінсіз орындадыңдар!</div>';
    } else {
      mistakesList.innerHTML = sum.mistakes.map((m) => `
        <div class="mistake-item">
          <div style="font-weight:700; margin-bottom:0.2rem;">${m.titleHTML}</div>
          <div style="color:var(--ok); font-weight:600; margin-bottom:0.2rem;">${m.correctHTML}</div>
          <div style="color:var(--ink-muted); font-size:0.86rem;">${m.explanationHTML}</div>
        </div>
      `).join('');
    }
  }

  $('btn-play-again').addEventListener('click', () => startNewGame(lastStageSelection));
  $('btn-back-lobby').addEventListener('click', () => {
    sound.tick();
    showScreen('lobby');
    renderLobbyDemo('all');
  });

  renderLobbyDemo('all');
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
