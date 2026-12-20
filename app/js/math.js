// 수학: 나눗셈 시작 단계 샘플 문제. 2단계에서 진도 문제 기반 세트로 바꾼다.
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[rnd(0, arr.length - 1)];

// 지금까지 푼 문제 수에 따라 조금씩 어려워진다.
function levelOf(solved) { return solved < 10 ? 0 : solved < 30 ? 1 : 2; }

const LEVELS = [
  { types: ['share'], b: [2, 5], q: [1, 5] },
  { types: ['share', 'share', 'group', 'inverse', 'div'], b: [2, 6], q: [2, 7] },
  { types: ['share', 'group', 'inverse', 'div', 'div'], b: [2, 9], q: [2, 9] },
];

const apples = n => '🍎'.repeat(n);

function build(type, a, b, q, animalName) {
  const answer = q;
  let text, visual = '';
  if (type === 'share') {
    text = `먹이 ${a}개를 고슴도치 ${b}마리에게 똑같이 나눠 주려고 해요. 한 마리에게 몇 개씩 줄 수 있을까요?`;
    if (a <= 30) visual = `<div class="pics">${apples(a)}</div><div class="pics big">${'🦔'.repeat(b)}</div>`;
  } else if (type === 'group') {
    text = `먹이 ${a}개를 한 그릇에 ${b}개씩 담으려고 해요. 그릇은 몇 개 필요할까요?`;
    if (a <= 30) visual = `<div class="pics">${apples(a)}</div>`;
  } else if (type === 'inverse') {
    text = `${b} × □ = ${a}`;
  } else {
    text = `${a} ÷ ${b} = □`;
  }

  const skip = Array.from({ length: q }, (_, i) => b * (i + 1)).join(', ');
  const hint1 = type === 'share' ? `${b}마리에게 하나씩 차례차례 나눠 준다고 생각해 봐요.`
    : type === 'group' ? `${b}개씩 묶어서 세어 봐요.`
    : `${b}단 곱셈구구를 떠올려 봐요. ${b} × □ = ${a}`;
  const hint2 = `${b}씩 뛰어 세어 봐요: ${skip}<br>몇 번 뛰었을까요?`;
  // 마지막 힌트는 답을 말해 주지 않고 그림을 세어 보게 한다.
  const groups = type === 'group'
    ? { n: q, each: b, ask: '그릇이 몇 개인지 세어 봐요.' }
    : { n: b, each: q, ask: '한 접시에 몇 개인지 세어 봐요.' };
  const hint3 = `<div class="plates">${Array.from({ length: groups.n }, () => `<span class="plate">${apples(groups.each)}</span>`).join('')}</div>${groups.ask}`;

  return { type, a, b, answer, text, visual, isFormula: type === 'inverse' || type === 'div', hints: [hint1, hint2, hint3] };
}

export function makeRound(count, solved) {
  const L = LEVELS[levelOf(solved)];
  const seen = new Set(), out = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const b = rnd(...L.b), q = rnd(...L.q), type = pick(L.types);
    const key = `${type}-${b}-${q}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(build(type, b * q, b, q));
  }
  return out;
}
