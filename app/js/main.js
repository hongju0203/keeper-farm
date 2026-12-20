import { state, subscribe, commit, tick, startFarm, feed, wash, pet, resetAll, adopt, selectAnimal, buyDecor, placeDecor, storeDecor } from './store.js';
import { APP_VERSION, ROUND_SIZE, RANKS, ANIMALS, DECOR, rankOf, stageOf, HAPPY_LINES } from './data.js';
import { animalImg } from './animal.js';
import { makeRound, explainSteps, keyOf, remake } from './math.js';
import { makeEnglishRound, makeQuestion } from './english.js';
import { speak } from './speak.js';
import { GAMES, startGame } from './play.js';
import { startFrolic } from './frolic.js';
import { sfx, toggle as toggleSound, isOn as soundOn, toggleMusic, isMusicOn, setMusicScene } from './sfx.js';
import { burst, floatUp, rise, fly, confetti, center } from './fx.js';
import { initSync, getConfig, setConfig, getStatus, onStatus, isBuiltIn, join } from './sync.js';

const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 이름 뒤 조사: 받침이 있으면 "이", 없으면 "가"
function iga(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${name}(이)가`;
  return `${name}${code % 28 ? '이' : '가'}`;
}

// "~로/으로": 받침이 없거나 ㄹ 받침이면 "로"
function ro(word) {
  const jong = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return `${word}${jong === 0 || jong === 8 ? '로' : '으로'}`;
}

// "~와/과"
function wa(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return code < 0 || code > 11171 ? '와(과)' : code % 28 ? '과' : '와';
}

let view = 'farm';          // farm | subjects | study | eng | result | settings | adopt | decor | book | join
let flash = null;           // 잠깐 보여 주는 표정: {id, mood, until}
let toast = null;
let round = null;           // 진행 중인 사육 업무(문제 묶음)
let explain = null;         // 원리 설명 창: {steps, i, title}
let adopting = null;
let parentOk = false;       // 부모님 비밀번호를 통과했는지(농장으로 돌아가면 다시 잠긴다)
let game = null;            // 진행 중인 놀이: {kind, stop}
let played = null;          // 방금 끝난 놀이 결과
const tickets = () => state.items.ticket ?? 1; // 놀이 티켓(처음에 1장)        // 분양소에서 이름을 짓고 있는 동물 종류

const animal = () => state.animals.find(a => a.id === state.active) || state.animals[0];
const kindOf = a => ANIMALS[a.type] || ANIMALS.hedgehog;

function go(v) { view = v; explain = null; setMusicScene(v !== 'eng'); render(); } // 영어를 읽어 줄 때는 음악을 멈춘다

function showToast(msg) {
  toast = msg; render();
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => { toast = null; render(); }, 2000);
}

function setFlash(mood, ms = 1600) {
  flash = { id: animal().id, mood, until: Date.now() + ms };
  setTimeout(render, ms + 30);
}

function moodOf(a) {
  if (flash && flash.id === a.id && flash.until > Date.now()) return flash.mood;
  if (a.fullness < 35) return 'hungry';
  if (a.clean < 35) return 'dirty';
  const h = new Date().getHours();
  if (h >= 22 || h < 6) return 'sleep'; // 밤에는 잔다
  return 'happy';
}

function lineOf(a, mood) {
  if (mood === 'eating') return '냠냠, 맛있어요!';
  if (mood === 'love') return '헤헤, 기분 좋아요 💛';
  if (mood === 'hungry') return `배고파요… 먹이 주세요 ${kindOf(a).food}`;
  if (mood === 'dirty') return '씻고 싶어요 🫧';
  if (mood === 'sleep') return '쿨쿨… 💤';
  return HAPPY_LINES[Math.floor(Date.now() / 9000) % HAPPY_LINES.length];
}

const bar = (label, icon, value, cls) => `
  <div class="stat"><span class="stat-ico">${icon}</span><span class="stat-name">${label}</span>
    <div class="meter ${cls}"><i data-k="${cls}" style="width:${value}%"></i></div></div>`;

// ───────── 화면들 ─────────

function viewOnboard() {
  return `
  <main class="onboard card">
    <div class="onboard-hog">${animalImg({ mood: 'happy', stage: 2 })}</div>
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
    <div class="onboard-hog">${animalImg({ mood: 'love', stage: 2 })}</div>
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
      <button class="purse" data-act="guideView" aria-label="보상 안내"><span>🪙 ${state.coins}</span><span>🍎 ${state.items.food}</span><span>🫧 ${state.items.soap}</span><span>🎟️ ${tickets()}</span></button>
      <span class="sync">${sync}</span>
      <button class="icon-btn ${soundOn() && isMusicOn() ? '' : 'off'}" data-act="music" aria-label="배경 음악">🎵</button>
      <button class="icon-btn" data-act="sound" aria-label="소리">${soundOn() ? '🔊' : '🔇'}</button>
      <button class="icon-btn" data-act="settings" aria-label="설정">⚙️</button>
    </div>
  </header>`;
}

// 농장 그림. edit=true 는 꾸미기 화면(물건을 끌어 옮길 수 있고 동물은 눌리지 않는다).
function sceneHTML(edit = false) {
  const a = animal(), mood = moodOf(a), st = stageOf(a.growth);
  const t = Date.now() / 1000;
  const h = new Date().getHours(), sky = h >= 20 || h < 6 ? 'night' : h >= 17 ? 'eve' : '';
  const sig = `${a.id}:${mood}`, changed = !edit && sceneHTML.sig !== undefined && sceneHTML.sig !== sig;
  if (!edit) sceneHTML.sig = sig;
  const extras = sky === 'night'
    ? [[8, 10], [22, 24], [37, 8], [52, 20], [66, 12], [80, 30], [15, 38], [45, 36], [92, 16]].map(([x, y], i) => `<span class="star" style="left:${x}%;top:${y}%;animation-delay:-${(i * 0.7) % 3}s">✦</span>`).join('')
    : [[14, 16], [34, 30], [58, 10], [74, 34]].map(([x, y], i) => `<span class="spark" style="left:${x}%;top:${y}%;animation-delay:-${i * 1.1}s">✨</span>`).join('');
  const grass = [[4, 0], [17, 3], [31, 0], [68, 2], [83, 0], [95, 3]].map(([x, y], i) => `<span class="grass" style="left:${x}%;bottom:${y}%">${i % 3 === 1 ? '🌼' : '🌱'}</span>`).join('');
  const decor = Object.entries(state.decor.placed).filter(([id]) => DECOR[id]).map(([id, p]) =>
    `<img class="decor-item" data-id="${id}" src="img/decor/${id}.webp" style="left:${p.x}%;top:${p.y}%;width:${DECOR[id].w}%" alt="" draggable="false">`).join('');
  const others = state.animals.filter(o => o.id !== a.id).slice(0, 5).map((o, i) => `
    <button class="other o${i} ${['happy', 'love', 'eating'].includes(moodOf(o)) ? 'play' : ''}" data-act="select" data-id="${o.id}" aria-label="${esc(o.name)}">
      ${animalImg({ type: o.type, mood: moodOf(o), stage: stageOf(o.growth).index })}<small>${esc(o.name)}</small>
    </button>`).join('');
  return `
    <section class="scene ${sky} ${edit ? 'editing' : ''}" id="scene">
      <div class="sun"></div>
      <div class="cloud c1" style="animation-delay:-${t % 40}s"></div>
      <div class="cloud c2" style="animation-delay:-${(t + 25) % 60}s"></div>
      <span class="butterfly b1" style="animation-delay:-${t % 14}s">🦋</span>
      <span class="butterfly b2" style="animation-delay:-${(t + 5) % 19}s">🦋</span>
      ${extras}
      <div class="hill"></div>
      <div class="fence"></div>
      ${grass}
      ${decor}
      ${edit ? '' : others}
      ${edit ? '' : `<div class="bubble">${lineOf(a, mood)}</div>`}
      <button class="hog-wrap ${mood} ${changed ? 'changed' : ''}" data-act="pet" aria-label="쓰다듬기">
        ${animalImg({ type: a.type, mood, stage: st.index })}
        ${mood === 'sleep' ? '<span class="zzz"><i>z</i><i>z</i><i>Z</i></span>' : ''}
      </button>
      <div class="nameplate">${esc(a.name)} <small>${st.name} ${kindOf(a).name}</small></div>
    </section>`;
}

function viewFarm() {
  const a = animal(), st = stageOf(a.growth), k = kindOf(a);
  return `
  ${topbar()}
  <main class="farm">
    ${sceneHTML()}
    <section class="panel">
      <div class="card stats">
        ${bar('배부름', k.food, a.fullness, 'm-food')}
        ${bar('깨끗함', '🫧', a.clean, 'm-clean')}
        ${bar('기분', '💛', a.happy, 'm-happy')}
        ${bar(st.next ? `${st.next.name}까지` : '다 자랐어요', '🌱', st.pct, 'm-grow')}
      </div>
      <div class="care">
        <button class="btn care-btn" data-act="feed" ${state.items.food <= 0 ? 'data-empty' : ''}>${k.food}<b>먹이 주기</b><small>${state.items.food}개</small></button>
        <button class="btn care-btn" data-act="wash" ${state.items.soap <= 0 ? 'data-empty' : ''}>🫧<b>씻겨 주기</b><small>${state.items.soap}개</small></button>
        <button class="btn care-btn" data-act="pet">🤚<b>쓰다듬기</b><small>언제든지</small></button>
      </div>
      <button class="btn primary big" data-act="subjects">📋 사육 업무 하러 가기
        <small>${state.daily.rounds ? `오늘 ${state.daily.rounds}번 했어요! 할 때마다 보상을 받아요` : '할 때마다 먹이와 코인을 받아요'}</small></button>
      <div class="links"><button class="link" data-act="guideView">❓ 보상 받는 법</button>
        <button class="link" data-act="bonusView">🙋 칭찬 코인${pendingCount() ? ` <i class="dot">${pendingCount()}</i>` : ''}</button></div>
      <nav class="places">
        <button class="btn place" data-act="playView">🎾<b>놀이터</b></button>
        <button class="btn place" data-act="adoptView">🏡<b>분양소</b></button>
        <button class="btn place" data-act="decorView">🪴<b>꾸미기</b></button>
        <button class="btn place" data-act="bookView">📖<b>도감</b></button>
        <button class="btn place locked" data-act="talkSoon">💬<b>이야기</b></button>
      </nav>
    </section>
  </main>`;
}

function viewSubjects() {
  return `
  ${topbar()}
  <main class="subjects">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>오늘은 어떤 업무를 할까요?</h2>
    ${reviewCount() ? `<p class="tag">🔁 다시 풀어 볼 문제가 ${reviewCount()}개 있어요. 업무를 하면 먼저 나와요!</p>` : ''}
    <div class="subject-grid">
      <button class="card subject" data-act="math"><span>🍎</span><b>먹이 나누기</b><small>수학 · 나눗셈</small></button>
      <button class="card subject" data-act="eng"><span>🔤</span><b>동물 이름표 쓰기</b><small>영어 · 단어</small></button>
      <div class="card subject locked"><span>✏️</span><b>사육 일지 쓰기</b><small>국어 · 받아쓰기 (준비 중)</small></div>
    </div>
  </main>`;
}

function studyTop() {
  const dots = round.problems.map((_, i) => `<i class="${i < round.idx ? 'done' : i === round.idx ? 'now' : ''}"></i>`).join('');
  const a = animal();
  return `
    <header class="study-top">
      <button class="back" data-act="quit">← 그만하기</button>
      <div class="dots">${dots}</div>
      <span class="buddy ${round.feedback || ''}">${round.practice ? '<small>연습</small>' : ''}${animalImg({ type: a.type, mood: round.feedback === 'right' ? 'love' : round.feedback === 'wrong' ? 'hungry' : 'happy', stage: 2 })}</span>
    </header>`;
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
  return `
  <main class="study">
    ${studyTop()}
    <section class="question card ${round.feedback || ''}">
      ${tagOf(p)}<p class="guide">${p.guide}</p>
      ${p.view(round.step, round.input)}
      ${hints}
      ${round.feedback === 'wrong' ? '<p class="again">괜찮아요, 다시 해 봐요!</p>' : ''}
      ${round.feedback === 'right' ? `<p class="great">정답! 🎉</p>${round.cleared ? '<p class="cleared">복습 완료! 이제 완전히 알았어요 🌟</p>' : ''}`
        : `<button class="explain-btn ${round.wrongs >= 2 ? 'pulse' : ''}" data-act="explain">🧱 원리 보기</button>`}
    </section>
    <section class="answer">
      <div class="display ${round.feedback || ''}">${round.feedback === 'right' ? '⭕' : round.input || '<span>?</span>'}</div>
      <div class="keys">${keys}</div>
    </section>
    ${explain ? viewExplain() : ''}
  </main>`;
}

const tagOf = p => p.retry ? '<span class="tag">🔁 아까 틀린 문제, 한 번 더!</span>' : p.review ? '<span class="tag">🔁 복습 문제</span>' : '';

function viewExplain() {
  const s = explain.steps[explain.i], last = explain.i === explain.steps.length - 1;
  return `
  <div class="modal" data-act="explainClose">
    <div class="modal-card card" data-act="noop">
      <p class="guide">원리 보기 ${explain.i + 1} / ${explain.steps.length}</p>
      <h3>${explain.title}</h3>
      <div class="blocks">${s.html}</div>
      <p class="explain-text">${s.text}</p>
      <div class="modal-btns">
        ${explain.i > 0 ? '<button class="btn" data-act="explainPrev">← 이전</button>' : '<span></span>'}
        ${last ? '<button class="btn primary" data-act="explainClose">이제 풀어 볼래요</button>' : '<button class="btn primary" data-act="explainNext">다음 →</button>'}
      </div>
    </div>
  </div>`;
}

function viewEng() {
  const q = round.problems[round.idx], w = q.word, done = round.feedback === 'right';
  let hint = '';
  if (!done && round.hintLevel >= 1) hint = `<div class="hint">💡 우리말 뜻: ${w.ko}</div>`;
  if (!done && round.hintLevel >= 2 && q.kind === 'spell') hint += `<div class="hint">💡 첫 글자는 <b>${w.w[0]}</b> 예요. 🔊를 누르면 단어를 들려줘요.</div>`;

  let answer;
  if (done) {
    answer = `<button class="btn primary big" data-act="next">다음 ▶</button>`;
  } else if (q.kind === 'choice') {
    answer = `<div class="opts">${q.options.map((o, i) =>
      `<button class="btn opt ${round.tried.includes(i) ? 'tried' : ''}" data-act="opt" data-i="${i}">${o}</button>`).join('')}</div>`;
  } else {
    let n = 0;
    const slots = w.w.split('').map(ch => {
      if (ch === ' ') return '<i class="gap"></i>';
      const tile = round.picked[n++];
      return `<b class="slot ${tile !== undefined ? 'filled' : ''}">${tile !== undefined ? q.tiles[tile] : ''}</b>`;
    }).join('');
    const tiles = q.tiles.map((ch, i) =>
      `<button class="tile ${round.picked.includes(i) ? 'used' : ''}" data-act="tile" data-i="${i}">${ch}</button>`).join('');
    answer = `<div class="slots" data-act="untile">${slots}</div>
      <div class="tiles">${tiles}<button class="tile back-tile" data-act="untile">←</button></div>`;
  }
  return `
  <main class="study eng">
    ${studyTop()}
    <section class="question card ${round.feedback || ''}">
      ${tagOf(q)}<p class="guide">${q.kind === 'choice' ? '뜻을 듣고 알맞은 단어를 골라요' : '뜻을 듣고 글자를 눌러 단어를 완성해요'}</p>
      <button class="say" data-act="say" aria-label="다시 듣기">🔊</button>
      <p class="def">${w.def}</p>
      ${hint}
      ${round.feedback === 'wrong' ? '<p class="again">괜찮아요, 다시 해 봐요!</p>' : ''}
      ${done ? `<p class="great">정답! 🎉</p>${round.cleared ? '<p class="cleared">복습 완료! 이제 완전히 알았어요 🌟</p>' : ''}
        <p class="reveal"><b>${w.w}</b> <small>${w.pos}</small><br>${w.ko}</p>
        <p class="ex">${w.ex}</p>` : ''}
    </section>
    <section class="answer">${answer}</section>
  </main>`;
}

function viewResult() {
  const e = round.earned, a = animal();
  return `
  <main class="result card">
    <div class="onboard-hog">${animalImg({ type: a.type, mood: 'love', stage: 2 })}</div>
    <h2>업무 끝! 수고했어요 👏</h2>
    ${round.practice
      ? `<p class="sub">오늘 업무는 이미 다 했어요. 연습도 멋져요!</p>`
      : `<div class="rewards"><span>🍎 +${e.food}</span>${e.soap ? `<span>🫧 +${e.soap}</span>` : ''}<span>🪙 +${e.coins}</span>${e.ticket ? `<span>🎟️ +${e.ticket}</span>` : ''}</div>
         <p class="sub">${e.ticket ? `놀이 티켓을 받았어요! ${esc(a.name)}${iga(a.name).slice(a.name.length) === '이' ? '이' : ''}랑 놀이터에 가 볼까요?`
           : `영어 업무를 ${round.left}번 더 하면 🫧 비누와 🎟️ 놀이 티켓을 받아요!`}</p>`}
    ${reviewCount() ? `<p class="tag">🔁 다시 풀어 볼 문제 ${reviewCount()}개 · 다음 업무에 먼저 나와요</p>` : ''}
    <button class="btn primary big" data-act="farm">농장으로 가기</button>
    <button class="btn" data-act="${round.subject}">한 번 더 하기</button>
    <button class="link" data-act="guideView">❓ 보상은 어떻게 받나요?</button>
  </main>`;
}

function viewAdopt() {
  const myRank = RANKS.findIndex(r => r.name === rankOf(state.xp).name);
  const cards = Object.entries(ANIMALS).map(([type, k]) => {
    const mine = state.animals.find(a => a.type === type);
    const lockedByRank = !mine && myRank < k.rank;
    let action;
    if (mine) action = `<p class="owned">✅ ${esc(mine.name)} · 우리 농장 식구</p>`;
    else if (lockedByRank) action = `<p class="need">🔒 ${RANKS[k.rank].name}가 되면 만날 수 있어요</p>`;
    else if (adopting === type) action = `
      <label>이름을 지어 주세요<input id="adoptName" maxlength="8" autocomplete="off"></label>
      <button class="btn primary" data-act="adoptGo" data-type="${type}">🪙 ${k.price} 내고 분양받기</button>`;
    else action = `<button class="btn ${state.coins >= k.price ? 'primary' : 'poor'}" data-act="adoptPick" data-type="${type}">🪙 ${k.price} 분양받기</button>`;
    return `<div class="card shop-card ${mine ? 'mine' : ''}">
      <div class="shop-img ${lockedByRank ? 'shadow' : ''}">${animalImg({ type, mood: mine ? 'love' : 'happy', stage: 2 })}</div>
      <b>${k.name}</b>${action}</div>`;
  }).join('');
  return `
  ${topbar()}
  <main class="shop">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>🏡 분양소</h2>
    <p class="sub">코인을 모아 새 동물 친구를 데려와요. 사육사 등급이 오르면 더 많은 친구를 만날 수 있어요.</p>
    <div class="shop-grid">${cards}</div>
  </main>`;
}

function viewDecor() {
  const items = Object.entries(DECOR).map(([id, d]) => {
    const owned = state.decor.owned.includes(id), placed = Boolean(state.decor.placed[id]);
    const btn = !owned ? `<button class="btn ${state.coins >= d.price ? 'primary' : 'poor'}" data-act="decorBuy" data-id="${id}">🪙 ${d.price}</button>`
      : placed ? `<button class="btn" data-act="decorStore" data-id="${id}">넣어 두기</button>`
        : `<button class="btn primary" data-act="decorPlace" data-id="${id}">농장에 놓기</button>`;
    return `<div class="shelf-item ${owned ? 'owned' : ''}"><img src="img/decor/${id}.webp" alt=""><b>${d.name}</b>${btn}</div>`;
  }).join('');
  return `
  ${topbar()}
  <main class="farm decor-mode">
    ${sceneHTML(true)}
    <section class="panel">
      <button class="back" data-act="farm">← 농장으로</button>
      <h2>🪴 농장 꾸미기</h2>
      <p class="sub">농장에 놓은 물건은 손가락으로 끌어서 옮길 수 있어요.</p>
      <div class="shelf">${items}</div>
    </section>
  </main>`;
}

function viewBook() {
  const cards = Object.entries(ANIMALS).map(([type, k]) => {
    const mine = state.animals.find(a => a.type === type);
    if (!mine) return `<div class="card book-card"><div class="shop-img shadow">${animalImg({ type, stage: 2 })}</div><b>???</b><p class="sub">분양받으면 열려요</p></div>`;
    const open = stageOf(mine.growth).index + 1;
    const facts = k.facts.map((f, i) => i < open ? `<li>${f}</li>` : `<li class="locked">🔒 ${['', '어린이로', '어른으로'][i]} 자라면 알 수 있어요</li>`).join('');
    return `<div class="card book-card"><div class="shop-img">${animalImg({ type, mood: 'happy', stage: 2 })}</div>
      <b>${k.name}</b><small>${esc(mine.name)}</small><ul>${facts}</ul></div>`;
  }).join('');
  return `
  ${topbar()}
  <main class="shop">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>📖 동물 도감</h2>
    <p class="sub">동물을 잘 돌봐서 자라면 새로운 사실을 알게 돼요.</p>
    <div class="shop-grid book-grid">${cards}</div>
  </main>`;
}

function viewGuide() {
  const r = rankOf(state.xp);
  const ranks = RANKS.map((k, i) => {
    const opens = Object.values(ANIMALS).filter(a => a.rank === i && a.price > 0).map(a => a.name).join(', ');
    return `<li class="${k.name === r.name ? 'me' : ''}"><b>${k.badge} ${k.name}</b><span>별 ${k.xp}개부터${opens ? ` · ${opens} 분양 가능` : ''}${k.name === r.name ? ' · 지금 여기!' : ''}</span></li>`;
  }).join('');
  return `
  ${topbar()}
  <main class="shop guide-page">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>❓ 보상 받는 법</h2>
    <p class="sub">사육 업무(문제 풀기)를 하면 동물을 돌볼 물건을 받아요.</p>

    <section class="card how">
      <h3>🔢 수학 문제를 풀면</h3>
      <table class="pay">
        <tr><td>한 번에 맞히면</td><td>🍎 1</td><td>🪙 3</td><td>⭐ 5</td></tr>
        <tr><td>틀렸다가 다시 맞히면</td><td>🍎 1</td><td>🪙 1</td><td>⭐ 3</td></tr>
        <tr><td>업무 한 번(${ROUND_SIZE}문제)을 끝내면</td><td>🫧 1</td><td>🪙 5</td><td>🎟️ 1</td></tr>
      </table>
      <h3>🔤 영어 단어를 맞히면</h3>
      <table class="pay">
        <tr><td>한 번에 맞히면</td><td></td><td>🪙 1</td><td>⭐ 2</td></tr>
        <tr><td>틀렸다가 다시 맞히면</td><td></td><td></td><td>⭐ 1</td></tr>
        <tr><td>업무 한 번을 끝내면</td><td>🍎 2</td><td>🪙 2</td><td></td></tr>
        <tr><td>업무를 3번 끝낼 때마다</td><td>🫧 1</td><td></td><td>🎟️ 1</td></tr>
      </table>
      <p class="note">🙋 <b>칭찬 코인</b>: 다른 문제집 풀기 같은 일을 하고 "했어요!"를 누르면, 부모님이 확인하고 코인을 더 주세요. <button class="link" data-act="bonusView">칭찬 코인 보러 가기</button></p>
      <p class="note">💡 틀려도 괜찮아요! 힌트나 🧱 원리 보기를 써도 보상이 줄지 않아요.<br>
      🔁 틀린 문제는 그 업무 끝에 한 번 더 나오고, 다음 업무에서도 복습 문제로 나와요. 한 번에 ${REVIEW_TIMES}번 맞히면 복습 끝!</p>
      <p class="note">📅 업무는 하루에 몇 번이든 할 수 있고, 할 때마다 보상을 받아요. <b>오늘 한 업무: ${state.daily.rounds}번</b></p>
    </section>

    <section class="card how">
      <h3>🎒 받은 것은 이렇게 써요</h3>
      <ul class="uses">
        <li><b>🍎 먹이</b><span>먹이 주기 → 배부름이 차고 동물이 쑥쑥 자라요</span></li>
        <li><b>🫧 비누</b><span>씻겨 주기 → 깨끗해지고 조금 자라요</span></li>
        <li><b>🪙 코인</b><span>🏡 분양소에서 새 동물, 🪴 꾸미기에서 농장 물건을 사요</span></li>
        <li><b>🎟️ 놀이 티켓</b><span>🎾 놀이터에서 산책이나 공놀이를 한 번 해요. 기분이 아주 좋아지고 코인도 조금 받아요</span></li>
        <li><b>⭐ 별</b><span>모으면 사육사 등급이 올라가요 (지금 ${state.xp}개)</span></li>
        <li><b>🤚 쓰다듬기</b><span>언제든 할 수 있어요. 기분이 좋아지고, 하루 5번까지는 조금 자라요</span></li>
      </ul>
    </section>

    <section class="card how">
      <h3>🏅 사육사 등급</h3>
      <ul class="uses ranks">${ranks}</ul>
      <p class="note">🌱 동물은 아기 → 어린이 → 어른으로 자라고, 자랄 때마다 📖 도감에 새 이야기가 열려요.</p>
    </section>
    <button class="btn primary big" data-act="subjects">📋 사육 업무 하러 가기</button>
  </main>`;
}

// ───────── 칭찬 코인 (부모님이 승인하면 받는 코인) ─────────
const DEFAULT_MISSIONS = [{ id: 'm1', name: '다른 문제집 풀기', coins: 10 }, { id: 'm2', name: '책 한 권 읽기', coins: 5 }];
function bonus() {
  if (!state.bonus) state.bonus = { missions: DEFAULT_MISSIONS.map(m => ({ ...m })), requests: [], log: [] };
  return state.bonus;
}
const pendingCount = () => (state.bonus ? state.bonus.requests.length : 0);
const when = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const GIFT_SEEN = 'jua-gift-seen';

function grant(name, coins) {
  const b = bonus(), at = Date.now();
  state.coins += coins;
  b.log.unshift({ name, coins, at });
  b.log.length = Math.min(b.log.length, 30);
  localStorage.setItem(GIFT_SEEN, String(at));
  commit();
}

// 다른 기기에서 부모님이 승인한 코인이 들어오면 알려 준다.
function checkGifts() {
  if (!state.bonus || busy() || view === 'parent' || view === 'pin') return;
  const seen = Number(localStorage.getItem(GIFT_SEEN) || 0);
  const fresh = state.bonus.log.filter(l => l.at > seen && l.at > Date.now() - 86400000);
  if (!fresh.length) return;
  localStorage.setItem(GIFT_SEEN, String(Math.max(...fresh.map(l => l.at))));
  showToast(`🎉 칭찬 코인 🪙 ${fresh.reduce((n, l) => n + l.coins, 0)}개를 받았어요! (${esc(fresh[0].name)})`);
  sfx.fanfare(); confetti(90);
}

function viewBonus() {
  const b = bonus();
  const missions = b.missions.map(m => {
    const waiting = b.requests.some(r => r.mid === m.id);
    return `<li><b>${esc(m.name)}</b><span>🪙 ${m.coins}</span>${waiting
      ? '<em>부모님 확인을 기다려요 ⏳</em>'
      : `<button class="btn primary" data-act="bonusAsk" data-id="${m.id}">했어요! 🙋</button>`}</li>`;
  }).join('') || '<li><span>아직 정해진 일이 없어요. 부모님께 만들어 달라고 해요!</span></li>';
  const log = b.log.slice(0, 5).map(l => `<li><b>${esc(l.name)}</b><span>🪙 +${l.coins}</span><em>${when(l.at)}</em></li>`).join('');
  return `
  ${topbar()}
  <main class="shop guide-page">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>🙋 칭찬 코인</h2>
    <p class="sub">아래의 일을 하고 "했어요!"를 누르면, 부모님이 확인하고 코인을 주세요.</p>
    <section class="card how"><ul class="asks">${missions}</ul></section>
    ${log ? `<section class="card how"><h3>🎁 받은 칭찬 코인</h3><ul class="asks log">${log}</ul></section>` : ''}
    <button class="btn big ${b.requests.length ? 'primary' : ''}" data-act="parentView">👨‍👩‍👧 부모님 확인하기${b.requests.length ? ` (${b.requests.length}건 대기)` : ''}</button>
  </main>`;
}

function viewPin() {
  const has = Boolean(state.parent?.pin);
  return `
  <main class="settings card">
    <button class="back" data-act="bonusView">← 돌아가기</button>
    <h2>👨‍👩‍👧 부모님 확인</h2>
    <p class="sub">${has ? '부모님 비밀번호(숫자 4자리)를 눌러 주세요.' : '처음이에요. 부모님만 아는 비밀번호(숫자 4자리)를 정해 주세요. 아이가 스스로 승인하지 못하게 하는 잠금이에요.'}</p>
    <label>${has ? '비밀번호' : '새 비밀번호'}<input id="pinInput" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></label>
    <button class="btn primary big" data-act="pinGo">${has ? '확인' : '이 번호로 정하기'}</button>
    ${has && getConfig() ? '<button class="link" data-act="pinForgot">비밀번호를 잊었어요</button>' : ''}
  </main>`;
}

function viewParent() {
  const b = bonus();
  const reqs = b.requests.map(r => `<li><b>${esc(r.name)}</b><span>🪙 ${r.coins}</span><em>${when(r.at)}</em>
      <button class="btn primary" data-act="reqOk" data-id="${r.id}">승인</button><button class="btn" data-act="reqNo" data-id="${r.id}">거절</button></li>`).join('')
    || '<li><span>기다리는 요청이 없어요.</span></li>';
  const missions = b.missions.map(m => `<li><b>${esc(m.name)}</b><span>🪙 ${m.coins}</span><button class="btn" data-act="missionDel" data-id="${m.id}">삭제</button></li>`).join('');
  const log = b.log.slice(0, 10).map(l => `<li><b>${esc(l.name)}</b><span>🪙 +${l.coins}</span><em>${when(l.at)}</em></li>`).join('');
  return `
  <main class="settings card parent">
    <button class="back" data-act="farm">← 농장으로 (잠그기)</button>
    <h2>👨‍👩‍👧 칭찬 코인 관리</h2>
    <h3>승인을 기다리는 요청</h3>
    <ul class="asks">${reqs}</ul>
    <h3>바로 코인 주기</h3>
    <div class="row"><label>이유<input id="giftName" maxlength="20" placeholder="예: 심부름을 잘했어요" autocomplete="off"></label>
      <label class="num">코인<input id="giftCoins" type="number" inputmode="numeric" min="1" max="100" value="10"></label>
      <button class="btn primary" data-act="giftGo">주기</button></div>
    <h3>아이가 요청할 수 있는 일</h3>
    <ul class="asks">${missions}</ul>
    <div class="row"><label>할 일<input id="missionName" maxlength="20" placeholder="예: 피아노 연습 30분" autocomplete="off"></label>
      <label class="num">코인<input id="missionCoins" type="number" inputmode="numeric" min="1" max="100" value="10"></label>
      <button class="btn" data-act="missionAdd">추가</button></div>
    ${log ? `<h3>준 기록</h3><ul class="asks log">${log}</ul>` : ''}
    <h3>비밀번호</h3>
    <button class="btn" data-act="pinReset">비밀번호 바꾸기</button>
  </main>`;
}
const coinsFrom = id => clamp(Math.round(Number(document.getElementById(id).value) || 0), 0, 100);

// ───────── 놀이터 ─────────
function viewPlay() {
  const a = animal(), best = state.best || {};
  const cards = Object.entries(GAMES).map(([kind, g]) => `
    <div class="card shop-card play-card">
      <div class="play-icon">${g.icon}</div>
      <b>${g.name}</b>
      <p class="sub">${g.tip}</p>
      <small>${best[kind] ? `최고 기록 ⭐ ${best[kind]}` : '아직 기록이 없어요'}</small>
      <button class="btn ${tickets() > 0 ? 'primary' : 'poor'}" data-act="playGo" data-kind="${kind}">🎟️ 1장으로 놀기</button>
    </div>`).join('');
  return `
  ${topbar()}
  <main class="shop">
    <button class="back" data-act="farm">← 농장으로</button>
    <h2>🎾 놀이터</h2>
    <p class="sub">${esc(a.name)}${wa(a.name)} 놀아 줘요. 놀이 티켓은 수학 업무 1번, 영어 업무 3번마다 1장씩 받아요. <b>지금 🎟️ ${tickets()}장</b></p>
    <div class="shop-grid play-grid">${cards}</div>
  </main>`;
}

function viewGame() {
  const a = animal(), g = GAMES[game.kind];
  return `
  <main class="game">
    <header class="study-top">
      <button class="back" data-act="playQuit">← 그만하기</button>
      <b>${g.icon} ${g.name}</b>
      <span class="g-score-wrap"></span>
    </header>
    <div class="stage ${game.kind}" id="stage">
      <div class="g-hud"><span class="g-score">⭐ 0</span><div class="g-bar"><i></i></div></div>
      <p class="g-tip">${g.tip}</p>
      <img class="g-pet" src="img/${a.type}/happy.webp" alt="" draggable="false">
    </div>
  </main>`;
}

function viewPlayResult() {
  const a = animal(), g = GAMES[played.kind];
  return `
  <main class="result card">
    <div class="onboard-hog">${animalImg({ type: a.type, mood: 'love', stage: 2 })}</div>
    <h2>${g.icon} ${g.name} 끝! ${played.record ? '🏆 새 기록!' : ''}</h2>
    <div class="rewards"><span>⭐ ${played.score}</span><span>💛 기분 +30</span>${played.coins ? `<span>🪙 +${played.coins}</span>` : ''}</div>
    <p class="sub">${esc(iga(a.name))} 정말 즐거워했어요! 최고 기록은 ⭐ ${state.best[played.kind]}</p>
    <button class="btn primary big" data-act="farm">농장으로 가기</button>
    <button class="btn" data-act="playView">놀이터로 (🎟️ ${tickets()}장)</button>
  </main>`;
}

function endPlay(score) {
  const a = animal(), kind = game.kind;
  game = null;
  if (!state.best) state.best = {};
  const record = score > (state.best[kind] || 0);
  if (record) state.best[kind] = score;
  const coins = Math.min(5, Math.floor(score / 4));
  a.happy = clamp(a.happy + 30, 0, 100);
  state.coins += coins;
  commit();
  played = { kind, score, coins, record };
  go('playResult');
  sfx.fanfare(); confetti(record ? 120 : 70);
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

const VIEWS = { bonus: viewBonus, pin: viewPin, parent: viewParent, play: viewPlay, guide: viewGuide, subjects: viewSubjects, settings: viewSettings, adopt: viewAdopt, decor: viewDecor, book: viewBook };

function render() {
  if (game?.stop && document.getElementById('stage')) return; // 놀이 중에는 화면을 다시 그리지 않는다
  let html;
  if (!state.keeper) html = view === 'join' ? viewJoin() : viewOnboard();
  else if (view === 'study' && round) html = viewStudy();
  else if (view === 'eng' && round) html = viewEng();
  else if (view === 'result' && round) html = viewResult();
  else if (view === 'game' && game) html = viewGame();
  else if (view === 'playResult' && played) html = viewPlayResult();
  else html = (VIEWS[view] || viewFarm)();
  app.innerHTML = html + (toast ? `<div class="toast">${toast}</div>` : '');
  // 화면이 바뀔 때는 살짝 떠오르며 나타나고, 막대는 이전 값에서 부드럽게 움직인다.
  const key = `${view}:${Boolean(state.keeper)}`;
  if (key !== render.key) app.querySelector('main')?.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
  render.key = key;
  const owner = `${view}:${state.active}`;
  app.querySelectorAll('.meter i[data-k]').forEach(el => {
    const k = el.dataset.k, now = el.style.width, before = meters[k];
    if (meters.owner === owner && before && before !== now) el.animate([{ width: before }, { width: now }], { duration: 700, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    meters[k] = now;
  });
  meters.owner = owner;
}
const meters = {};

// ───────── 문제 풀이 ─────────

function newRound(subject, problems) {
  round = {
    subject, problems,
    idx: 0, step: 0, input: '', hintLevel: 0, wrongs: 0, feedback: null, locked: false,
    tried: [], picked: [], retries: 0, cleared: false,
    practice: false, // 예전의 하루 한도(연습 모드)는 없앴다
    earned: { food: 0, soap: 0, coins: 0, ticket: 0 },
  };
}

function startMath() { newRound('math', makeRound(ROUND_SIZE, reviewOf('math'))); go('study'); }

function startEng() {
  newRound('eng', makeEnglishRound(ROUND_SIZE, state.words, reviewOf('eng')));
  go('eng');
  speak(round.problems[0].word.def);
}

// ───────── 복습 ─────────
// 틀린 문제는 (1) 이번 업무 끝에 한 번 더 나오고 (2) 다음 업무들에서 한 번에 두 번 맞힐 때까지 다시 나온다.
const REVIEW_TIMES = 2, RETRY_MAX = 2, REVIEW_KEEP = 12;
function reviewOf(subject) {
  if (!state.review) state.review = { eng: {}, math: {} };
  return (state.review[subject] ||= {});
}
const reviewCount = () => ['eng', 'math'].reduce((n, s) => n + Object.values(reviewOf(s)).filter(v => v > 0).length, 0);

function trackReview(first) {
  const p = round.problems[round.idx], eng = round.subject === 'eng';
  const book = reviewOf(round.subject), key = eng ? p.word.w : keyOf(p);
  if (first) {
    if (book[key] > 0 && --book[key] <= 0) { delete book[key]; round.cleared = true; }
    return;
  }
  delete book[key]; book[key] = REVIEW_TIMES;            // 맨 뒤(가장 최근)로 옮긴다
  Object.keys(book).slice(0, -REVIEW_KEEP).forEach(k => delete book[k]);
  if (eng) state.words[key] = 0;                        // 다시 자주 나오게
  if (p.retry || round.retries >= RETRY_MAX) return;
  const again = eng ? makeQuestion(p.word, p.kind) : remake(key);
  if (again) { round.problems.push({ ...again, retry: true }); round.retries++; }
}

// 문제 하나를 맞혔을 때의 보상과 축하 (수학·영어 공통)
function award(anchor) {
  round.locked = true;
  round.feedback = 'right';
  const first = round.wrongs === 0;
  round.cleared = false;
  trackReview(first);
  state.stats.solved++;
  state.daily.solved++;
  if (first) state.stats.firstTry++;
  // 영어는 수학의 1/3쯤만 준다: 문제마다 코인 1(한 번에 맞혔을 때)과 별 조금, 먹이는 업무 끝에.
  const eng = round.subject === 'eng';
  const coins = eng ? (first ? 1 : 0) : (first ? 3 : 1);
  if (!eng) { state.items.food++; round.earned.food++; }
  state.coins += coins; state.xp += eng ? (first ? 2 : 1) : (first ? 5 : 3);
  round.earned.coins += coins;
  commit();
  render();
  sfx.correct();
  const at = center(anchor);
  burst(at, ['⭐', '✨', '🌟'], 12, 120);
  if (coins) sfx.coin();
  rise({ x: at.x, y: at.y - 30 }, eng ? (coins ? '🪙+1' : '⭐+1') : `🍎+1  🪙+${coins}`);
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
    award('.display');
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

function engWrong() {
  round.wrongs++;
  round.hintLevel = Math.min(2, round.hintLevel + 1);
  round.feedback = 'wrong';
  render();
  sfx.wrong();
}

function engRight() {
  const w = round.problems[round.idx].word;
  if (round.wrongs === 0) state.words[w.w] = (state.words[w.w] || 0) + 1;
  award('.def');
  setTimeout(() => speak(`${w.w}. ${w.ex}`), 500);
}

function nextProblem() {
  if (!round || (view !== 'study' && view !== 'eng')) return;
  if (round.idx + 1 < round.problems.length) {
    Object.assign(round, { idx: round.idx + 1, step: 0, input: '', hintLevel: 0, wrongs: 0, feedback: null, locked: false, tried: [], picked: [] });
    explain = null;
    render();
    if (round.subject === 'eng') speak(round.problems[round.idx].word.def);
    return;
  }
  state.daily.rounds++;
  if (round.subject === 'eng') {
    // 영어: 먹이 2, 코인 2. 비누와 놀이 티켓은 영어 업무 3번마다 하나씩.
    const n = state.stats.engRounds = (state.stats.engRounds || 0) + 1;
    state.items.food += 2; state.coins += 2;
    round.earned.food += 2; round.earned.coins += 2;
    if (n % 3 === 0) { state.items.soap++; state.items.ticket = tickets() + 1; round.earned.soap++; round.earned.ticket++; }
    else round.left = 3 - n % 3;
  } else {
    state.items.soap++; state.coins += 5; state.items.ticket = tickets() + 1;
    round.earned.soap++; round.earned.coins += 5; round.earned.ticket++;
  }
  commit();
  go('result');
  sfx.fanfare();
  confetti(90);
}

// 자라서 단계가 바뀌면 크게 축하한다.
function growCheck(a, before) {
  const now = stageOf(a.growth);
  if (now.index <= before) return;
  setTimeout(() => {
    showToast(`🎉 ${esc(iga(a.name))} ${now.name} ${ro(kindOf(a).name)} 자랐어요! 도감에 새 이야기가 열렸어요`);
    sfx.fanfare(); confetti(110);
    burst(center('.hog-wrap'), ['🌟', '🎉', '✨', '💛'], 16, 170);
  }, 900);
}

const QUIET = new Set(['feed', 'wash', 'pet', 'key', 'sound', 'music', 'decorPlace', 'opt', 'tile', 'untile', 'say', 'noop', 'select']); // 자기 소리가 따로 있는 버튼

// ───────── 버튼 동작 ─────────

const actions = {
  noop() {},
  start() {
    const k = document.getElementById('keeperName').value.trim();
    const n = document.getElementById('animalName').value.trim();
    if (!k || !n) return showToast('이름을 모두 적어 주세요');
    startFarm(k, n);
    go('farm');
  },
  farm() { round = null; adopting = null; parentOk = false; game?.stop?.(); game = null; go('farm'); },
  joinView() { go('join'); },
  joinGo() {
    const code = document.getElementById('joinCode').value.trim();
    if (code.length < 8) return showToast('가족 코드는 8자 이상이에요');
    join(code).then(() => location.reload())
      .catch(e => showToast(e.message === 'empty' ? '이 코드로 저장된 농장이 없어요' : '연결하지 못했어요. 인터넷을 확인해 주세요'));
  },
  subjects() { go('subjects'); },
  settings() { go('settings'); },
  adoptView() { go('adopt'); },
  decorView() { go('decor'); },
  bookView() { go('book'); },
  guideView() { round = null; go('guide'); },
  bonusView() { round = null; parentOk = false; go('bonus'); },
  bonusAsk(el) {
    const b = bonus(), m = b.missions.find(x => x.id === el.dataset.id);
    if (!m || b.requests.some(r => r.mid === m.id)) return;
    b.requests.push({ id: `r${Date.now()}`, mid: m.id, name: m.name, coins: m.coins, at: Date.now() });
    commit(); render();
    showToast('부모님께 알렸어요! 확인해 주시면 코인을 받아요 🙋');
  },
  parentView() { go(parentOk ? 'parent' : 'pin'); document.getElementById('pinInput')?.focus(); },
  pinGo() {
    const v = document.getElementById('pinInput').value.trim();
    if (!/^\d{4}$/.test(v)) return showToast('숫자 4자리를 눌러 주세요');
    if (!state.parent?.pin) { state.parent = { pin: v }; commit(); }
    else if (state.parent.pin !== v) { sfx.no(); return showToast('비밀번호가 달라요'); }
    parentOk = true;
    go('parent');
  },
  pinForgot() {
    const code = prompt('기기 연동에 쓰는 가족 코드를 적으면 비밀번호를 새로 정할 수 있어요.');
    if (code === null) return;
    if (code.trim() !== getConfig()?.code) return showToast('가족 코드가 달라요');
    state.parent = { pin: null }; commit(); render();
  },
  pinReset() { state.parent = { pin: null }; parentOk = false; commit(); go('pin'); },
  reqOk(el) {
    const b = bonus(), i = b.requests.findIndex(r => r.id === el.dataset.id);
    if (i < 0) return;
    const [r] = b.requests.splice(i, 1);
    grant(r.name, r.coins); render();
    sfx.fanfare(); confetti(90);
    showToast(`🪙 ${r.coins}개를 주었어요`);
  },
  reqNo(el) {
    const b = bonus();
    b.requests = b.requests.filter(r => r.id !== el.dataset.id);
    commit(); render();
  },
  giftGo() {
    const name = document.getElementById('giftName').value.trim() || '부모님의 칭찬', coins = coinsFrom('giftCoins');
    if (coins < 1) return showToast('코인은 1~100개로 적어 주세요');
    grant(name, coins); render();
    sfx.fanfare(); confetti(90);
    showToast(`🪙 ${coins}개를 주었어요`);
  },
  missionAdd() {
    const name = document.getElementById('missionName').value.trim(), coins = coinsFrom('missionCoins');
    if (!name || coins < 1) return showToast('할 일과 코인(1~100)을 적어 주세요');
    const b = bonus();
    if (b.missions.length >= 8) return showToast('할 일은 8개까지 만들 수 있어요');
    b.missions.push({ id: `m${Date.now()}`, name, coins });
    commit(); render();
  },
  missionDel(el) {
    const b = bonus();
    b.missions = b.missions.filter(m => m.id !== el.dataset.id);
    commit(); render();
  },
  playView() { round = null; go('play'); },
  playGo(el) {
    if (tickets() <= 0) { sfx.no(); return showToast('놀이 티켓이 없어요. 수학 업무 1번이나 영어 업무 3번을 끝내면 받아요!'); }
    state.items.ticket = tickets() - 1;
    commit();
    clearTimeout(showToast.t); toast = null;
    game = { kind: el.dataset.kind };
    go('game');
    game.stop = startGame(game.kind, document.getElementById('stage'), endPlay);
  },
  playQuit() { // 중간에 그만두면 티켓을 돌려준다
    if (game) { game.stop?.(); game = null; state.items.ticket = tickets() + 1; commit(); }
    go('play');
  },
  talkSoon() { showToast('이야기하기는 조금 더 준비하고 있어요 💬'); },
  math() { startMath(); },
  eng() { startEng(); },
  quit() { round = null; window.speechSynthesis?.cancel(); go('farm'); },
  select(el) { selectAnimal(el.dataset.id); render(); sfx.voice(animal().type); },

  feed() {
    const a = animal(), before = stageOf(a.growth).index;
    if (state.items.food <= 0) { sfx.no(); return showToast('먹이가 없어요. 사육 업무를 하면 받을 수 있어요!'); }
    const from = center('[data-act="feed"]');
    if (!feed(a)) { sfx.no(); return showToast('배가 불러요! 조금 이따 주세요'); }
    render();
    sfx.swish();
    fly(from, center('.hog-wrap'), kindOf(a).food).then(() => {
      setFlash('eating'); render();
      sfx.munch();
      burst(center('.hog-wrap'), [kindOf(a).food, '✨', '💛'], 8, 90);
      growCheck(a, before);
    });
  },
  wash() {
    const a = animal(), before = stageOf(a.growth).index;
    if (state.items.soap <= 0) { sfx.no(); return showToast('비누가 없어요. 수학 업무 1번이나 영어 업무 3번을 끝내면 받아요!'); }
    if (!wash(a)) { sfx.no(); return showToast('이미 반짝반짝 깨끗해요 ✨'); }
    setFlash('love');
    showToast('뽀득뽀득 깨끗해졌어요 ✨');
    sfx.bubbles();
    floatUp(center('.hog-wrap'), ['🫧', '🫧', '✨'], 14, 200);
    growCheck(a, before);
  },
  pet() {
    if (view !== 'farm') return;
    pet(animal()); setFlash('love', 1200); render();
    sfx.voice(animal().type);
    const c = center('.hog-wrap');
    floatUp({ x: c.x, y: c.y - 40 }, ['💛', '💗', '🧡'], 5, 120);
  },
  sound() { toggleSound(); render(); },
  music() { const on = toggleMusic(); render(); showToast(!soundOn() ? '소리가 꺼져 있어요. 🔇를 먼저 눌러 주세요' : on ? '🎵 배경 음악을 켰어요' : '배경 음악을 껐어요'); },

  // 수학
  key(el) {
    if (round.locked) return;
    const k = el.dataset.k;
    if (k !== 'ok') sfx.key(k === 'del' ? 0 : k);
    if (k === 'ok') return submit();
    if (round.feedback === 'wrong') round.feedback = null;
    if (k === 'del') round.input = round.input.slice(0, -1);
    else if (round.input.length < 2) round.input = (round.input === '0' ? '' : round.input) + k;
    render();
  },
  explain() {
    const p = round.problems[round.idx];
    const { a, b } = p.pair ? p.pair(round.step) : p;
    explain = { steps: explainSteps(a, b), i: 0, title: `${a} ÷ ${b}` };
    render();
  },
  explainNext() { explain.i++; render(); },
  explainPrev() { explain.i--; render(); },
  explainClose() { explain = null; render(); },

  // 영어
  say() {
    const q = round.problems[round.idx], w = q.word;
    if (round.feedback === 'right') speak(`${w.w}. ${w.ex}`);
    else if (q.kind === 'spell' && round.hintLevel >= 2) speak(w.w, { rate: 0.7 });
    else speak(w.def);
  },
  opt(el) {
    if (round.locked) return;
    const q = round.problems[round.idx], i = Number(el.dataset.i);
    if (round.tried.includes(i)) return;
    if (q.options[i] === q.word.w) return engRight();
    round.tried.push(i);
    engWrong();
  },
  tile(el) {
    if (round.locked) return;
    const q = round.problems[round.idx], i = Number(el.dataset.i);
    if (round.picked.includes(i) || round.picked.length >= q.letters.length) return;
    round.picked.push(i);
    if (round.feedback === 'wrong') round.feedback = null;
    sfx.key();
    if (round.picked.length < q.letters.length) return render();
    if (round.picked.map(t => q.tiles[t]).join('') === q.letters.join('')) return engRight();
    render();
    const at = round.idx;
    setTimeout(() => { if (!round || round.locked || round.idx !== at) return; round.picked = []; engWrong(); }, 450);
  },
  untile() {
    if (round.locked || !round.picked.length) return;
    round.picked.pop();
    sfx.key();
    render();
  },
  next() { window.speechSynthesis?.cancel(); nextProblem(); },

  // 분양소
  adoptPick(el) {
    const k = ANIMALS[el.dataset.type];
    if (state.coins < k.price) { sfx.no(); return showToast(`코인이 ${k.price - state.coins}개 더 필요해요. 사육 업무로 모아 봐요!`); }
    adopting = el.dataset.type;
    render();
    document.getElementById('adoptName')?.focus();
  },
  adoptGo(el) {
    const type = el.dataset.type, name = document.getElementById('adoptName').value.trim();
    if (!name) return showToast('이름을 지어 주세요');
    const a = adopt(type, name, ANIMALS[type].price);
    if (!a) return showToast('분양받지 못했어요');
    adopting = null;
    go('farm');
    sfx.fanfare(); confetti(110);
    showToast(`🎉 ${esc(iga(a.name))} 농장에 왔어요! 잘 돌봐 주세요`);
  },

  // 꾸미기
  decorBuy(el) {
    const id = el.dataset.id, d = DECOR[id];
    if (state.coins < d.price) { sfx.no(); return showToast(`코인이 ${d.price - state.coins}개 더 필요해요`); }
    if (!buyDecor(id, d.price)) return;
    placeDecor(id, 30 + Math.random() * 40, 62 + Math.random() * 12);
    render();
    sfx.coin();
    burst(center(`.decor-item[data-id="${id}"]`), ['✨', '🌟'], 8, 80);
  },
  decorPlace(el) { placeDecor(el.dataset.id, 30 + Math.random() * 40, 62 + Math.random() * 12); render(); sfx.pop(); },
  decorStore(el) { storeDecor(el.dataset.id); render(); },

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
  async update() {
    showToast('새 버전을 확인하고 있어요');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
    } catch (e) { /* 그래도 새로 고침은 한다 */ }
    location.reload();
  },
  reset() {
    if (confirm('이 기기에 저장된 농장을 지우고 처음부터 시작할까요?')) { resetAll(); go('farm'); }
  },
};

const PARENT_ONLY = new Set(['reqOk', 'reqNo', 'giftGo', 'missionAdd', 'missionDel', 'pinReset']);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || !actions[el.dataset.act]) return;
  if (PARENT_ONLY.has(el.dataset.act) && !parentOk) return;
  if (!QUIET.has(el.dataset.act)) sfx.tap();
  actions[el.dataset.act](el);
});

// 꾸미기 화면에서 물건을 손가락으로 끌어 옮긴다.
let drag = null;
document.addEventListener('pointerdown', e => {
  if (view !== 'decor') return;
  const el = e.target.closest('.decor-item');
  if (!el) return;
  drag = { el, id: el.dataset.id };
  el.classList.add('dragging');
  e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const r = document.getElementById('scene').getBoundingClientRect();
  drag.x = clamp(((e.clientX - r.left) / r.width) * 100, 4, 96);
  drag.y = clamp(((e.clientY - r.top) / r.height) * 100, 8, 94);
  drag.el.style.left = `${drag.x}%`;
  drag.el.style.top = `${drag.y}%`;
});
const endDrag = () => {
  if (!drag) return;
  drag.el.classList.remove('dragging');
  if (drag.x !== undefined) { placeDecor(drag.id, drag.x, drag.y); sfx.pop(); }
  drag = null;
};
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

// 다른 기기에서 받아온 값이 들어오면 화면을 다시 그린다(문제 푸는 중에는 건드리지 않는다).
const busy = () => view === 'study' || view === 'eng' || view === 'game';
subscribe(({ remote }) => { if (remote && !busy()) { render(); checkGifts(); } });
onStatus(() => { if (view === 'farm' || view === 'settings') render(); });

tick();
startFrolic();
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
    if (busy()) pendingReload = true; else location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (pendingReload && !busy()) location.reload(); else check();
    });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}
