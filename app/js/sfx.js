// 효과음과 배경 음악. 소리 파일 없이 기기에서 바로 만들어 낸다(Web Audio).
// 실로폰·종 같은 음색(여러 배음 + 자연스러운 감쇠)에 방 울림(리버브)을 섞어 부드럽게 들리게 한다.
const KEY = 'jua-sound', MUSIC_KEY = 'jua-music';
let ctx = null, master = null, wet = null;
let on = localStorage.getItem(KEY) !== 'off';
let musicOn = localStorage.getItem(MUSIC_KEY) !== 'off';
let musicAllowed = true;   // 영어 읽어 주는 동안에는 음악을 멈춘다
let musicTimer = null;

export const isOn = () => on;
export const isMusicOn = () => musicOn;

export function toggle() {
  on = !on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) sfx.tap();
  syncMusic();
  return on;
}

export function toggleMusic() {
  musicOn = !musicOn;
  localStorage.setItem(MUSIC_KEY, musicOn ? 'on' : 'off');
  syncMusic();
  return musicOn;
}

export function setMusicScene(allowed) { musicAllowed = allowed; syncMusic(); }

// 브라우저는 화면을 한 번 누른 뒤에야 소리를 허용한다.
function ready() {
  if (!on) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
    // 방 울림: 서서히 줄어드는 잡음을 울림 모양으로 쓴다
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.22;
    wet.connect(verb).connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function out(node, reverb = 1) {
  node.connect(master);
  if (reverb > 0) { const send = ctx.createGain(); send.gain.value = reverb; node.connect(send).connect(wet); }
}

// 한 개의 소리 줄기: 주파수 변화(to)와 감쇠를 가진 파형
function partial(freq, dur, { type = 'sine', vol = 0.1, at = 0, to = null, attack = 0.006, reverb = 1 } = {}) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.9);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); out(g, reverb);
  o.start(t); o.stop(t + dur + 0.05);
}

// 실로폰/종: 기본음 + 배음들이 서로 다른 속도로 사라진다
function bell(freq, { vol = 0.14, at = 0, dur = 0.9 } = {}) {
  partial(freq, dur, { vol, at });
  partial(freq * 2, dur * 0.55, { vol: vol * 0.32, at });
  partial(freq * 3.01, dur * 0.3, { vol: vol * 0.14, at });
  partial(freq * 5.4, 0.06, { vol: vol * 0.12, at, reverb: 0 }); // 채가 닿는 '딱' 소리
}

// 나무 실로폰(마림바): 더 짧고 둥근 소리
function marimba(freq, { vol = 0.16, at = 0 } = {}) {
  partial(freq, 0.32, { vol, at });
  partial(freq * 4, 0.07, { vol: vol * 0.22, at });
}

// 물방울 '뽁': 음이 순간적으로 올라간다
function bloop(freq, { vol = 0.12, at = 0 } = {}) {
  partial(freq, 0.13, { vol, at, to: freq * 2.1, attack: 0.004, reverb: 0.6 });
}

function noise(dur, { vol = 0.1, at = 0, freq = 900, q = 1, sweepTo = null, reverb = 0.4 } = {}) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g); out(g, reverb);
  src.start(t);
}

const vibrate = p => { try { if (on && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 진동 없는 기기 */ } };

// 도 레 미 솔 라(5음 음계)는 아무렇게나 눌러도 어울린다. 숫자판 0~9에 하나씩 붙인다.
const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568 };

export const sfx = {
  tap() { partial(520, 0.07, { vol: 0.09, to: 340, reverb: 0.3 }); noise(0.02, { vol: 0.04, freq: 2500, reverb: 0 }); vibrate(8); },
  key(k) { marimba(PENTA[Number(k)] ?? 440, { vol: 0.13 }); vibrate(6); },
  stepOk() { bell(N.G5, { vol: 0.11, dur: 0.5 }); bell(N.C6, { vol: 0.11, at: 0.08, dur: 0.7 }); vibrate(12); },
  correct() {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => bell(f, { at: i * 0.085, vol: 0.13 }));
    [N.E6, N.G6, N.C6 * 2].forEach((f, i) => bell(f, { at: 0.36 + i * 0.07, vol: 0.045, dur: 0.6 })); // 반짝이
    vibrate([15, 40, 25]);
  },
  wrong() { marimba(330, { vol: 0.13 }); marimba(262, { vol: 0.13, at: 0.13 }); vibrate(30); },
  coin() { bell(1976, { vol: 0.07, at: 0.3, dur: 0.25 }); bell(2637, { vol: 0.08, at: 0.38, dur: 0.8 }); },
  swish() { noise(0.35, { vol: 0.07, freq: 500, sweepTo: 3200, q: 1.5 }); },
  munch() {
    [0, 0.17, 0.34].forEach((at, i) => {
      noise(0.07, { at, vol: 0.2, freq: 1400 - i * 150, q: 0.8, reverb: 0.15 });
      partial(170, 0.06, { at, vol: 0.07, to: 110, reverb: 0 });
    });
    vibrate([10, 60, 10, 60, 10]);
  },
  bubbles() { for (let i = 0; i < 8; i++) bloop(380 + Math.random() * 700, { at: i * 0.065 + Math.random() * 0.03, vol: 0.09 }); noise(0.5, { vol: 0.03, freq: 5000, q: 0.6 }); vibrate(15); },
  squeak() {
    partial(980, 0.09, { vol: 0.09, to: 1560, type: 'triangle', reverb: 0.5 });
    partial(1320, 0.13, { vol: 0.08, at: 0.1, to: 1050, type: 'triangle', reverb: 0.5 });
    vibrate(10);
  },
  // 동물마다 다른 목소리
  voice(type) {
    const v = {
      hedgehog: () => sfx.squeak(),
      rabbit: () => { partial(1250, 0.07, { vol: 0.08, to: 1700, type: 'triangle' }); partial(1500, 0.07, { vol: 0.08, at: 0.09, to: 1900, type: 'triangle' }); },
      otter: () => { [0, 0.09, 0.18].forEach((at, i) => partial(820 + i * 90, 0.07, { vol: 0.09, at, to: 1150, type: 'triangle' })); },
      redpanda: () => { partial(640, 0.16, { vol: 0.1, to: 900, type: 'triangle' }); partial(900, 0.14, { vol: 0.08, at: 0.15, to: 620, type: 'triangle' }); },
      penguin: () => { [0, 0.16].forEach(at => { partial(420, 0.13, { vol: 0.07, at, to: 520, type: 'sawtooth', reverb: 0.4 }); partial(840, 0.13, { vol: 0.03, at, to: 1040 }); }); },
      eagle: () => { partial(2300, 0.22, { vol: 0.07, to: 1500 }); partial(2500, 0.3, { vol: 0.07, at: 0.2, to: 1350 }); },
    }[type] || (() => sfx.squeak());
    v(); vibrate(10);
  },
  no() { marimba(294, { vol: 0.1 }); marimba(277, { vol: 0.1, at: 0.11 }); },
  pop() { bloop(520, { vol: 0.12 }); },
  fanfare() {
    [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(f, { at: i * 0.11, vol: 0.13 }));
    [N.C5, N.G5, N.C6, N.E6, N.G6].forEach(f => bell(f, { at: 0.62, vol: 0.075, dur: 1.6 }));
    for (let i = 0; i < 6; i++) bell(1568 + Math.random() * 1500, { at: 0.75 + i * 0.09, vol: 0.03, dur: 0.5 });
    vibrate([20, 50, 20, 50, 60]);
  },
};

// 배경 음악: 오르골처럼 5음 음계에서 천천히, 매번 조금씩 다르게 흘러나온다.
const TUNE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
let last = 4;
function musicStep() {
  if (document.visibilityState === 'visible' && ready()) {
    last = Math.max(0, Math.min(TUNE.length - 1, last + Math.floor(Math.random() * 5) - 2)); // 가까운 음으로 움직인다
    bell(TUNE[last], { vol: 0.03, dur: 1.4 });
    if (Math.random() < 0.3) bell(TUNE[Math.max(0, last - 2)] / 2, { vol: 0.026, dur: 2 });
  }
  musicTimer = setTimeout(musicStep, [420, 420, 840, 840, 1260][Math.floor(Math.random() * 5)]);
}

function syncMusic() {
  const should = on && musicOn && musicAllowed && Boolean(ctx);
  if (should && !musicTimer) musicTimer = setTimeout(musicStep, 600);
  if (!should && musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
}

// 첫 터치 때 소리 장치를 켜고 음악을 시작한다.
document.addEventListener('pointerdown', () => { if (ready()) syncMusic(); }, { passive: true });
