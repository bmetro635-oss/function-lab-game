import {
  COEFF_SETS,
  STAGE1_COEFF_SETS,
  evalFunc,
  formatNumKz,
  formatFormulaText,
  formatFormulaHTML,
  getFunctionProperties
} from './math-engine.js';

function pick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatPoint(label, x, y) {
  return `${label}(${formatNumKz(x)}; ${formatNumKz(y)})`;
}

function buildStage1TargetPoints(type, coeff) {
  if (type === 'ax2') {
    const absA = Math.abs(coeff);
    let xs;
    if (absA === 3) xs = [-1, 1];
    else if (absA === 2) xs = [-2, 1, 2];
    else if (absA === 1) xs = [-2, 1, 2];
    else xs = [-4, -2, 2]; // |a| === 0.5
    const labels = ['A', 'B', 'C'];
    return xs.map((x, idx) => ({
      label: labels[idx],
      x,
      y: evalFunc('ax2', coeff, x)
    }));
  }

  if (type === 'ax3') {
    const absA = Math.abs(coeff);
    const xs = absA === 1 ? [-2, 1, 2] : [-2, 1, 2];
    const labels = ['A', 'B', 'C'];
    return xs.map((x, idx) => ({
      label: labels[idx],
      x,
      y: evalFunc('ax3', coeff, x)
    }));
  }

  if (type === 'inv') {
    const absK = Math.abs(coeff);
    const mapX = {
      8: [-4, 2, 4],
      6: [-3, 2, 3],
      4: [-2, 1, 4],
      3: [-3, 1, 3],
      2: [-2, 1, 2]
    };
    const xs = mapX[absK] || [-2, 2];
    const labels = ['A', 'B', 'C'];
    return xs.map((x, idx) => ({
      label: labels[idx],
      x,
      y: evalFunc('inv', coeff, x)
    }));
  }
  throw new Error(`Unknown type ${type}`);
}

export function generateStage1Rounds(count = 6, rng = Math.random) {
  const baseTypes = [];
  const typesCycle = ['ax2', 'inv', 'ax3'];
  for (let i = 0; i < count; i++) {
    baseTypes.push(typesCycle[i % 3]);
  }
  const orderedTypes = shuffle(baseTypes, rng);
  const usedPairs = new Set();
  const rounds = [];

  for (const targetType of orderedTypes) {
    const pool = STAGE1_COEFF_SETS[targetType];
    const candidates = shuffle(pool, rng);
    let chosenCoeff = candidates[0];
    for (const c of candidates) {
      const key = `${targetType}:${c}`;
      if (!usedPairs.has(key)) {
        chosenCoeff = c;
        usedPairs.add(key);
        break;
      }
    }
    const points = buildStage1TargetPoints(targetType, chosenCoeff);
    const props = getFunctionProperties(targetType, chosenCoeff);
    rounds.push({
      stage: 1,
      targetType,
      targetCoeff: chosenCoeff,
      points,
      hintText: `Кеңес: нысана нүктелер ${props.quadrants} ішінде жатыр. Алдымен функция түрін (${props.graphName.toLowerCase()}), содан соң x = ${formatNumKz(points[1].x)} болғанда y = ${formatNumKz(points[1].y)} шығатын коэффициентті таңда!`,
      formulaHTML: formatFormulaHTML(targetType, chosenCoeff),
      formulaText: formatFormulaText(targetType, chosenCoeff)
    });
  }
  return rounds;
}

export function checkStage1Attempt(round, chosenType, chosenCoeff) {
  const hitPoints = [];
  let missedPoint = null;
  for (const pt of round.points) {
    const actualY = evalFunc(chosenType, chosenCoeff, pt.x);
    if (actualY !== null && Math.abs(actualY - pt.y) < 1e-6) {
      hitPoints.push(pt);
    } else if (!missedPoint) {
      missedPoint = { ...pt, actualY };
    }
  }
  const passed = hitPoints.length === round.points.length && chosenType === round.targetType && chosenCoeff === round.targetCoeff;

  if (passed) {
    const checkPt = round.points[0];
    return {
      passed: true,
      hitPoints,
      missedPoint: null,
      explanationHTML: `Дәл тиді! ${formatFormulaHTML(round.targetType, round.targetCoeff)} графигі барлық нысана нүктелерден өтеді (мысалы, <i>x</i> = ${formatNumKz(checkPt.x)} болғанда <i>y</i> = ${formatNumKz(checkPt.y)}).`
    };
  }

  const chosenFormula = formatFormulaHTML(chosenType, chosenCoeff);
  const actualStr = missedPoint.actualY === null ? 'анықталмаған' : formatNumKz(missedPoint.actualY);
  let typeAdvice = '';
  if (chosenType !== round.targetType) {
    const targetProps = getFunctionProperties(round.targetType, round.targetCoeff);
    typeAdvice = ` Нысана нүктелердің орналасуына қара: бұл <b>${targetProps.graphName.toLowerCase()}</b> болуы керек.`;
  }
  return {
    passed: false,
    hitPoints,
    missedPoint,
    explanationHTML: `Сен таңдаған ${chosenFormula} формуласында <i>x</i> = ${formatNumKz(missedPoint.x)} болғанда <i>y</i> = ${actualStr} шығады, ал нысана нүкте — <b>${formatPoint(missedPoint.label, missedPoint.x, missedPoint.y)}</b>.${typeAdvice}`
  };
}

function buildPassportRound(type, coeff, rng) {
  const props = getFunctionProperties(type, coeff);
  const thirdFieldPool = [
    {
      id: 'symmetry',
      label: 'Симметриясы',
      correctAnswer: props.symmetry,
      options: [
        'Oy осіне қатысты симметриялы',
        'Координаталар басы (0; 0) нүктесіне қатысты симметриялы',
        'Тек Ox осіне қатысты симметриялы'
      ]
    },
    {
      id: 'range',
      label: 'Мәндер жиыны (y мәндері)',
      correctAnswer: props.range,
      options: shuffle([
        'y ≥ 0',
        'y ≤ 0',
        'y — кез келген сан',
        'y ≠ 0 (0-ден басқа сандар)'
      ], rng)
    },
    {
      id: 'origin',
      label: '(0; 0) нүктесі арқылы өтуі',
      correctAnswer: props.passesOrigin ? 'Иә, (0; 0) нүктесі арқылы өтеді' : 'Жоқ, осьтерді қимайды',
      options: [
        'Иә, (0; 0) нүктесі арқылы өтеді',
        'Жоқ, осьтерді қимайды'
      ]
    }
  ];

  const chosenThird = pick(thirdFieldPool, rng);

  const fields = [
    {
      id: 'graphName',
      label: 'График атауы',
      correctAnswer: props.graphName,
      options: ['Парабола', 'Кубтық парабола', 'Гипербола']
    },
    {
      id: 'quadrants',
      label: 'Орналасу ширектері',
      correctAnswer: props.quadrants,
      options: [
        'I және II ширек',
        'III және IV ширек',
        'I және III ширек',
        'II және IV ширек'
      ]
    },
    chosenThird
  ];

  return {
    stage: 2,
    kind: 'passport',
    targetType: type,
    targetCoeff: coeff,
    showGraph: rng() < 0.5,
    formulaHTML: formatFormulaHTML(type, coeff),
    formulaText: formatFormulaText(type, coeff),
    fields,
    explanationHTML: `${formatFormulaHTML(type, coeff)} — графигі <b>${props.graphName.toLowerCase()}</b>, ${props.quadrants}те орналасады (${props.symmetry.toLowerCase()}, ${props.range}).`
  };
}

function buildFindLieRound(type, coeff, rng) {
  const props = getFunctionProperties(type, coeff);
  const sampleX = type === 'inv'
    ? pick([2, -2, 1, -1].filter((x) => Number.isInteger(coeff / x)), rng) || 2
    : pick([-2, 2, -1], rng);
  const sampleY = evalFunc(type, coeff, sampleX);

  const trueStatements = [
    `Графигі — ${props.graphName.toLowerCase()}, ${props.quadrants}те орналасады.`,
    `A(${formatNumKz(sampleX)}; ${formatNumKz(sampleY)}) нүктесі осы функцияның графигіне тиісті.`,
    props.symmetry + '.',
    `Анықталу облысы: ${props.domain}.`,
    `Өсу-кемуі: ${props.monotonicity}.`
  ];

  const wrongQuad = props.quadrants === 'I және II ширек'
    ? 'III және IV ширек'
    : props.quadrants === 'III және IV ширек'
      ? 'I және II ширек'
      : props.quadrants === 'I және III ширек'
        ? 'II және IV ширек'
        : 'I және III ширек';

  const wrongY = sampleY === 0 ? 4 : -sampleY;
  // Make sure wrongY is actually false! (For ax2, -sampleY has opposite sign so since sampleY != 0 it's strictly false! For ax3/inv, at same sampleX, -sampleY != sampleY since sampleY != 0!)
  const lieCandidates = [
    {
      text: `Графигі ${wrongQuad}те орналасады.`,
      reason: `Коэффициент ${formatNumKz(coeff)} ${coeff > 0 ? '> 0' : '< 0'} болғандықтан, график ${props.quadrants}те орналасады.`
    },
    {
      text: `M(${formatNumKz(sampleX)}; ${formatNumKz(wrongY)}) нүктесі осы функцияның графигіне тиісті.`,
      reason: `<i>x</i> = ${formatNumKz(sampleX)} мәнін формулаға қойсақ, <i>y</i> = ${formatNumKz(sampleY)} шығады (${formatNumKz(wrongY)} емес!).`
    }
  ];

  if (type === 'inv') {
    lieCandidates.push({
      text: 'Графигі координаталар басы (0; 0) нүктесі арқылы өтеді.',
      reason: 'Гиперболада 0-ге бөлуге болмайды (x ≠ 0), сондықтан ол (0; 0) нүктесінен өтпейді және осьтерді қимайды.'
    });
  } else if (type === 'ax2') {
    lieCandidates.push({
      text: coeff > 0 ? 'Парабола тармақтары төмен бағытталған.' : 'Парабола тармақтары жоғары бағытталған.',
      reason: `a = ${formatNumKz(coeff)} ${coeff > 0 ? '> 0 болғандықтан тармақтары жоғары' : '< 0 болғандықтан тармақтары төмен'} бағытталады.`
    });
  } else if (type === 'ax3') {
    lieCandidates.push({
      text: coeff > 0 ? 'Функция барлық x мәндерінде кемиді.' : 'Функция барлық x мәндерінде өседі.',
      reason: `a = ${formatNumKz(coeff)} ${coeff > 0 ? '> 0 болғандықтан кубтық парабола барлық x мәндерінде өседі.' : '< 0 болғандықтан барлық x мәндерінде кемиді.'}`
    });
  }

  const chosenLie = pick(lieCandidates, rng);
  const pickedTrues = shuffle(trueStatements, rng).slice(0, 3).map((t) => ({
    text: t,
    isLie: false
  }));

  const statements = shuffle([
    ...pickedTrues,
    { text: chosenLie.text, isLie: true }
  ], rng);

  return {
    stage: 2,
    kind: 'find_lie',
    targetType: type,
    targetCoeff: coeff,
    showGraph: false,
    formulaHTML: formatFormulaHTML(type, coeff),
    formulaText: formatFormulaText(type, coeff),
    statements,
    explanationHTML: `Жалған тұжырым: «${chosenLie.text}». ${chosenLie.reason}`
  };
}

export function generateStage2Rounds(count = 6, rng = Math.random) {
  const typesCycle = ['ax2', 'ax3', 'inv'];
  const rounds = [];
  for (let i = 0; i < count; i++) {
    const type = typesCycle[i % 3];
    const coeff = pick(COEFF_SETS[type], rng);
    const kind = i % 2 === 0 ? 'passport' : 'find_lie';
    rounds.push(kind === 'passport' ? buildPassportRound(type, coeff, rng) : buildFindLieRound(type, coeff, rng));
  }
  return shuffle(rounds, rng);
}

function makeUniqueNumericOptions(correctVal, candidatePool, formatFn, rng) {
  const set = new Map();
  const corrLabel = formatFn(correctVal);
  set.set(corrLabel, { label: corrLabel, value: correctVal, isCorrect: true });

  for (const c of shuffle(candidatePool, rng)) {
    if (set.size >= 4) break;
    const lbl = formatFn(c);
    if (!set.has(lbl)) {
      set.set(lbl, { label: lbl, value: c, isCorrect: false });
    }
  }
  let fallback = 1;
  while (set.size < 4) {
    const v = correctVal + fallback;
    const lbl = formatFn(v);
    if (!set.has(lbl)) set.set(lbl, { label: lbl, value: v, isCorrect: false });
    fallback = fallback > 0 ? -fallback : -fallback + 1;
  }

  const shuffled = shuffle([...set.values()], rng);
  const correctIndex = shuffled.findIndex((o) => o.isCorrect);
  return { options: shuffled, correctIndex };
}

function buildBlitzFindCoeff(type, rng) {
  const coeff = pick(COEFF_SETS[type], rng);
  let x;
  if (type === 'ax2') x = pick([-3, -2, 2, 3], rng);
  else if (type === 'ax3') x = pick([-2, -1, 2], rng);
  else {
    const divisors = [-6, -4, -3, -2, 2, 3, 4, 6].filter((d) => Number.isInteger(coeff / d));
    x = pick(divisors, rng) || 2;
  }
  const y = evalFunc(type, coeff, x);
  const genericFormula = type === 'ax2'
    ? '<span class="math-expr"><i>y</i> = <i>ax</i><sup>2</sup></span>'
    : type === 'ax3'
      ? '<span class="math-expr"><i>y</i> = <i>ax</i><sup>3</sup></span>'
      : '<span class="math-expr"><i>y</i> = <span class="math-frac"><span class="num"><i>k</i></span><span class="den"><i>x</i></span></span></span>';
  const paramName = type === 'inv' ? 'k' : 'a';

  const distractors = [
    -coeff,
    coeff * 2,
    y / x,
    -y / x,
    x * y,
    -x * y,
    coeff + 1,
    coeff - 2
  ].filter((n) => Number.isFinite(n) && n !== 0 && Math.abs(Math.round(n * 2) - n * 2) < 1e-6);

  const { options, correctIndex } = makeUniqueNumericOptions(
    coeff,
    distractors,
    (v) => `${paramName} = ${formatNumKz(v)}`,
    rng
  );

  let stepCalc = '';
  if (type === 'ax2') {
    stepCalc = `${formatNumKz(y)} = <i>a</i> · (${formatNumKz(x)})<sup>2</sup> = ${formatNumKz(x * x)}<i>a</i> ⇒ <b><i>a</i> = ${formatNumKz(coeff)}</b>`;
  } else if (type === 'ax3') {
    stepCalc = `${formatNumKz(y)} = <i>a</i> · (${formatNumKz(x)})<sup>3</sup> = ${formatNumKz(x * x * x)}<i>a</i> ⇒ <b><i>a</i> = ${formatNumKz(coeff)}</b>`;
  } else {
    stepCalc = `<i>k</i> = <i>x</i> · <i>y</i> = (${formatNumKz(x)}) · (${formatNumKz(y)}) = <b>${formatNumKz(coeff)}</b>`;
  }

  return {
    stage: 3,
    subType: 'find_coeff',
    targetType: type,
    targetCoeff: coeff,
    graphPreview: null,
    promptHTML: `${genericFormula} функциясының графигі <b>M(${formatNumKz(x)}; ${formatNumKz(y)})</b> нүктесі арқылы өтеді. <b><i>${paramName}</i></b> коэффициентін тап:`,
    options,
    correctIndex,
    explanationHTML: `Нүкте координаталарын орнына қоямыз: ${stepCalc}.`
  };
}

function buildBlitzPointMembership(type, rng) {
  const coeff = pick(COEFF_SETS[type], rng);
  let x;
  if (type === 'ax2') x = pick([-3, -2, 2, 3], rng);
  else if (type === 'ax3') x = pick([-2, 2, -3, 3].filter((v) => Math.abs(evalFunc('ax3', coeff, v)) <= 27), rng);
  else {
    const divisors = [-6, -4, -3, -2, 2, 3, 4, 6].filter((d) => Number.isInteger(coeff / d));
    x = pick(divisors, rng) || 2;
  }
  const y = evalFunc(type, coeff, x);
  const correctPt = `(${formatNumKz(x)}; ${formatNumKz(y)})`;

  const wrongPts = [
    `(${formatNumKz(x)}; ${formatNumKz(-y)})`,
    `(${formatNumKz(-x)}; ${formatNumKz(type === 'ax2' ? -y : y)})`,
    `(${formatNumKz(x)}; ${formatNumKz(y + (y >= 0 ? 2 : -2))})`,
    `(${formatNumKz(y)}; ${formatNumKz(x === y ? x + 1 : x)})`,
    `(0; ${formatNumKz(coeff)})`
  ].filter((lbl) => {
    // Verify none of the distractors accidentally lie on the curve!
    const m = lbl.match(/^\(([^;]+);\s*([^)]+)\)$/);
    if (!m) return false;
    const px = Number(m[1].replace(',', '.'));
    const py = Number(m[2].replace(',', '.'));
    const actual = evalFunc(type, coeff, px);
    return actual === null || Math.abs(actual - py) > 1e-6;
  });

  const labels = ['A', 'B', 'C', 'D'];
  const rawChoices = shuffle([
    { coord: correctPt, isCorrect: true },
    ...shuffle(wrongPts, rng).slice(0, 3).map((coord) => ({ coord, isCorrect: false }))
  ], rng);

  while (rawChoices.length < 4) {
    const extraY = y + rawChoices.length * 3 + 1;
    rawChoices.push({ coord: `(${formatNumKz(x)}; ${formatNumKz(extraY)})`, isCorrect: false });
  }

  const options = rawChoices.map((item, idx) => ({
    label: `${labels[idx]}${item.coord}`,
    isCorrect: item.isCorrect
  }));
  const correctIndex = options.findIndex((o) => o.isCorrect);

  return {
    stage: 3,
    subType: 'point_membership',
    targetType: type,
    targetCoeff: coeff,
    graphPreview: null,
    promptHTML: `Қай нүкте ${formatFormulaHTML(type, coeff)} функциясының графигіне <b>тиісті</b>?`,
    options,
    correctIndex,
    explanationHTML: `Тексеру: <i>x</i> = ${formatNumKz(x)} болғанда <i>y</i> = ${formatNumKz(y)} шығады, демек <b>${options[correctIndex].label}</b> графигінде жатыр.`
  };
}

function buildBlitzTableValue(type, rng) {
  const coeff = pick(COEFF_SETS[type], rng);
  let xs;
  if (type === 'ax2') xs = [-2, 1, 3];
  else if (type === 'ax3') xs = [-2, 0, 2];
  else {
    const absK = Math.abs(coeff);
    if (absK % 6 === 0) xs = [-3, 2, 6];
    else if (absK % 4 === 0) xs = [-4, 1, 2];
    else xs = [-1, 1, absK];
  }
  const askIdx = pick([0, 2], rng);
  const askX = xs[askIdx];
  const ansY = evalFunc(type, coeff, askX);

  const tableCellsX = xs.map((v) => `<td>${formatNumKz(v)}</td>`).join('');
  const tableCellsY = xs.map((v, i) => (
    i === askIdx
      ? '<td class="mystery-cell">?</td>'
      : `<td>${formatNumKz(evalFunc(type, coeff, v))}</td>`
  )).join('');

  const distractors = [-ansY, ansY * 2, coeff * askX, -coeff * askX, ansY + 2, ansY - 2]
    .filter((v) => Number.isFinite(v));

  const { options, correctIndex } = makeUniqueNumericOptions(
    ansY,
    distractors,
    (v) => `y = ${formatNumKz(v)}`,
    rng
  );

  return {
    stage: 3,
    subType: 'value_table',
    targetType: type,
    targetCoeff: coeff,
    graphPreview: null,
    promptHTML: `${formatFormulaHTML(type, coeff)} функциясының мәндер кестесіндегі белгісіз <b>?</b> мәнін тап:<table class="mini-val-table"><tr><th>x</th>${tableCellsX}</tr><tr><th>y</th>${tableCellsY}</tr></table>`,
    options,
    correctIndex,
    explanationHTML: `<i>x</i> = ${formatNumKz(askX)} мәнін ${formatFormulaHTML(type, coeff)} формуласына қойсақ: <b><i>y</i> = ${formatNumKz(ansY)}</b>.`
  };
}

function buildBlitzGraphRead(type, rng) {
  const coeff = pick(STAGE1_COEFF_SETS[type], rng);
  const wrongPool = [
    { type, coeff: -coeff },
    { type: type === 'ax2' ? 'ax3' : 'ax2', coeff: snapNonZero(coeff, type === 'ax2' ? 'ax3' : 'ax2') },
    { type: type === 'inv' ? 'ax3' : 'inv', coeff: coeff > 0 ? 4 : -4 },
    { type, coeff: coeff > 0 ? (Math.abs(coeff) === 2 ? 0.5 : 2) : (Math.abs(coeff) === 2 ? -0.5 : -2) }
  ];

  const map = new Map();
  const corrText = formatFormulaText(type, coeff);
  map.set(corrText, {
    label: corrText,
    labelHTML: formatFormulaHTML(type, coeff),
    isCorrect: true
  });

  for (const w of wrongPool) {
    if (map.size >= 4) break;
    const t = formatFormulaText(w.type, w.coeff);
    if (!map.has(t)) {
      map.set(t, {
        label: t,
        labelHTML: formatFormulaHTML(w.type, w.coeff),
        isCorrect: false
      });
    }
  }

  const options = shuffle([...map.values()], rng);
  const correctIndex = options.findIndex((o) => o.isCorrect);
  const samplePts = buildStage1TargetPoints(type, coeff);
  const highlightPt = samplePts[1];

  return {
    stage: 3,
    subType: 'read_graph',
    targetType: type,
    targetCoeff: coeff,
    graphPreview: {
      type,
      coeff,
      points: [highlightPt]
    },
    promptHTML: `Сызбадағы график (<b>${formatPoint('A', highlightPt.x, highlightPt.y)}</b> нүктесі арқылы өтеді) қай формулаға сәйкес келеді?`,
    options,
    correctIndex,
    explanationHTML: `График — ${getFunctionProperties(type, coeff).graphName.toLowerCase()}, әрі <i>x</i> = ${formatNumKz(highlightPt.x)} болғанда <i>y</i> = ${formatNumKz(highlightPt.y)} мәнін тек ${formatFormulaHTML(type, coeff)} береді.`
  };
}

function snapNonZero(c, targetType) {
  const pool = STAGE1_COEFF_SETS[targetType];
  const signed = pool.filter((v) => Math.sign(v) === Math.sign(c));
  return signed[0] || pool[0];
}

export function generateStage3Rounds(teamCount = 1, rng = Math.random) {
  const total = teamCount === 2 ? 6 : teamCount === 3 ? 9 : 8;
  const builders = [
    buildBlitzFindCoeff,
    buildBlitzPointMembership,
    buildBlitzTableValue,
    buildBlitzGraphRead
  ];
  const types = ['ax2', 'ax3', 'inv'];
  const rounds = [];
  for (let i = 0; i < total; i++) {
    const fn = builders[i % builders.length];
    const t = types[(i + Math.floor(i / 3)) % 3];
    rounds.push(fn(t, rng));
  }
  return shuffle(rounds, rng);
}
