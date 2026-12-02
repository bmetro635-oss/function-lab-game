export function createSoundController() {
  let enabled = true;
  let ctx = null;

  function ensureCtx() {
    if (!enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration = 0.1, type = 'sine', startOffset = 0, gainVal = 0.08) {
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      if (enabled) tone(587.33, 0.07, 'triangle', 0, 0.06);
      return enabled;
    },
    tick() {
      tone(520, 0.045, 'triangle', 0, 0.04);
    },
    success() {
      tone(523.25, 0.11, 'triangle', 0, 0.09);
      tone(659.25, 0.12, 'triangle', 0.08, 0.09);
      tone(783.99, 0.18, 'triangle', 0.16, 0.1);
    },
    wrong() {
      tone(246.94, 0.14, 'sawtooth', 0, 0.05);
      tone(220.0, 0.18, 'sawtooth', 0.11, 0.05);
    },
    fanfare() {
      tone(523.25, 0.12, 'triangle', 0, 0.09);
      tone(659.25, 0.12, 'triangle', 0.1, 0.09);
      tone(783.99, 0.12, 'triangle', 0.2, 0.09);
      tone(1046.5, 0.28, 'triangle', 0.3, 0.11);
    }
  };
}
