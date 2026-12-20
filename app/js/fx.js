// 화면 효과. 화면을 다시 그려도 끊기지 않도록 #app 바깥의 별도 층에 그린다.
const layer = document.createElement('div');
layer.id = 'fx';
document.body.appendChild(layer);

const rand = (a, b) => a + Math.random() * (b - a);

export function center(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function spawn(text, x, y, size) {
  const s = document.createElement('span');
  s.className = 'fx-p';
  s.textContent = text;
  s.style.cssText = `left:${x}px;top:${y}px;font-size:${size}px`;
  layer.appendChild(s);
  return s;
}

// 한 점에서 이모지가 사방으로 튀어 오른다.
export function burst({ x, y }, emojis, n = 10, spread = 110) {
  for (let i = 0; i < n; i++) {
    const el = spawn(emojis[i % emojis.length], x, y, rand(18, 34));
    const a = rand(0, Math.PI * 2), d = rand(spread * 0.4, spread);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - spread * 0.35;
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rand(-40, 40)}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 50}px)) scale(.8) rotate(${rand(-80, 80)}deg)`, opacity: 0 },
    ], { duration: rand(800, 1200), easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => el.remove();
  }
}

// 위로 떠오르는 방울(비누 거품, 하트).
export function floatUp({ x, y }, emojis, n = 8, width = 140) {
  for (let i = 0; i < n; i++) {
    const el = spawn(emojis[i % emojis.length], x + rand(-width / 2, width / 2), y + rand(-20, 40), rand(18, 36));
    const sway = rand(-30, 30);
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: `translate(calc(-50% + ${sway}px), calc(-50% - 50px)) scale(1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% - ${sway}px), calc(-50% - 170px)) scale(1.1)`, opacity: 0 },
    ], { duration: rand(1100, 1700), delay: i * 70, fill: 'backwards', easing: 'ease-out' }).onfinish = () => el.remove();
  }
}

// "+1 🍎" 같은 글자가 떠오른다.
export function rise({ x, y }, text) {
  const el = spawn(text, x, y, 26);
  el.classList.add('fx-text');
  el.animate([
    { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 },
    { transform: 'translate(-50%,-110%) scale(1.15)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 },
  ], { duration: 1300, easing: 'ease-out' }).onfinish = () => el.remove();
}

// 이모지 하나가 한 곳에서 다른 곳으로 포물선을 그리며 날아간다.
export function fly(from, to, emoji, ms = 480) {
  return new Promise(resolve => {
    const el = spawn(emoji, from.x, from.y, 40);
    const dx = to.x - from.x, dy = to.y - from.y;
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.8) rotate(0deg)' },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 90}px)) scale(1.3) rotate(180deg)`, offset: 0.5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6) rotate(360deg)` },
    ], { duration: ms, easing: 'ease-in-out' }).onfinish = () => { el.remove(); resolve(); };
  });
}

const COLORS = ['#ff8f8f', '#ffcf5c', '#8fd0ff', '#a8e0c0', '#d6b3ff', '#ffb3a8'];
export function confetti(n = 70) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = 'fx-c';
    const size = rand(7, 13);
    el.style.cssText = `left:${rand(0, 100)}vw;width:${size}px;height:${size * rand(0.5, 1.4)}px;background:${COLORS[i % COLORS.length]};border-radius:${Math.random() < 0.3 ? '50%' : '2px'}`;
    layer.appendChild(el);
    el.animate([
      { transform: `translate(0,-20px) rotate(0deg)`, opacity: 1 },
      { transform: `translate(${rand(-80, 80)}px, ${innerHeight + 40}px) rotate(${rand(360, 1080)}deg)`, opacity: 0.9 },
    ], { duration: rand(1500, 2800), delay: rand(0, 500), fill: 'backwards', easing: 'cubic-bezier(.3,.2,.6,1)' }).onfinish = () => el.remove();
  }
}
