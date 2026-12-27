// A small synthetic "aah" on the five notes of Mohanam: sa ri ga pa dha.
const RATIO = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
let ctx, out;
export function sing(i) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
    const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    echo.delayTime.value = 0.29; fb.gain.value = 0.36; wet.gain.value = 0.3;
    out.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(ctx.destination);
  }
  ctx.resume();
  const t = ctx.currentTime, f = 174.6 * RATIO[i];
  const osc = ctx.createOscillator(), vib = ctx.createOscillator(), depth = ctx.createGain(), env = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f * 0.955, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.09);
  vib.frequency.value = 5.4;
  depth.gain.setValueAtTime(0, t + 0.2); depth.gain.linearRampToValueAtTime(f * 0.011, t + 0.6);
  vib.connect(depth); depth.connect(osc.frequency);
  env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.5, t + 0.07);
  env.gain.setTargetAtTime(0, t + 0.6, 0.28); env.connect(out);
  for (const [hz, q, g] of [[710, 7, 1], [1130, 9, 0.6], [2600, 11, 0.22]]) {
    const b = ctx.createBiquadFilter(), a = ctx.createGain();
    b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; a.gain.value = g;
    osc.connect(b); b.connect(a); a.connect(env);
  }
  osc.start(t); vib.start(t); osc.stop(t + 2.4); vib.stop(t + 2.4);
}
