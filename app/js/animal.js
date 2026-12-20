// 동물 그림. Codex가 그린 스프라이트 시트를 tools/cut_sprites.py 로 잘라 app/img/<동물>/ 에 넣은 것을 쓴다.
// mood: 'happy' | 'hungry' | 'eating' | 'love' | 'dirty' | 'sleep'
import { ANIMALS } from './data.js';

const MOODS = ['happy', 'hungry', 'eating', 'love', 'dirty', 'sleep'];

// 미리 받아 두어서 표정이 바뀔 때 깜빡이지 않게 한다.
const warmed = new Set();
export function warm(type) {
  if (warmed.has(type) || !ANIMALS[type]) return;
  warmed.add(type);
  MOODS.forEach(m => { const i = new Image(); i.src = `img/${type}/${m}.webp`; });
}

export function animalImg({ type = 'hedgehog', mood = 'happy', stage = 0 } = {}) {
  warm(type);
  const scale = [0.72, 0.86, 1][stage] ?? 1;
  const file = MOODS.includes(mood) ? mood : 'happy';
  return `<span class="hog-size" style="--s:${scale}"><img class="hog" src="img/${type}/${file}.webp" alt="" draggable="false"></span>`;
}
