// 효과음. 소리 파일 없이 기기에서 바로 만들어 낸다(Web Audio).
const KEY = 'jua-sound';
let ctx = null;
let on = localStorage.getItem(KEY) !== 'off';

export const isOn = () => on;
export function toggle() {
  on = !on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) sfx.tap();
  return on;
}

// 브라우저는 화면을 한 번 누른 뒤에야 소리를 허용한다.
function ready() {
  if (!on) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, to = null } = {}) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.1, at = 0, freq = 900 } = {}) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

const vibrate = p => { try { if (on && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 진동 없는 기기 */ } };

export const sfx = {
  tap() { tone(700, 0.06, { type: 'triangle', vol: 0.07 }); vibrate(8); },
  key() { tone(560, 0.05, { type: 'triangle', vol: 0.06 }); vibrate(6); },
  correct() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.13, at: i * 0.08 }));
    vibrate([15, 40, 25]);
  },
  stepOk() { tone(784, 0.09, { type: 'triangle', vol: 0.1 }); tone(1047, 0.12, { type: 'triangle', vol: 0.1, at: 0.07 }); vibrate(12); },
  wrong() { tone(330, 0.22, { vol: 0.1, to: 240 }); vibrate(30); },
  coin() { tone(988, 0.08, { type: 'square', vol: 0.04, at: 0.3 }); tone(1319, 0.2, { type: 'square', vol: 0.04, at: 0.38 }); },
  munch() { [0, 0.16, 0.32].forEach(at => { noise(0.09, { at, vol: 0.16, freq: 700 }); tone(190, 0.07, { type: 'square', vol: 0.03, at }); }); vibrate([10, 60, 10, 60, 10]); },
  bubbles() { for (let i = 0; i < 7; i++) { const f = 500 + Math.random() * 900; tone(f, 0.1, { vol: 0.07, at: i * 0.07, to: f * 1.6 }); } vibrate(15); },
  squeak() { tone(900, 0.1, { vol: 0.08, to: 1500 }); tone(1200, 0.12, { vol: 0.07, at: 0.11, to: 1700 }); vibrate(10); },
  no() { tone(300, 0.09, { vol: 0.07 }); tone(260, 0.12, { vol: 0.07, at: 0.1 }); },
  fanfare() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.13, at: i * 0.11 }));
    [523, 784, 1047, 1568].forEach(f => tone(f, 0.7, { type: 'triangle', vol: 0.07, at: 0.6 }));
    vibrate([20, 50, 20, 50, 60]);
  },
};
