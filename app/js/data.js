// 게임 규칙 숫자 모음. 여기만 고치면 난이도·보상이 바뀐다.

export const APP_VERSION = '0.6 (독수리·소리·움직임)';  // 올릴 때마다 바꿔서 기기에 새 버전이 떴는지 확인한다

export const ROUND_SIZE = 5;        // 한 번의 사육 업무 = 문제 5개
export const DAILY_ROUNDS = 4;      // 하루에 보상을 받는 업무 횟수. 넘으면 연습만 가능.

export const RANKS = [
  { name: '수습 사육사', xp: 0, badge: '🌱' },
  { name: '정식 사육사', xp: 100, badge: '🌿' },
  { name: '수석 사육사', xp: 300, badge: '🌳' },
];

export function rankOf(xp) {
  let i = 0;
  RANKS.forEach((r, idx) => { if (xp >= r.xp) i = idx; });
  const cur = RANKS[i], next = RANKS[i + 1] || null;
  const pct = next ? Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100) : 100;
  return { ...cur, next, pct };
}

export const STAGES = [
  { key: 'baby', name: '아기', growth: 0 },
  { key: 'kid', name: '어린이', growth: 30 },
  { key: 'adult', name: '어른', growth: 100 },
];

export function stageOf(growth) {
  let i = 0;
  STAGES.forEach((s, idx) => { if (growth >= s.growth) i = idx; });
  const cur = STAGES[i], next = STAGES[i + 1] || null;
  const pct = next ? Math.round(((growth - cur.growth) / (next.growth - cur.growth)) * 100) : 100;
  return { ...cur, index: i, next, pct };
}

export const HAPPY_LINES = [
  '오늘도 만나서 좋아요!',
  '사육사님 최고예요 💛',
  '킁킁, 좋은 냄새가 나요',
  '같이 놀아요!',
  '농장이 참 포근해요',
];

// 동물들. price: 분양 코인, rank: 필요한 사육사 등급(RANKS 순서), food: 먹이 그림
// facts: 도감 카드. 첫 번째는 분양받으면, 두 번째는 어린이, 세 번째는 어른이 되면 열린다.
export const ANIMALS = {
  hedgehog: { name: '고슴도치', food: '🍎', price: 0, rank: 0, facts: [
    '고슴도치의 등에는 가시가 5천 개쯤 있어요.',
    '위험을 느끼면 몸을 동그랗게 말아서 가시 공이 돼요.',
    '밤에 활동하는 야행성 동물이에요. 낮에는 쿨쿨 자요.',
  ] },
  rabbit: { name: '토끼', food: '🥕', price: 60, rank: 0, facts: [
    '토끼의 앞니는 평생 계속 자라요. 그래서 딱딱한 것을 갉아 먹어요.',
    '기분이 아주 좋으면 공중으로 뛰어올라 몸을 비틀어요.',
    '긴 귀는 소리를 잘 듣게 해 주고, 더울 때 몸을 식혀 줘요.',
  ] },
  otter: { name: '수달', food: '🐟', price: 120, rank: 1, facts: [
    '수달은 발가락 사이에 물갈퀴가 있어서 헤엄을 잘 쳐요.',
    '물속에 들어가면 귀와 콧구멍을 꼭 닫을 수 있어요.',
    '털이 아주 촘촘해서 물속에서도 몸이 따뜻해요.',
  ] },
  redpanda: { name: '레서판다', food: '🎋', price: 200, rank: 1, facts: [
    '레서판다는 대나무 잎을 가장 좋아해요.',
    '대부분의 시간을 나무 위에서 보내요. 나무 타기 선수예요.',
    '추울 때는 폭신한 꼬리를 이불처럼 덮고 자요.',
  ] },
  penguin: { name: '펭귄', food: '🐟', price: 300, rank: 2, facts: [
    '펭귄은 날지 못하지만 물속에서는 아주 빠른 수영 선수예요.',
    '깃털이 촘촘하고 기름기가 있어서 물에 잘 젖지 않아요.',
    '황제펭귄 아빠는 알을 발등 위에 올려놓고 따뜻하게 품어요.',
  ] },
  eagle: { name: '독수리', food: '🐟', price: 150, rank: 1, facts: [
    '독수리는 눈이 아주 좋아서 높은 하늘에서도 땅 위의 작은 먹이를 찾아내요.',
    '큰 독수리는 날개를 쭉 펴면 어른 키보다 길어서 2미터가 넘기도 해요.',
    '높은 나무나 절벽에 나뭇가지로 커다란 둥지를 짓고, 해마다 고쳐서 다시 써요.',
  ] },
};

// 농장 꾸미기 물건. w: 농장 그림 너비에 대한 크기(%)
export const DECOR = {
  mushroom: { name: '버섯', price: 15, w: 11 },
  flowers: { name: '튤립 꽃밭', price: 20, w: 17 },
  hay: { name: '건초 더미', price: 25, w: 17 },
  balloons: { name: '풍선 팻말', price: 30, w: 15 },
  tree: { name: '사과나무', price: 40, w: 24 },
  pond: { name: '연못', price: 60, w: 26 },
  slide: { name: '미끄럼틀', price: 70, w: 22 },
  house: { name: '동물 집', price: 80, w: 26 },
};
