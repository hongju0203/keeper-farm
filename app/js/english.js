// 영어 단어: 영어 뜻을 보고 듣고 단어를 맞힌다.
// 단어·품사·뜻은 학원 단어장(Explore! Grade 1, Ch.3 Lesson 3)에서, 예문은 농장 이야기로 새로 지었다.
// set: 단어장에 표시된 시험 범위 (1 = 1~10번, 2 = 11~20번, 3 = 21~27번)
export const WORDS = [
  { w: 'push', pos: 'noun', ko: '미는 힘', def: 'a force that moves something away', ex: 'A gentle push moves the swing.', set: 1 },
  { w: 'away from', pos: 'preposition', ko: '~에서 떠나서', def: 'not close to something', ex: 'The rabbit hops away from the pond.', set: 1 },
  { w: 'pull', pos: 'noun', ko: '당기는 힘', def: 'a force that moves something closer', ex: 'One strong pull opens the barn door.', set: 1 },
  { w: 'toward', pos: 'preposition', ko: '~쪽으로, ~을 향하여', def: 'moving closer to something', ex: 'The hedgehog walks toward the apple.', set: 1 },
  { w: 'position', pos: 'noun', ko: '위치', def: 'where something is', ex: 'Put the food bowl in the right position.', set: 1 },
  { w: 'motion', pos: 'noun', ko: '운동, 움직임', def: "a change in an object's position", ex: 'The otter is always in motion.', set: 1 },
  { w: 'kick', pos: 'verb', ko: '(발로) 차다', def: 'to hit something with your foot', ex: 'Do not kick the fence.', set: 1 },
  { w: 'speed', pos: 'noun', ko: '속도', def: 'how fast or slow an object moves', ex: 'The rabbit runs at a high speed.', set: 1 },
  { w: 'direction', pos: 'noun', ko: '방향', def: 'the path on which something moves', ex: 'The penguins walk in the same direction.', set: 1 },
  { w: 'course', pos: 'noun', ko: '항로, 길', def: 'the way something goes', ex: 'The boat changed its course.', set: 1 },
  { w: 'path', pos: 'noun', ko: '길', def: 'the way something moves along', ex: 'The hedgehog follows the garden path.', set: 2 },
  { w: 'forward', pos: 'adverb', ko: '앞으로, 앞쪽으로', def: 'moving ahead', ex: 'The otter swims forward.', set: 2 },
  { w: 'backward', pos: 'adverb', ko: '뒤로, 뒤쪽으로', def: 'moving back', ex: 'The puppy takes one step backward.', set: 2 },
  { w: 'soccer', pos: 'noun', ko: '축구', def: 'a game played by kicking a ball', ex: 'We play soccer on the farm.', set: 2 },
  { w: 'net', pos: 'noun', ko: '골대, 골문', def: 'a mesh used to catch or stop a ball', ex: 'The ball goes into the net.', set: 2 },
  { w: 'catch', pos: 'verb', ko: '잡다', def: 'to stop and hold something', ex: 'The otter can catch a fish.', set: 2 },
  { w: 'mathematician', pos: 'noun', ko: '수학자', def: 'a person who studies or works with math', ex: 'A mathematician counted all the apples.', set: 2 },
  { w: 'spaceship', pos: 'noun', ko: '우주선', def: 'a vehicle that goes into space', ex: 'The spaceship is as big as a barn.', set: 2 },
  { w: 'blast off', pos: 'phrasal verb', ko: '솟아오르다, 발사되다', def: 'to fly up into space', ex: 'The rocket will blast off at noon.', set: 2 },
  { w: 'journey', pos: 'noun', ko: '여행, 여정', def: 'a long trip', ex: 'The penguins begin a long journey.', set: 2 },
  { w: 'astronaut', pos: 'noun', ko: '우주비행사', def: 'a person who travels in space', ex: 'The astronaut waves from the window.', set: 3 },
  { w: 'space', pos: 'noun', ko: '우주', def: 'the area above Earth', ex: 'There are many stars in space.', set: 3 },
  { w: 'along', pos: 'preposition', ko: '~을 따라', def: 'moving next to something', ex: 'The ducks walk along the river.', set: 3 },
  { w: 'share', pos: 'verb', ko: '공유하다, 함께 나누다', def: 'to give some of what you have to others', ex: 'The rabbits share one big carrot.', set: 3 },
  { w: 'prediction', pos: 'noun', ko: '예측, 예견', def: 'a guess about what will happen', ex: 'My prediction is that it will rain.', set: 3 },
  { w: 'roll', pos: 'verb', ko: '굴리다', def: 'to move by turning over', ex: 'The hedgehog can roll into a ball.', set: 3 },
  { w: 'observation', pos: 'noun', ko: '관찰', def: 'the act of looking at something to gather information', ex: 'The zookeeper writes an observation every day.', set: 3 },
];

// 지금 더 자주 나와야 하는 범위일수록 숫자가 크다. 시험 범위가 바뀌면 여기만 고친다.
const SET_WEIGHT = { 1: 1, 2: 3, 3: 2 };

// 뜻이 서로 비슷해서 보기에 함께 나오면 헷갈리는 단어들
const SIMILAR = [['course', 'path', 'direction'], ['forward', 'toward'], ['journey', 'course']];
const clash = (a, b) => SIMILAR.some(g => g.includes(a) && g.includes(b));

const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 덜 익힌 단어, 시험 범위 단어가 더 자주 뽑힌다.
function pickWords(count, progress, review) {
  // 틀렸던 단어를 먼저(한 번에 3개까지), 나머지는 가중치에 따라 뽑는다.
  const due = shuffle(WORDS.filter(w => review[w.w] > 0)).slice(0, 3);
  const pool = WORDS.filter(w => !due.includes(w)).map(word => ({ word, weight: SET_WEIGHT[word.set] / (1 + (progress[word.w] || 0)) }));
  const out = [];
  count -= due.length;
  while (out.length < count && pool.length) {
    let r = Math.random() * pool.reduce((s, p) => s + p.weight, 0);
    const i = pool.findIndex(p => (r -= p.weight) <= 0);
    out.push(pool.splice(i < 0 ? 0 : i, 1)[0].word);
  }
  return shuffle([...due, ...out]);
}

export function makeQuestion(word, kind) {
  if (kind === 'choice') {
    const others = shuffle(WORDS.filter(o => o.w !== word.w && !clash(o.w, word.w))).slice(0, 3);
    return { kind, word, options: shuffle([word, ...others]).map(o => o.w) };
  }
  const letters = word.w.replace(/ /g, '').split('');
  let tiles = shuffle(letters);
  if (letters.length > 1 && tiles.join('') === letters.join('')) tiles = [...tiles.slice(1), tiles[0]];
  return { kind: 'spell', word, letters, tiles };
}

// 앞의 세 문제는 보기에서 고르기, 뒤의 두 문제는 글자를 눌러 철자 맞추기
export function makeEnglishRound(count, progress = {}, review = {}) {
  return pickWords(count, progress, review).map((word, i) =>
    ({ ...makeQuestion(word, i < 3 ? 'choice' : 'spell'), review: review[word.w] > 0 }));
}
