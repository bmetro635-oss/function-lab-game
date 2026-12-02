export const COEFF_SETS = {
  ax2: [-3, -2, -1, -0.5, 0.5, 1, 2, 3],
  ax3: [-2, -1, -0.5, 0.5, 1, 2],
  inv: [-12, -8, -6, -4, -3, -2, 2, 3, 4, 6, 8, 12]
};

export const STAGE1_COEFF_SETS = {
  ax2: [-3, -2, -1, -0.5, 0.5, 1, 2, 3],
  ax3: [-2, -1, -0.5, 0.5, 1, 2],
  inv: [-8, -6, -4, -3, -2, 2, 3, 4, 6, 8]
};

export function formatNumKz(n) {
  if (Object.is(n, -0)) return '0';
  const rounded = Math.round(n * 1000) / 1000;
  return String(rounded).replace('.', ',');
}

export function evalFunc(type, coeff, x) {
  if (!coeff || Number.isNaN(coeff) || Number.isNaN(x)) return null;
  if (type === 'ax2') {
    const val = coeff * x * x;
    return Object.is(val, -0) ? 0 : Math.round(val * 1e6) / 1e6;
  }
  if (type === 'ax3') {
    const val = coeff * x * x * x;
    return Object.is(val, -0) ? 0 : Math.round(val * 1e6) / 1e6;
  }
  if (type === 'inv') {
    if (Math.abs(x) < 1e-9) return null;
    const val = coeff / x;
    return Object.is(val, -0) ? 0 : Math.round(val * 1e6) / 1e6;
  }
  throw new Error(`Unknown function type: ${type}`);
}

export function formatFormulaText(type, coeff) {
  if (type === 'ax2' || type === 'ax3') {
    const sup = type === 'ax2' ? 'x²' : 'x³';
    if (coeff === 1) return `y = ${sup}`;
    if (coeff === -1) return `y = -${sup}`;
    return `y = ${formatNumKz(coeff)}${sup}`;
  }
  if (type === 'inv') {
    if (coeff < 0) return `y = -${formatNumKz(Math.abs(coeff))}/x`;
    return `y = ${formatNumKz(coeff)}/x`;
  }
  throw new Error(`Unknown function type: ${type}`);
}

export function formatFormulaHTML(type, coeff) {
  if (type === 'ax2' || type === 'ax3') {
    const pow = type === 'ax2' ? '2' : '3';
    let prefix = '';
    if (coeff === 1) prefix = '';
    else if (coeff === -1) prefix = '−';
    else if (coeff < 0) prefix = `−${formatNumKz(Math.abs(coeff))}`;
    else prefix = formatNumKz(coeff);
    return `<span class="math-expr"><i>y</i> = ${prefix}<i>x</i><sup>${pow}</sup></span>`;
  }
  if (type === 'inv') {
    const sign = coeff < 0 ? '−' : '';
    const num = formatNumKz(Math.abs(coeff));
    return `<span class="math-expr"><i>y</i> = ${sign}<span class="math-frac"><span class="num">${num}</span><span class="den"><i>x</i></span></span></span>`;
  }
  throw new Error(`Unknown function type: ${type}`);
}

export function getFunctionProperties(type, coeff) {
  const pos = coeff > 0;
  if (type === 'ax2') {
    return {
      graphName: 'Парабола',
      domain: 'x — кез келген сан',
      range: pos ? 'y ≥ 0' : 'y ≤ 0',
      quadrants: pos ? 'I және II ширек' : 'III және IV ширек',
      branchDir: pos ? 'Тармақтары жоғары бағытталған' : 'Тармақтары төмен бағытталған',
      symmetry: 'Oy осіне қатысты симметриялы',
      oppositeXRule: 'Қарама-қарсы x мәндерінде y мәндері бірдей',
      monotonicity: pos
        ? 'x ≤ 0 болғанда кемиді, x ≥ 0 болғанда өседі'
        : 'x ≤ 0 болғанда өседі, x ≥ 0 болғанда кемиді',
      passesOrigin: true,
      originNote: 'Координаталар басы (0; 0) — парабола төбесі'
    };
  }
  if (type === 'ax3') {
    return {
      graphName: 'Кубтық парабола',
      domain: 'x — кез келген сан',
      range: 'y — кез келген сан',
      quadrants: pos ? 'I және III ширек' : 'II және IV ширек',
      branchDir: pos ? 'Солдан оңға қарай жоғары өрлейді' : 'Солдан оңға қарай төмен түседі',
      symmetry: 'Координаталар басы (0; 0) нүктесіне қатысты симметриялы',
      oppositeXRule: 'Қарама-қарсы x мәндерінде y мәндері де қарама-қарсы',
      monotonicity: pos
        ? 'Барлық x мәндерінде өседі'
        : 'Барлық x мәндерінде кемиді',
      passesOrigin: true,
      originNote: 'Координаталар басы (0; 0) арқылы өтеді'
    };
  }
  if (type === 'inv') {
    return {
      graphName: 'Гипербола',
      domain: 'x ≠ 0 (0-ден басқа сандар)',
      range: 'y ≠ 0 (0-ден басқа сандар)',
      quadrants: pos ? 'I және III ширек' : 'II және IV ширек',
      branchDir: 'Екі бөлек тармақтан тұрады, осьтерді қимайды',
      symmetry: 'Координаталар басы (0; 0) нүктесіне қатысты симметриялы',
      oppositeXRule: 'Қарама-қарсы x мәндерінде y мәндері де қарама-қарсы',
      monotonicity: pos
        ? 'x < 0 және x > 0 әр бөлігінде кемиді'
        : 'x < 0 және x > 0 әр бөлігінде өседі',
      passesOrigin: false,
      originNote: '(0; 0) нүктесі арқылы өтпейді, координата осьтерін қимайды'
    };
  }
  throw new Error(`Unknown function type: ${type}`);
}

export function sampleCurveSegments(type, coeff, minX = -8, maxX = 8, minY = -9.5, maxY = 9.5, step = 0.04) {
  if (type === 'inv') {
    const left = [];
    const right = [];
    const minAbsX = Math.max(0.08, Math.abs(coeff) / (maxY * 1.4));
    for (let x = minX; x <= -minAbsX + 1e-9; x += step) {
      const y = evalFunc('inv', coeff, x);
      if (y !== null && y >= minY && y <= maxY) left.push({ x, y });
    }
    const exactLeftX = -Math.abs(coeff) / maxY;
    if (exactLeftX >= minX && exactLeftX <= -0.05) {
      const yEdge = evalFunc('inv', coeff, exactLeftX);
      if (yEdge !== null && (left.length === 0 || Math.abs(left[left.length - 1].x - exactLeftX) > 0.01)) {
        left.push({ x: exactLeftX, y: yEdge });
      }
    }
    const exactRightX = Math.abs(coeff) / maxY;
    if (exactRightX <= maxX && exactRightX >= 0.05) {
      const yEdge = evalFunc('inv', coeff, exactRightX);
      if (yEdge !== null) right.push({ x: exactRightX, y: yEdge });
    }
    for (let x = minAbsX; x <= maxX + 1e-9; x += step) {
      const y = evalFunc('inv', coeff, x);
      if (y !== null && y >= minY && y <= maxY) {
        if (right.length === 0 || x > right[right.length - 1].x + 0.005) {
          right.push({ x, y });
        }
      }
    }
    return [left, right].filter((seg) => seg.length >= 2);
  }

  const segments = [];
  let current = [];
  for (let x = minX; x <= maxX + 1e-9; x += step) {
    const cleanX = Math.abs(x) < 1e-9 ? 0 : x;
    const y = evalFunc(type, coeff, cleanX);
    if (y !== null && y >= minY && y <= maxY) {
      current.push({ x: cleanX, y });
    } else if (current.length > 0) {
      if (current.length >= 2) segments.push(current);
      current = [];
    }
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

export function snapCoeffForType(type, currentCoeff, useStage1Set = false) {
  const list = (useStage1Set ? STAGE1_COEFF_SETS : COEFF_SETS)[type];
  if (!list || list.length === 0) return 1;
  if (!currentCoeff || currentCoeff === 0) {
    const posOptions = list.filter((v) => v > 0);
    return posOptions[0];
  }
  const sameSign = list.filter((v) => Math.sign(v) === Math.sign(currentCoeff));
  const pool = sameSign.length > 0 ? sameSign : list;
  let best = pool[0];
  let bestDiff = Math.abs(pool[0] - currentCoeff);
  for (const v of pool) {
    const d = Math.abs(v - currentCoeff);
    if (d < bestDiff) {
      best = v;
      bestDiff = d;
    }
  }
  return best;
}
