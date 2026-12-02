import { sampleCurveSegments, formatNumKz } from './math-engine.js';

const CURVE_PALETTE = {
  light: {
    bg: '#FFFFFF',
    gridMinor: '#EDF2F7',
    gridMajor: '#CBD5E1',
    axis: '#1E293B',
    axisLabel: '#334155',
    quadLabel: '#64748B',
    ax2: '#1D4ED8',
    ax3: '#7C3AED',
    inv: '#0F766E',
    ghost: '#64748B',
    targetFill: '#D97706',
    targetHit: '#15803D',
    targetMiss: '#DC2626',
    badgeBg: 'rgba(15, 23, 42, 0.9)',
    badgeText: '#F8FAFC',
    crosshair: 'rgba(29, 78, 216, 0.35)'
  },
  dark: {
    bg: '#0F172A',
    gridMinor: '#1E293B',
    gridMajor: '#334155',
    axis: '#E2E8F0',
    axisLabel: '#CBD5E1',
    quadLabel: '#94A3B8',
    ax2: '#60A5FA',
    ax3: '#C084FC',
    inv: '#2DD4BF',
    ghost: '#94A3B8',
    targetFill: '#FBBF24',
    targetHit: '#22C55E',
    targetMiss: '#F87171',
    badgeBg: 'rgba(248, 250, 252, 0.92)',
    badgeText: '#0F172A',
    crosshair: 'rgba(96, 165, 250, 0.4)'
  }
};

export function createGraphPlane(canvas, { minCoord = -8, maxCoord = 8, showQuadrantNames = true } = {}) {
  const ctx = canvas.getContext('2d');
  let state = {
    curves: [],
    points: [],
    hoverCoord: null,
    pulseProgress: null,
    showQuadrantNames
  };
  let animFrameId = null;

  function isDark() {
    return document.documentElement.classList.contains('dark');
  }

  function toPx(x, y, m) {
    const px = m.pad + ((x - minCoord) / m.span) * m.plotSize;
    const py = m.pad + ((maxCoord - y) / m.span) * m.plotSize;
    return { px, py };
  }

  function fromPx(px, py, m) {
    const x = minCoord + ((px - m.pad) / m.plotSize) * m.span;
    const y = maxCoord - ((py - m.pad) / m.plotSize) * m.span;
    return { x, y };
  }

  function render() {
    if (!canvas.isConnected && !canvas.width) return;
    const pal = isDark() ? CURVE_PALETTE.dark : CURVE_PALETTE.light;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(260, Math.round(rect.width || 420));
    const height = Math.max(260, Math.round(rect.height || width));

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    const size = Math.min(width, height);
    const offsetX = (width - size) / 2;
    const offsetY = (height - size) / 2;
    ctx.translate(offsetX, offsetY);

    const pad = 26;
    const plotSize = size - pad * 2;
    const span = maxCoord - minCoord;
    const m = { cssSize: size, pad, plotSize, span };

    // Grid lines (every 1 unit, major every 2 units)
    for (let i = minCoord; i <= maxCoord; i++) {
      const { px } = toPx(i, 0, m);
      const { py } = toPx(0, i, m);
      const isMajor = i % 2 === 0;
      ctx.strokeStyle = isMajor ? pal.gridMajor : pal.gridMinor;
      ctx.lineWidth = isMajor ? 1.1 : 0.75;

      ctx.beginPath();
      ctx.moveTo(px, pad);
      ctx.lineTo(px, size - pad);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pad, py);
      ctx.lineTo(size - pad, py);
      ctx.stroke();
    }

    // Quadrant labels in corners
    if (state.showQuadrantNames) {
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = pal.quadLabel;
      ctx.textAlign = 'right';
      ctx.fillText('I ширек', size - pad - 6, pad + 15);
      ctx.fillText('IV ширек', size - pad - 6, size - pad - 7);
      ctx.textAlign = 'left';
      ctx.fillText('II ширек', pad + 6, pad + 15);
      ctx.fillText('III ширек', pad + 6, size - pad - 7);
    }

    // Axes Ox and Oy
    const origin = toPx(0, 0, m);
    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad - 6, origin.py);
    ctx.lineTo(size - pad + 8, origin.py);
    ctx.moveTo(origin.px, size - pad + 6);
    ctx.lineTo(origin.px, pad - 8);
    ctx.stroke();

    // Arrowheads
    ctx.fillStyle = pal.axis;
    ctx.beginPath();
    ctx.moveTo(size - pad + 10, origin.py);
    ctx.lineTo(size - pad + 2, origin.py - 4.5);
    ctx.lineTo(size - pad + 2, origin.py + 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(origin.px, pad - 10);
    ctx.lineTo(origin.px - 4.5, pad - 2);
    ctx.lineTo(origin.px + 4.5, pad - 2);
    ctx.closePath();
    ctx.fill();

    // Unit tick marks at every integer, numeric labels every 2 units (prevents mobile overlap near 0)
    for (let t = minCoord; t <= maxCoord; t++) {
      if (t === 0) continue;
      const pX = toPx(t, 0, m);
      const pY = toPx(0, t, m);
      ctx.beginPath();
      ctx.moveTo(pX.px, origin.py - 3);
      ctx.lineTo(pX.px, origin.py + 3);
      ctx.moveTo(origin.px - 3, pY.py);
      ctx.lineTo(origin.px + 3, pY.py);
      ctx.stroke();
    }

    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = pal.axisLabel;
    const labelTicks = [-8, -6, -4, -2, 2, 4, 6, 8];
    for (const t of labelTicks) {
      const pX = toPx(t, 0, m);
      const pY = toPx(0, t, m);
      ctx.textAlign = 'center';
      ctx.fillText(String(t), pX.px, origin.py + 15);
      ctx.textAlign = 'right';
      ctx.fillText(String(t), origin.px - 6, pY.py + 4);
    }

    ctx.textAlign = 'right';
    ctx.fillText('0', origin.px - 5, origin.py + 14);
    ctx.font = 'italic 700 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('x', size - pad + 6, origin.py + 16);
    ctx.fillText('y', origin.px + 8, pad - 4);

    // Clip curves to plot box
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad - 2, pad - 2, plotSize + 4, plotSize + 4);
    ctx.clip();

    for (const c of state.curves) {
      if (!c || !c.coeff) continue;
      const color = c.color || pal[c.type] || pal.ax2;
      const segments = sampleCurveSegments(c.type, c.coeff, minCoord, maxCoord, minCoord - 1.2, maxCoord + 1.2, 0.03);

      ctx.strokeStyle = color;
      ctx.lineWidth = c.lineWidth || 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(c.dashed ? [7, 6] : []);

      for (const seg of segments) {
        if (seg.length < 2) continue;
        ctx.beginPath();
        seg.forEach((pt, idx) => {
          const { px, py } = toPx(pt.x, pt.y, m);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Optional curve tag (e.g. ① or ② when comparing two curves)
      if (c.curveTag && segments.length > 0) {
        const rightSeg = segments[segments.length - 1];
        const anchor = rightSeg.find((pt) => Math.abs(pt.x) >= 1.5 && Math.abs(pt.x) <= 6.5 && Math.abs(pt.y) <= 6.8)
          || rightSeg[Math.floor(rightSeg.length / 2)];
        if (anchor) {
          const { px, py } = toPx(anchor.x, anchor.y, m);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 12px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(c.curveTag, px, py + 4);
        }
      }

      // Laser pulse dot along curve segments
      if (state.pulseProgress !== null && !c.dashed) {
        const allPts = segments.flat();
        if (allPts.length > 0) {
          const idx = Math.min(allPts.length - 1, Math.floor(state.pulseProgress * allPts.length));
          const pt = allPts[idx];
          const { px, py } = toPx(pt.x, pt.y, m);
          ctx.beginPath();
          ctx.arc(px, py, 9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#FACC15';
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // Target / highlighted points
    for (const pt of state.points) {
      const { px, py } = toPx(pt.x, pt.y, m);
      let fill = pal.targetFill;
      if (pt.status === 'hit') fill = pal.targetHit;
      else if (pt.status === 'miss') fill = pal.targetMiss;

      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = pt.status === 'hit'
        ? 'rgba(34, 197, 94, 0.26)'
        : pt.status === 'miss'
          ? 'rgba(239, 68, 68, 0.25)'
          : 'rgba(245, 158, 11, 0.24)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.bg;
      ctx.stroke();

      if (pt.label) {
        const txt = `${pt.label}(${formatNumKz(pt.x)}; ${formatNumKz(pt.y)})`;
        ctx.font = '600 12px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(txt).width + 12;
        const th = 22;
        let bx = pt.x >= 0 ? px + 9 : px - tw - 9;
        let by = pt.y >= 0 ? py - th - 6 : py + 8;
        bx = Math.max(pad + 2, Math.min(size - pad - tw - 2, bx));
        by = Math.max(pad + 2, Math.min(size - pad - th - 2, by));

        ctx.fillStyle = pal.badgeBg;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, th, 6);
        ctx.fill();

        ctx.fillStyle = pal.badgeText;
        ctx.textAlign = 'left';
        ctx.fillText(txt, bx + 6, by + 15);
      }
    }

    // Hover coordinate readout
    if (state.hoverCoord) {
      const { x, y } = state.hoverCoord;
      const { px, py } = toPx(x, y, m);
      ctx.strokeStyle = pal.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, pad);
      ctx.lineTo(px, size - pad);
      ctx.moveTo(pad, py);
      ctx.lineTo(size - pad, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = pal.axis;
      ctx.fill();

      const coordText = `(${formatNumKz(x)}; ${formatNumKz(y)})`;
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      const cw = ctx.measureText(coordText).width + 12;
      ctx.fillStyle = pal.badgeBg;
      ctx.beginPath();
      ctx.roundRect(pad + 6, size - pad - 28, cw, 22, 6);
      ctx.fill();
      ctx.fillStyle = pal.badgeText;
      ctx.textAlign = 'left';
      ctx.fillText(coordText, pad + 12, size - pad - 13);
    }

    ctx.restore();
  }

  function handlePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const size = Math.min(rect.width, rect.height);
    const offsetX = (rect.width - size) / 2;
    const offsetY = (rect.height - size) / 2;
    const localX = clientX - rect.left - offsetX;
    const localY = clientY - rect.top - offsetY;
    const m = { cssSize: size, pad: 26, plotSize: size - 52, span: maxCoord - minCoord };
    const raw = fromPx(localX, localY, m);
    if (raw.x < minCoord || raw.x > maxCoord || raw.y < minCoord || raw.y > maxCoord) {
      if (state.hoverCoord) {
        state.hoverCoord = null;
        render();
      }
      return;
    }
    const snappedX = Math.round(raw.x * 2) / 2;
    const snappedY = Math.round(raw.y * 2) / 2;
    state.hoverCoord = { x: snappedX, y: snappedY };
    render();
  }

  canvas.addEventListener('pointermove', (e) => handlePointer(e.clientX, e.clientY));
  canvas.addEventListener('pointerleave', () => {
    state.hoverCoord = null;
    render();
  });

  window.addEventListener('resize', render);
  window.addEventListener('themechange', render);

  function setScene(next) {
    state = { ...state, ...next };
    render();
  }

  function cancelPulse() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (state.pulseProgress !== null) {
      state.pulseProgress = null;
      render();
    }
  }

  function animatePulse(onDone) {
    cancelPulse();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      if (onDone) onDone();
      return;
    }
    const start = performance.now();
    const dur = 520;
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      state.pulseProgress = t;
      render();
      if (t < 1) {
        animFrameId = requestAnimationFrame(step);
      } else {
        animFrameId = null;
        state.pulseProgress = null;
        render();
        if (onDone) onDone();
      }
    }
    animFrameId = requestAnimationFrame(step);
  }

  return {
    setScene,
    render,
    animatePulse,
    cancelPulse
  };
}
