// 농장의 다른 동물들이 같이 뛰어논다.
// 위치를 "지금 시각"만으로 계산하므로 화면을 다시 그려도 움직임이 끊기지 않는다.
// 24초마다 한 바퀴: 어슬렁 → 주인공 둘레를 도는 꼬리잡기 → 다 같이 폴짝 → 어슬렁.
import { floatUp, center } from './fx.js';

const CYCLE = 24, CHASE = [8, 16], JUMP = 16, LAP = 3.6;
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
let cheered = -1;

function frame() {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const scene = document.getElementById('scene');
  if (!scene || scene.classList.contains('editing')) return;
  const pals = scene.querySelectorAll('.other.play');
  if (!pals.length) return;
  const hero = scene.querySelector('.hog-wrap');
  const now = Date.now() / 1000, t = now % CYCLE, lap = Math.floor(now / CYCLE);
  const W = scene.clientWidth, H = scene.clientHeight;
  const cx = hero ? hero.offsetLeft + hero.offsetWidth / 2 : W / 2;
  const cy = hero ? hero.offsetTop + hero.offsetHeight * 0.86 : H * 0.75;
  const rx = Math.min(W * 0.36, (hero ? hero.offsetWidth * 0.62 : 0) + W * 0.12), ry = H * 0.07;
  // 꼬리잡기에 섞이는 정도(0=제자리 근처, 1=둘레를 돈다)
  const w = smooth((t - CHASE[0]) / 1.2) * smooth((CHASE[1] - t) / 1.2);
  const jumping = t >= JUMP && t < JUMP + 3.6;

  pals.forEach((el, i) => {
    const h = el.offsetHeight;
    // 어슬렁: 제자리 둘레를 천천히 오간다
    let x = Math.sin(now * 2 * Math.PI / (11 + i * 2) + i * 1.7) * W * 0.07;
    let y = Math.sin(now * 2 * Math.PI / (7 + i) + i * 2.3) * H * 0.02;
    let lean = 0, front = false;
    if (w > 0) {
      const th = (t - CHASE[0]) / LAP * 2 * Math.PI + i * 2 * Math.PI / pals.length;
      const tx = cx + rx * Math.cos(th) - (el.offsetLeft + el.offsetWidth / 2);
      const ty = cy + ry * Math.sin(th) - (el.offsetTop + h * 0.8);
      x += (tx - x) * w;
      y += (ty - y) * w - Math.abs(Math.sin((t - CHASE[0]) * 7 + i * 1.3)) * h * 0.22 * w;
      lean = -Math.sin(th) * 9 * w;
      front = w > 0.5 && Math.sin(th) > 0;
    }
    if (jumping) {
      const tj = t - JUMP - i * 0.22;
      if (tj > 0 && tj < 2.4) y -= Math.abs(Math.sin(tj * Math.PI / 0.8)) * h * 0.4;
    }
    el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    el.style.zIndex = front ? 3 : 1;
    const img = el.querySelector('.hog');
    if (img) img.style.rotate = `${lean.toFixed(1)}deg`;
  });

  // 주인공도 기분이 좋으면 같이 폴짝 뛴다
  if (hero) {
    let y = 0;
    if (jumping && hero.classList.contains('happy')) {
      const tj = t - JUMP - pals.length * 0.22;
      if (tj > 0 && tj < 2.4) y = -Math.abs(Math.sin(tj * Math.PI / 0.8)) * hero.offsetHeight * 0.14;
    }
    hero.style.translate = y ? `0 ${y.toFixed(1)}px` : '';
  }
  // 폴짝 뛸 때 음표와 하트가 한 번 올라온다
  if (jumping && cheered !== lap && t < JUMP + 1) {
    cheered = lap;
    pals.forEach(el => floatUp(center(el), ['🎶', '💕', '✨'], 2, 40));
  }
}

export function startFrolic() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(frame);
}
