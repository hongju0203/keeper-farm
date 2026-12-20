// 농장 상태 저장소: 기기 안(localStorage)에 저장하고, 바뀔 때마다 구독자(화면·동기화)에게 알린다.
const KEY = 'jua-farm-v1';
const listeners = new Set();

export const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD (기기 시간 기준)

function fresh() {
  return {
    v: 1,
    keeper: null,            // 사육사 이름
    coins: 0,
    xp: 0,
    items: { food: 3, soap: 1 },
    animals: [],             // {id,type,name,growth,fullness,clean,happy,tickAt}
    daily: { date: today(), rounds: 0, solved: 0, pets: 0 },
    stats: { solved: 0, firstTry: 0 },
    active: 'a1',            // 지금 돌보는 동물
    decor: { owned: [], placed: {} },  // placed: { 물건: {x, y} } (농장 그림 안의 위치 %)
    words: {},               // 영어 단어별로 맞힌 횟수
    review: { eng: {}, math: {} }, // 틀린 문제: 앞으로 한 번에 맞혀야 하는 횟수
    updatedAt: 0,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch (e) { /* 깨진 저장값은 버리고 새로 시작 */ }
  return fresh();
}

export let state = load();

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// 상태를 바꾼 뒤 부른다. remote=true 는 다른 기기에서 받아온 값이라 다시 올려보내지 않는다.
export function commit({ remote = false } = {}) {
  if (!remote) state.updatedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach(fn => fn({ remote }));
}

export function replaceState(next) {
  state = { ...fresh(), ...next };
  commit({ remote: true });
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// 시간이 지나면 배부름·깨끗함·기분이 조금씩 내려간다. 바닥이 있어서 동물이 아프거나 떠나지는 않는다.
export function tick() {
  const now = Date.now();
  let changed = false;
  if (state.daily.date !== today()) {
    state.daily = { date: today(), rounds: 0, solved: 0, pets: 0 };
    changed = true;
  }
  for (const a of state.animals) {
    const mins = (now - (a.tickAt || now)) / 60000;
    if (mins >= 6) {
      a.fullness = clamp(a.fullness - Math.floor(mins / 6), 15, 100);
      a.clean = clamp(a.clean - Math.floor(mins / 12), 15, 100);
      a.happy = clamp(a.happy - Math.floor(mins / 8), 30, 100);
      a.tickAt = now;
      changed = true;
    }
  }
  if (changed) commit();
}

export function startFarm(keeperName, animalName) {
  state.keeper = keeperName;
  state.animals = [{
    id: 'a1', type: 'hedgehog', name: animalName,
    growth: 0, fullness: 60, clean: 80, happy: 80, tickAt: Date.now(),
  }];
  commit();
}

export function feed(a) {
  if (state.items.food <= 0 || a.fullness >= 100) return false;
  state.items.food--;
  a.fullness = clamp(a.fullness + 25, 0, 100);
  a.happy = clamp(a.happy + 5, 0, 100);
  a.growth += 3;
  commit();
  return true;
}

export function wash(a) {
  if (state.items.soap <= 0 || a.clean >= 100) return false;
  state.items.soap--;
  a.clean = 100;
  a.happy = clamp(a.happy + 8, 0, 100);
  a.growth += 2;
  commit();
  return true;
}

export function pet(a) {
  a.happy = clamp(a.happy + 6, 0, 100);
  if (state.daily.pets < 5) a.growth += 1; // 쓰다듬기로 크는 건 하루 5번까지
  state.daily.pets++;
  commit();
}

export function adopt(type, name, price) {
  if (state.coins < price || state.animals.some(a => a.type === type)) return null;
  state.coins -= price;
  const a = { id: `a${Date.now()}`, type, name, growth: 0, fullness: 60, clean: 80, happy: 90, tickAt: Date.now() };
  state.animals.push(a);
  state.active = a.id;
  commit();
  return a;
}

export function selectAnimal(id) { state.active = id; commit(); }

export function buyDecor(id, price) {
  if (state.coins < price || state.decor.owned.includes(id)) return false;
  state.coins -= price;
  state.decor.owned.push(id);
  commit();
  return true;
}

export function placeDecor(id, x, y) { state.decor.placed[id] = { x, y }; commit(); }
export function storeDecor(id) { delete state.decor.placed[id]; commit(); }

export function resetAll() {
  state = fresh();
  commit();
}
