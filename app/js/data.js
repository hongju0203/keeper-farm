// 게임 규칙 숫자 모음. 여기만 고치면 난이도·보상이 바뀐다.

export const APP_VERSION = '0.4 (문제집 수준 나눗셈)';  // 올릴 때마다 바꿔서 기기에 새 버전이 떴는지 확인한다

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
