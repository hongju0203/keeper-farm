// 고슴도치 그림. Codex가 그린 스프라이트 시트를 tools/cut_sprites.py 로 잘라 app/img/hog 에 넣은 것을 쓴다.
// mood: 'happy' | 'hungry' | 'eating' | 'love' | 'dirty' | 'sleep'

const FILES = { happy: 'happy', hungry: 'hungry', eating: 'eating', love: 'love', dirty: 'dirty', sleep: 'sleep' };

// 미리 받아 두어서 표정이 바뀔 때 깜빡이지 않게 한다.
Object.values(FILES).forEach(f => { const i = new Image(); i.src = `img/hog/${f}.webp`; });

export function hedgehogSVG({ mood = 'happy', stage = 0 } = {}) {
  const scale = [0.72, 0.86, 1][stage] ?? 1;
  const file = FILES[mood] || FILES.happy;
  return `<span class="hog-size" style="--s:${scale}"><img class="hog" src="img/hog/${file}.webp" alt="" draggable="false"></span>`;
}
