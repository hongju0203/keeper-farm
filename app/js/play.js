// 놀이터 미니게임: 공놀이(떨어지는 공 받기)와 산책(폴짝 뛰어 장애물 넘기).
// stage 안에 .g-pet(동물 그림), .g-score, .g-bar i 가 미리 그려져 있어야 한다.
import { sfx } from './sfx.js';
import { burst } from './fx.js';

export const GAMES = {
  ball: { name: '공놀이', icon: '⚽', seconds: 30, tip: '손가락으로 동물을 움직여서 떨어지는 공을 받아요!' },
  walk: { name: '산책', icon: '🌳', seconds: 35, tip: '화면을 톡 누르면 폴짝! 돌은 뛰어넘고 열매는 모아요.' },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

export function startGame(kind, stage, onEnd) {
  const pet = stage.querySelector('.g-pet'), scoreEl = stage.querySelector('.g-score'), bar = stage.querySelector('.g-bar i');
  const total = GAMES[kind].seconds;
  let W = stage.clientWidth, H = stage.clientHeight;
  let score = 0, combo = 0, t = -0.9, last = performance.now(), raf = 0, done = false;
  const items = [];

  const add = (ch, cls = '') => {
    const el = document.createElement('span');
    el.className = `g-item ${cls}`; el.textContent = ch;
    stage.appendChild(el);
    return el;
  };
  const place = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; };
  const drop = it => { it.el.remove(); items.splice(items.indexOf(it), 1); };
  const gain = (n, x, y, emoji) => {
    score += n; scoreEl.textContent = `⭐ ${score}`;
    sfx.key(combo++ % 10);
    const r = stage.getBoundingClientRect();
    burst({ x: r.left + x, y: r.top + y }, [emoji, '✨'], n > 1 ? 10 : 5, 60);
    pet.animate([{ scale: '1.12 .9' }, { scale: '.94 1.08' }, { scale: '1 1' }], { duration: 260 });
  };

  // ── 공놀이 ──
  const ball = {
    S: 0, x: 0, tx: 0, next: 0,
    size() { this.S = Math.min(W * 0.3, H * 0.34, 220); pet.style.width = `${this.S}px`; if (!this.x) this.x = this.tx = W / 2; },
    point(e) { ball.tx = e.clientX - stage.getBoundingClientRect().left; },
    step(dt) {
      const half = this.S * 0.4;
      this.tx = Math.max(half, Math.min(W - half, this.tx));
      this.x += (this.tx - this.x) * Math.min(1, dt * 14);
      const py = H - this.S / 2 - H * 0.04;
      place(pet, this.x, py);
      if (t < 0) return;
      const k = t / total; // 0→1 로 갈수록 조금씩 빨라진다
      if ((this.next -= dt) <= 0) {
        this.next = 0.85 - 0.35 * k + rnd(0, 0.25);
        const star = Math.random() < 0.13;
        items.push({ el: add(star ? '⭐' : pick(['⚽', '🏀', '🎾', '🏐']), star ? 'star' : ''), x: rnd(W * 0.08, W * 0.92), y: -30, vy: H * (0.34 + 0.24 * k) * rnd(0.9, 1.15), val: star ? 3 : 1, spin: rnd(-200, 200) });
      }
      for (const it of [...items]) {
        it.y += it.vy * dt;
        it.el.style.transform = `translate(${it.x}px, ${it.y}px) translate(-50%, -50%) rotate(${it.y * it.spin / 300}deg)`;
        if (it.y > py - this.S * 0.42 && it.y < py + this.S * 0.2 && Math.abs(it.x - this.x) < this.S * 0.46) { gain(it.val, it.x, it.y, it.el.textContent); drop(it); }
        else if (it.y > H + 40) { combo = 0; drop(it); }
      }
    },
  };

  // ── 산책 ──
  const walk = {
    S: 0, h: 0, vy: 0, g: 0, J: 0, hmax: 0, next: 0.6, sinceRock: 9, scroll: 0, scenery: 0,
    size() {
      this.S = Math.min(W * 0.26, H * 0.36, 200); pet.style.width = `${this.S}px`;
      this.hmax = Math.max(this.S * 0.95, 110);
      const air = 0.72; this.g = 8 * this.hmax / (air * air); this.J = this.g * air / 2;
    },
    point() { if (walk.h <= 0 && t >= -0.3) { walk.vy = walk.J; walk.h = 0.01; sfx.pop(); } },
    step(dt) {
      const ground = H * 0.8, px = W * 0.22;
      if (this.h > 0) { this.h += this.vy * dt; this.vy -= this.g * dt; if (this.h <= 0) { this.h = 0; this.vy = 0; pet.animate([{ scale: '1.1 .88' }, { scale: '1 1' }], { duration: 160 }); } }
      place(pet, px, ground - this.S / 2 - this.h);
      pet.classList.toggle('air', this.h > 0);
      const k = Math.max(0, t) / total, v = W * (0.4 + 0.2 * k) + 60;
      this.scroll -= v * dt;
      stage.style.setProperty('--scroll', `${this.scroll}px`);
      if ((this.scenery -= dt) <= 0) { // 뒤쪽 풍경
        this.scenery = rnd(0.9, 1.8);
        items.push({ el: add(pick(['🌳', '🌲', '🌷', '🌻', '🍄']), 'bg'), x: W + 60, y: ground - rnd(18, 34), slow: 0.55 });
      }
      this.sinceRock += dt;
      if (t >= 0 && (this.next -= dt) <= 0) {
        this.next = rnd(0.75, 1.35) - 0.2 * k;
        if (this.sinceRock > 1.5 && Math.random() < 0.45) {
          this.sinceRock = 0;
          items.push({ el: add(pick(['🪨', '🪵', '🌵']), 'rock'), x: W + 50, y: ground - 20, rock: true });
        } else {
          const high = Math.random() < 0.4 && this.sinceRock > 0.5;
          items.push({ el: add(high ? pick(['🍎', '🦋', '⭐']) : pick(['🌰', '🍓', '🌼']), ''), x: W + 50, y: ground - (high ? this.hmax * 0.95 : 22), high, val: 1 });
        }
      }
      const feet = this.h, head = this.h + this.S * 0.9;
      for (const it of [...items]) {
        it.x -= v * (it.slow || 1) * dt;
        place(it.el, it.x, it.y);
        if (it.x < -80) { drop(it); continue; }
        if (it.slow || it.hit || Math.abs(it.x - px) > this.S * 0.34) continue;
        if (it.rock) {
          if (feet < 34) { // 걸려 넘어짐: 점수는 그대로, 잠깐 휘청
            it.hit = true; combo = 0; sfx.no();
            pet.animate([{ rotate: '0deg' }, { rotate: '-16deg' }, { rotate: '12deg' }, { rotate: '0deg' }], { duration: 420 });
            it.el.animate([{ opacity: 1 }, { opacity: .3 }], { duration: 300, fill: 'forwards' });
          }
        } else {
          const iy = ground - it.y; // 땅에서의 높이
          if (iy >= feet - 10 && iy <= head + 10) { gain(it.val, it.x, it.y, it.el.textContent); drop(it); }
        }
      }
    },
  };

  const game = kind === 'ball' ? ball : walk;
  const onPoint = e => { e.preventDefault(); game.point(e); };
  const onMove = e => { if (kind === 'ball') game.point(e); };
  const onKey = e => { if (e.code === 'Space') game.point(e); };
  const onResize = () => { W = stage.clientWidth; H = stage.clientHeight; game.size(); };
  stage.addEventListener('pointerdown', onPoint);
  stage.addEventListener('pointermove', onMove);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
  game.size();

  function cleanup() {
    done = true;
    cancelAnimationFrame(raf);
    stage.removeEventListener('pointerdown', onPoint);
    stage.removeEventListener('pointermove', onMove);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
  }

  function frame(now) {
    if (done) return;
    const dt = Math.min(0.05, (now - last) / 1000); // 화면이 멈췄다 돌아와도 튀지 않게
    last = now;
    t += dt;
    game.step(dt);
    bar.style.width = `${Math.max(0, 100 - (Math.max(0, t) / total) * 100)}%`;
    if (t >= total) { cleanup(); onEnd(score); return; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return cleanup;
}
