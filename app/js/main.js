import { state, subscribe, commit, tick, startFarm, feed, wash, pet, resetAll } from './store.js';
import { APP_VERSION, ROUND_SIZE, DAILY_ROUNDS, rankOf, stageOf, HAPPY_LINES } from './data.js';
import { hedgehogSVG } from './hedgehog.js';
import { makeRound } from './math.js';
import { sfx, toggle as toggleSound, isOn as soundOn } from './sfx.js';
import { burst, floatUp, rise, fly, confetti, center } from './fx.js';
import { initSync, getConfig, setConfig, getStatus, onStatus, isBuiltIn, join } from './sync.js';

const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let view = 'farm';          // farm | subjects | study | result | settings
let flash = null;           // 잠깐 보여 주는 표정: {mood, until}
let toast = null;
let round = null;           // 진행 중인 사육 업무(문제 묶음)

const animal = () => state.animals[0];

function go(v) { view = v; render(); }

function showToast(msg) {
  toast = msg; render();
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => { toast = null; render(); }, 1800);
}

function setFlash(mood, ms = 1600) {
  flash = { mood, until: Date.now() + ms };
  setTimeout(render, ms + 30);
}

function moodOf(a) {
  if (flash && flash.until > Date.now()) return flash.mood;
  if (a.fullness < 35) return 'hungry';
  if (a.clean < 35) return 'dirty';
  const h = new Date().getHours();
  if (h >= 22 || h < 6) return 'sleep'; // 밤에는 잔다
  return 'happy';
}

function lineOf(a, mood) {
  if (mood === 'eating') return '냠냠, 맛있어요!';
  if (mood === 'love') return '헤헤, 기분 좋아요 💛';
  if (mood === 'hungry') return '배고파요… 먹이 주세요 🍎';
  if (mood === 'dirty') return '씻고 싶어요 🫧';
  if (mood === 'sleep') return '쿨쿨… 💤';
  return HAPPY_LINES[Math.floor(Date.now() / 9000) % HAPPY_LINES.length];
}

const bar = (label, icon, value, cls) => `
  <div class="stat"><span class="stat-ico">${icon}</span><span class="stat-name">${label}</span>
    <div class="meter ${cls}"><i style="width:${value}%"></i></div></div>`;

// ───────── 화면들 ─────────

function viewOnboard() {
  return `
  <main class="onboard card">
    <div class="onboard-hog">${hedgehogSVG({ mood: 'happy', stage: 0 })}</div>
    <h1>꼬마 사육사 농장</h1>
    <p class="sub">아기 고슴도치가 사육사님을 기다리고 있어요!</p>
    <label>사육사 이름<input id="keeperName" maxlength="8" placeholder="내 이름" autocomplete="off"></label>
    <label>고슴도치 이름<input id="animalName" maxlength="8" placeholder="예: 밤톨이" autocomplete="off"></label>
    <button class="btn primary big" data-act="start">농장 시작하기</button>
    ${isBuiltIn() ? '<button class="link" data-act="joinView">다른 기기에 농장이 있어요</button>' : ''}
  </main>`;
}

function viewJoin() {
  return `
  <main class="onboard card">
    <div class="onboard-hog">${hedgehogSVG({ mood: 'love', stage: 0 })}</div>
    <h2>농장 불러오기</h2>
    <p class="sub">다른 기기에서 정한 가족 코드를 적어 주세요.</p>
    <label>가족 코드<input id="joinCode" autocomplete="off" autocapitalize="off"></label>
    <button class="btn primary big" data-act="joinGo">불러오기</button>
    <button class="link" data-act="farm">처음부터 시작할래요</button>
  </main>`;
}

function topbar() {
  const r = rankOf(state.xp);
  const sync = { off: '', ok: '☁️', syncing: '🔄', error: '⚠️' }[getStatus()];
  return `
  <header class="topbar">
    <div class="rank">
      <span class="badge">${r.badge}</span>
      <div><b>${esc(state.keeper)}</b> <small>${r.name}</small>
        <div class="meter xp"><i style="width:${r.pct}%"></i></div></div>
    </div>
    <div class="wallet">
      <span>🪙 ${state.coins}</span><span>🍎 ${state.items.food}</span><span>🫧 ${state.items.soap}</span>
      <span class="sync">${sync}</span>
      <button class="icon-btn" data-act="sound" aria-label="소리">${soundOn() ? '🔊' : '🔇'}</button>
      <button class="icon-btn" data-act="settings" aria-label="설정">⚙️</button>
    </div>
  </header>`;
}

function viewFarm() {
  const a = animal(), mood = moodOf(a), st = stageOf(a.growth);
  const left = Math.max(0, DAILY_ROUNDS - state.daily.rounds);
  return `
  ${topbar()}
  <main class="farm">
    <section class="scene">
      <div class="sun"></div>
      <div class="cloud c1" style="animation-delay:-${(Date.now() / 1000) % 40}s"></div>
      <div class="cloud c2" style="animation-delay:-${(Date.now() / 1000 + 25) % 60}s"></div>
      <span class="butterfly b1" style="animation-delay:-${(Date.now() / 1000) % 14}s">🦋</span>
      <span class="butterfly b2" style="animation-delay:-${(Date.now() / 1000 + 5) % 19}s">🦋</span>
      <span class="flower f1">🌼</span><span class="flower f2">🌷</span><span class="flower f3">🌼</span><span class="flower f4">🌸</span>
      <div class="hill"></div>
      <div class="fence"></div>
      <div class="bubble">${lineOf(a, mood)}</div>
      <button class="hog-wrap ${mood}" data-act="pet" aria-label="쓰다듬기">
        ${hedgehogSVG({ mood, stage: st.index })}
      </button>
      <div class="nameplate">${esc(a.name)} <small>${st.name} 고슴도치</small></div>
    </section>

    <section class="panel">
      <div class="card stats">
        ${bar('배부름', '🍎', a.fullness, 'm-food')}
        ${bar('깨끗함', '🫧', a.clean, 'm-clean')}
        ${bar('기분', '💛', a.happy, 'm-happy')}
        ${bar(st.next ? `${st.next.name}까지` : '다 자랐어요', '🌱', st.pct, 'm-grow')}
      </div>
      <div class="care">
        <button class="btn care-btn" data-act="feed" ${state.items.food <= 0 ? 'data-empty' : ''}>🍎<b>먹이 주기</b><small>${state.items.food}개</small></button>
        <button class="btn care-btn" data-act="wash" ${state.items.soap <= 0 ? 'data-empty' : ''}>🫧<b>씻겨 주기</b><small>${state.items.soap}개</small></button>
        <button class="btn care-btn" data-act="pet">🤚<b>쓰다듬기</b><small>언제든지</small></button>
      </div>
      <button class="btn primary big" data-act="subjects">📋 사육 업무 하러 가기
        <small>${left > 0 ? `오늘 남은 업무 ${left}번` : '오늘 업무 끝! 연습만 할 수 있어요'}</small></button>
      <div class="soon">
        <span>🏡 분양소</span><span>🪴 농장 꾸미기</span><span>📖 동물 도감</span><span>💬 이야기하기</span>
        <em>곧 열려요</em>
      </div>
    </section>
  </main>`;
}

function viewSubjects() {
  return `
  ${topbar()}
  <main class="subjects">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>오늘은 어떤 업무를 할까요?</h2>
    <div class="subject-grid">
      <button class="card subject" data-act="math"><span>🍎</span><b>먹이 나누기</b><small>수학 · 나눗셈</small></button>
      <div class="card subject locked"><span>✏️</span><b>사육 일지 쓰기</b><small>국어 · 받아쓰기 (준비 중)</small></div>
      <div class="card subject locked"><span>📚</span><b>동물 책 읽기</b><small>영어 · 읽기 (준비 중)</small></div>
    </div>
  </main>`;
}

function viewStudy() {
  const p = round.problems[round.idx];
  // 지금 채우는 칸의 힌트만, 작은 화면에서 숫자판이 밀려나지 않게 가장 최근 것 하나만 보여 준다.
  const step = p.steps[Math.min(round.step, p.steps.length - 1)];
  const hints = round.hintLevel && round.feedback !== 'right' ? `<div class="hint">💡 ${step.hints[round.hintLevel - 1]}</div>` : '';
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'].map(k =>
    k === 'del' ? `<button class="key alt" data-act="key" data-k="del">←</button>`
      : k === 'ok' ? `<button class="key ok" data-act="key" data-k="ok">확인</button>`
        : `<button class="key" data-act="key" data-k="${k}">${k}</button>`).join('');
  const dots = round.problems.map((_, i) => `<i class="${i < round.idx ? 'done' : i === round.idx ? 'now' : ''}"></i>`).join('');
  return `
  <main class="study">
    <header class="study-top">
      <button class="back" data-act="quit">← 그만하기</button>
      <div class="dots">${dots}</div>
      <span class="buddy ${round.feedback || ''}">${round.practice ? '<small>연습</small>' : ''}${hedgehogSVG({ mood: round.feedback === 'right' ? 'love' : round.feedback === 'wrong' ? 'hungry' : 'happy', stage: 2 })}</span>
    </header>
    <section class="question card ${round.feedback || ''}">
      <p class="guide">${p.guide}</p>
      ${p.view(round.step, round.input)}
      ${hints}
      ${round.feedback === 'wrong' ? '<p class="again">괜찮아요, 다시 해 봐요!</p>' : ''}
      ${round.feedback === 'right' ? '<p class="great">정답! 🎉</p>' : ''}
    </section>
    <section class="answer">
      <div class="display ${round.feedback || ''}">${round.feedback === 'right' ? '⭕' : round.input || '<span>?</span>'}</div>
      <div class="keys">${keys}</div>
    </section>
  </main>`;
}

function viewResult() {
  const e = round.earned;
  return `
  <main class="result card">
    <div class="onboard-hog">${hedgehogSVG({ mood: 'love', stage: stageOf(animal().growth).index })}</div>
    <h2>업무 끝! 수고했어요 👏</h2>
    ${round.practice
      ? `<p class="sub">오늘 업무는 이미 다 했어요. 연습도 멋져요!</p>`
      : `<div class="rewards"><span>🍎 +${e.food}</span><span>🫧 +${e.soap}</span><span>🪙 +${e.coins}</span></div>
         <p class="sub">${esc(animal().name)}에게 먹이를 주러 가 볼까요?</p>`}
    <button class="btn primary big" data-act="farm">농장으로 가기</button>
    <button class="btn" data-act="math">한 번 더 하기</button>
  </main>`;
}

function viewSettings() {
  const cfg = getConfig() || {};
  return `
  <main class="settings card">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>부모님 설정</h2>
    <h3>기기 연동</h3>
    <p class="sub">태블릿과 휴대폰에 같은 값을 넣으면 같은 농장이 열립니다. 상태: <b>${{ off: '꺼짐', ok: '연결됨', syncing: '동기화 중', error: '연결 실패' }[getStatus()]}</b></p>
    ${isBuiltIn() ? '' : `<label>프로젝트 주소<input id="syncUrl" value="${esc(cfg.url || '')}" placeholder="https://xxxx.supabase.co" autocomplete="off"></label>
    <label>공개 키<input id="syncKey" value="${esc(cfg.key || '')}" autocomplete="off"></label>`}
    <label>가족 코드 (8자 이상)<input id="syncCode" value="${esc(cfg.code || '')}" autocomplete="off"></label>
    <button class="btn primary" data-act="saveSync">저장하고 연결</button>
    <h3>앱 버전</h3>
    <p class="sub">${APP_VERSION} <button class="link" data-act="update">새 버전 확인</button></p>
    <h3>초기화</h3>
    <button class="btn danger" data-act="reset">이 기기의 농장 처음부터 다시 시작</button>
  </main>`;
}

function render() {
  let html;
  if (!state.keeper) html = view === 'join' ? viewJoin() : viewOnboard();
  else if (view === 'subjects') html = viewSubjects();
  else if (view === 'study' && round) html = viewStudy();
  else if (view === 'result' && round) html = viewResult();
  else if (view === 'settings') html = viewSettings();
  else html = viewFarm();
  app.innerHTML = html + (toast ? `<div class="toast">${toast}</div>` : '');
}

// ───────── 문제 풀이 ─────────

function startRound() {
  round = {
    problems: makeRound(ROUND_SIZE, state.stats.solved),
    idx: 0, step: 0, input: '', hintLevel: 0, wrongs: 0, feedback: null, locked: false,
    practice: state.daily.rounds >= DAILY_ROUNDS,
    earned: { food: 0, soap: 0, coins: 0 },
  };
  go('study');
}

function submit() {
  if (round.locked || round.input === '') return;
  const p = round.problems[round.idx];
  const step = p.steps[round.step];
  if (Number(round.input) === step.answer && round.step + 1 < p.steps.length) {
    // 칸 하나를 맞혔고 아직 채울 칸이 남았다
    Object.assign(round, { step: round.step + 1, input: '', hintLevel: 0, feedback: null });
    render();
    sfx.stepOk();
    burst(center('.bx.now'), ['✨'], 4, 50);
  } else if (Number(round.input) === step.answer) {
    round.step++;
    round.input = '';
    round.locked = true;
    round.feedback = 'right';
    const first = round.wrongs === 0;
    state.stats.solved++;
    state.daily.solved++;
    if (first) state.stats.firstTry++;
    if (!round.practice) {
      const coins = first ? 3 : 1;
      state.items.food++; state.coins += coins; state.xp += first ? 5 : 3;
      round.earned.food++; round.earned.coins += coins;
    }
    commit();
    render();
    sfx.correct();
    const at = center('.display');
    burst(at, ['⭐', '✨', '🌟'], 12, 120);
    if (!round.practice) { sfx.coin(); rise({ x: at.x, y: at.y - 30 }, `🍎+1  🪙+${first ? 3 : 1}`); }
    setTimeout(nextProblem, 1300);
  } else {
    round.wrongs++;
    round.hintLevel = Math.min(step.hints.length, round.hintLevel + 1);
    round.feedback = 'wrong';
    round.input = '';
    render();
    sfx.wrong();
  }
}

function nextProblem() {
  if (round.idx + 1 < round.problems.length) {
    Object.assign(round, { idx: round.idx + 1, step: 0, input: '', hintLevel: 0, wrongs: 0, feedback: null, locked: false });
    render();
    return;
  }
  if (!round.practice) {
    state.items.soap++; state.coins += 5; state.daily.rounds++;
    round.earned.soap++; round.earned.coins += 5;
    commit();
  }
  go('result');
  sfx.fanfare();
  confetti(90);
}

// 자라서 단계가 바뀌면 크게 축하한다.
function growCheck(a, before) {
  const now = stageOf(a.growth);
  if (now.index <= before) return;
  setTimeout(() => {
    showToast(`🎉 ${esc(a.name)}가 ${now.name} 고슴도치가 됐어요!`);
    sfx.fanfare(); confetti(110);
    burst(center('.hog-wrap'), ['🌟', '🎉', '✨', '💛'], 16, 170);
  }, 900);
}

const QUIET = new Set(['feed', 'wash', 'pet', 'key', 'sound']); // 자기 소리가 따로 있는 버튼

// ───────── 버튼 동작 ─────────

const actions = {
  start() {
    const k = document.getElementById('keeperName').value.trim();
    const n = document.getElementById('animalName').value.trim();
    if (!k || !n) return showToast('이름을 모두 적어 주세요');
    startFarm(k, n);
    go('farm');
  },
  farm() { round = null; go('farm'); },
  joinView() { go('join'); },
  joinGo() {
    const code = document.getElementById('joinCode').value.trim();
    if (code.length < 8) return showToast('가족 코드는 8자 이상이에요');
    join(code).then(() => location.reload())
      .catch(e => showToast(e.message === 'empty' ? '이 코드로 저장된 농장이 없어요' : '연결하지 못했어요. 인터넷을 확인해 주세요'));
  },
  subjects() { go('subjects'); },
  settings() { go('settings'); },
  math() { startRound(); },
  quit() { round = null; go('farm'); },
  feed() {
    const a = animal(), before = stageOf(a.growth).index;
    if (state.items.food <= 0) { sfx.no(); return showToast('먹이가 없어요. 사육 업무를 하면 받을 수 있어요!'); }
    const from = center('[data-act="feed"]');
    if (!feed(a)) { sfx.no(); return showToast('배가 불러요! 조금 이따 주세요'); }
    render();
    fly(from, center('.hog-wrap'), '🍎').then(() => {
      setFlash('eating'); render();
      sfx.munch();
      burst(center('.hog-wrap'), ['🍎', '✨', '💛'], 8, 90);
      growCheck(a, before);
    });
  },
  wash() {
    const a = animal(), before = stageOf(a.growth).index;
    if (state.items.soap <= 0) { sfx.no(); return showToast('비누가 없어요. 업무 5문제를 끝내면 받아요!'); }
    if (!wash(a)) { sfx.no(); return showToast('이미 반짝반짝 깨끗해요 ✨'); }
    setFlash('love');
    showToast('뽀득뽀득 깨끗해졌어요 ✨');
    sfx.bubbles();
    floatUp(center('.hog-wrap'), ['🫧', '🫧', '✨'], 14, 200);
    growCheck(a, before);
  },
  pet() {
    pet(animal()); setFlash('love', 1200); render();
    sfx.squeak();
    const c = center('.hog-wrap');
    floatUp({ x: c.x, y: c.y - 40 }, ['💛', '💗', '🧡'], 5, 120);
  },
  sound() { toggleSound(); render(); },
  async update() {
    showToast('새 버전을 확인하고 있어요');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    } catch (e) { /* 그래도 새로 고침은 한다 */ }
    location.reload();
  },
  key(el) {
    if (round.locked) return;
    const k = el.dataset.k;
    if (k !== 'ok') sfx.key();
    if (k === 'ok') return submit();
    if (round.feedback === 'wrong') round.feedback = null;
    if (k === 'del') round.input = round.input.slice(0, -1);
    else if (round.input.length < 2) round.input = (round.input === '0' ? '' : round.input) + k;
    render();
  },
  saveSync() {
    const code = document.getElementById('syncCode').value.trim();
    if (isBuiltIn()) {
      if (!code) { setConfig(null); location.reload(); return; }
      if (code.length < 8) return showToast('가족 코드는 8자 이상으로 정해 주세요');
      if ((getConfig() || {}).code === code) return showToast('이미 이 코드로 연결되어 있어요');
      join(code).then(r => {
        showToast(r === 'loaded' ? '이 코드에 저장된 농장을 불러왔어요' : '저장했어요! 다른 기기에 같은 코드를 넣으면 열려요');
        setTimeout(() => location.reload(), 2000);
      }).catch(() => showToast('연결하지 못했어요. 인터넷을 확인해 주세요'));
      return;
    }
    const url = document.getElementById('syncUrl').value.trim();
    const key = document.getElementById('syncKey').value.trim();
    if (!url && !key && !code) { setConfig(null); location.reload(); return; }
    if (!/^https:\/\//.test(url) || !key || code.length < 8) return showToast('주소, 키, 8자 이상 가족 코드를 확인해 주세요');
    setConfig({ url, key, code });
    location.reload();
  },
  reset() {
    if (confirm('이 기기에 저장된 농장을 지우고 처음부터 시작할까요?')) { resetAll(); go('farm'); }
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || !actions[el.dataset.act]) return;
  if (!QUIET.has(el.dataset.act)) sfx.tap();
  actions[el.dataset.act](el);
});

// 다른 기기에서 받아온 값이 들어오면 화면을 다시 그린다(문제 푸는 중에는 건드리지 않는다).
subscribe(({ remote }) => { if (remote && view !== 'study') render(); });
onStatus(() => { if (view === 'farm' || view === 'settings') render(); });

tick();
setInterval(() => { tick(); if (view === 'farm') render(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); if (view === 'farm') render(); } });

initSync();
render();

// 새 버전이 올라오면 받아서 바로 바꿔 끼운다(문제 푸는 중에는 끝난 뒤에).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let pendingReload = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    if (view === 'study') pendingReload = true; else location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (pendingReload && view !== 'study') location.reload(); else check();
    });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}
