// 수학: 나머지가 없는 (두 자리 수) ÷ (한 자리 수).
// 원리셈 초등3 4권 1주차의 다섯 유형을 그대로 따른다:
//   가르기(수 막대) → 가로셈 → 세로셈 → ㄱ자 퍼즐 → 문장제
// 문제 하나는 여러 칸(steps)을 차례로 채우는 방식이다.
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[rnd(0, arr.length - 1)];

// 숫자 뒤에 붙는 조사 고르기 (예: 3은/4는, 6으로/7로)
function jo(n, kind) {
  const d = Math.abs(n) % 10;
  const batchim = [0, 1, 3, 6, 7, 8].includes(d);
  if (kind === '으로') return `${n}${batchim && ![1, 7, 8].includes(d) ? '으로' : '로'}`;
  const [withB, without] = { 은: ['은', '는'], 이: ['이', '가'], 을: ['을', '를'], 과: ['과', '와'] }[kind];
  return `${n}${batchim ? withB : without}`;
}

const skipCount = (b, upTo) => Array.from({ length: upTo / b }, (_, i) => b * (i + 1)).join(', ');

// 두 자리 수 a = b × q (q는 11 이상). noRound: 몫이 20, 30 같은 수가 아니게.
function pickDiv({ noRound = false } = {}) {
  for (;;) {
    const b = rnd(2, 9);
    const q = rnd(11, Math.floor(99 / b));
    if (q < 11 || (noRound && q % 10 === 0)) continue;
    return { a: b * q, b, q };
  }
}

// 십의 자리부터 가르기: 56 ÷ 4 → 40 ÷ 4 와 16 ÷ 4
function parts(a, b) {
  const q = a / b;
  const T = b * 10 * Math.floor(q / 10);
  return { T, R: a - T, qT: T / b, qR: (a - T) / b };
}

// 가로셈·퍼즐·문장제에서 쓰는 공통 힌트 (문제집의 가르기 방법)
function divideHints(a, b) {
  const { T, R, qT, qR } = parts(a, b);
  if (R === 0) return [`${Math.floor(a / 10)} ÷ ${b} 를 먼저 구하고 뒤에 0을 붙여요.`];
  return [
    `십의 자리부터 나눠요. ${a} = ${T} + ${jo(R, '으로')} 갈라서 생각해 봐요.`,
    `${T} ÷ ${b} = ${qT} 이에요. 그럼 ${R} ÷ ${b} 는 얼마일까요?`,
    `${T} ÷ ${b} = ${qT}, ${R} ÷ ${b} = ${qR}<br>두 몫을 더해 봐요.`,
  ];
}

// i번째 칸: 지난 칸은 답, 지금 칸은 입력 중인 수, 남은 칸은 빈칸으로 그린다.
function boxer(steps, i, input) {
  return (k, cls = '') => k < i ? `<b class="bx done ${cls}">${steps[k].answer}</b>`
    : k === i ? `<b class="bx now ${cls}">${input || '?'}</b>`
      : `<b class="bx ${cls}"></b>`;
}

// ① 가르기
function makeSplit(f) {
  const { a, b, q } = f || pickDiv({ noRound: true });
  const { T, R, qT, qR } = parts(a, b);
  const steps = [
    { answer: qT, hints: [`${T / 10} ÷ ${b} 를 먼저 구하고 뒤에 0을 붙여요.`, `${b} × □ = ${T / 10} 를 찾고, 그 수 뒤에 0을 붙여요.`] },
    { answer: qR, hints: [`${b}단 곱셈구구를 떠올려요. ${b} × □ = ${R}`, `${b}씩 뛰어 세어 봐요: ${skipCount(b, R)}<br>몇 번 뛰었을까요?`] },
    { answer: q, hints: [`위에서 구한 두 수를 더해요. ${qT} + ${qR}`] },
  ];
  return {
    type: 'split', a, b, steps, guide: '수를 갈라서 나눠 보아요',
    view(i, input) {
      const bx = boxer(steps, i, input);
      return `<div class="split">
        <span class="split-main">${a} ÷ ${b}</span>
        <span class="split-brace"></span>
        <div class="split-rows"><div>${T} ÷ ${b} = ${bx(0)}</div><div>${R} ÷ ${b} = ${bx(1)}</div></div>
        <span class="split-arrow">→</span>${bx(2, 'wide')}
      </div>`;
    },
  };
}

// ② 가로셈
function makeLine(f) {
  const { a, b, q } = f || pickDiv();
  const steps = [{ answer: q, hints: divideHints(a, b) }];
  return {
    type: 'line', a, b, steps, guide: '나눗셈을 하세요',
    view(i, input) { return `<p class="formula">${a} ÷ ${b} = ${boxer(steps, i, input)(0, 'wide')}</p>`; },
  };
}

// ③ 세로셈
function makeVertical(f) {
  const { a, b, q } = f || pickDiv({ noRound: true });
  const a1 = Math.floor(a / 10), a2 = a % 10, qt = Math.floor(q / 10), qo = q % 10;
  const p1 = b * qt, r1 = a1 - p1, r = r1 * 10 + a2;
  const steps = [
    { answer: qt, hints: [`십의 자리 숫자 ${a1} 안에 ${jo(b, '이')} 몇 번 들어갈까요?`, `${b} × ${qt} = ${b * qt} (좋아요), ${b} × ${qt + 1} = ${b * (qt + 1)} (${a1}보다 커요)`] },
    { answer: p1, hints: [`${b} × ${qt} 는 얼마일까요?`] },
    { answer: r, hints: [r1 > 0 ? `${a1} 빼기 ${jo(p1, '은')} ${r1}이에요. 일의 자리 ${jo(a2, '은')} 그대로 내려 써요.` : `${a1} 빼기 ${jo(p1, '은')} 0이에요. 일의 자리 ${a2}만 내려 써요.`, `${a} − ${p1 * 10} 을 계산해 봐요.`] },
    { answer: qo, hints: [`${jo(r, '을')} ${jo(b, '으로')} 나눠요. ${b} × □ = ${r}`, `${b}씩 뛰어 세어 봐요: ${skipCount(b, r)}<br>몇 번 뛰었을까요?`] },
  ];
  return {
    type: 'vertical', a, b, steps, guide: '세로셈으로 계산하세요',
    view(i, input) {
      const bx = boxer(steps, i, input);
      const rRow = i > 2 ? `<td>${r1 || ''}</td><td>${a2}</td>` : `<td colspan="2">${bx(2, 'wide')}</td>`;
      const end = i >= steps.length
        ? `<tr class="under"><td></td><td>${r1 || ''}</td><td>${a2}</td></tr><tr><td></td><td></td><td>0</td></tr>` : '';
      return `<table class="vdiv">
        <tr><td></td><td>${bx(0)}</td><td>${bx(3)}</td></tr>
        <tr><td class="dv">${b} <span>)</span></td><td class="top">${a1}</td><td class="top">${a2}</td></tr>
        <tr class="under"><td></td><td>${bx(1)}</td><td></td></tr>
        <tr><td></td>${rRow}</tr>${end}
      </table>`;
    },
  };
}

// ④ ㄱ자 퍼즐: 같은 수를 오른쪽과 아래쪽으로 각각 나눈다
function makePuzzle(f) {
  for (;;) {
    const a = f ? f.a : rnd(24, 96);
    const ds = [2, 3, 4, 5, 6, 7, 8].filter(d => a % d === 0 && a / d >= 11);
    if (ds.length < 2) continue;
    const b1 = f && ds.includes(f.b) ? f.b : pick(ds), b2 = pick(ds.filter(d => d !== b1));
    const steps = [
      { answer: a / b1, hints: divideHints(a, b1) },
      { answer: a / b2, hints: divideHints(a, b2) },
    ];
    return {
      type: 'puzzle', a, b: b1, steps, guide: '빈 곳에 알맞은 수를 써넣으세요',
      pair: i => ({ a, b: i >= 1 ? b2 : b1 }),
      view(i, input) {
        const bx = boxer(steps, i, input);
        return `<div class="lpuz">
          <span class="n n-main">${a}</span><span class="op">÷ ${b1} →</span>${bx(0, 'wide')}
          <span class="op">÷ ${b2}<br>↓</span><i></i><i></i>
          ${bx(1, 'wide')}
        </div>`;
      },
    };
  }
}

// ⑤ 문장제: 식을 세우고 답을 구한다
const STORIES = [
  (a, b) => [`고슴도치 먹이 ${a}개를 한 그릇에 ${b}개씩 담으려고 해요. 그릇은 모두 몇 개 필요할까요?`, '개'],
  (a, b) => [`당근 ${a}개를 토끼 ${b}마리에게 똑같이 나눠 주려고 해요. 한 마리에게 몇 개씩 줄 수 있을까요?`, '개'],
  (a, b) => [`건초 ${a}묶음을 하루에 ${b}묶음씩 주려고 해요. 며칠 동안 줄 수 있을까요?`, '일'],
  (a, b) => [`동물 친구 ${a}마리가 한 우리에 ${b}마리씩 살아요. 우리는 모두 몇 개일까요?`, '개'],
  (a, b) => [`물고기 ${a}마리를 펭귄 ${b}마리에게 똑같이 나눠 주려고 해요. 한 마리가 몇 마리씩 먹을까요?`, '마리'],
  (a, b) => [`농장 울타리 ${a}칸을 하루에 ${b}칸씩 칠하려고 해요. 며칠이 걸릴까요?`, '일'],
];

function makeStory(f) {
  const { a, b, q } = f || pickDiv();
  const [text, unit] = pick(STORIES)(a, b);
  const steps = [
    { answer: b, hints: [`전체 ${jo(a, '을')} 몇씩 나누는지 문제에서 찾아봐요.`, `${a} ÷ □ 에서 □ 는 "똑같이 나누는 수"예요.`] },
    { answer: q, hints: divideHints(a, b) },
  ];
  return {
    type: 'story', a, b, steps, guide: '식을 세우고 답을 구하세요',
    view(i, input) {
      const bx = boxer(steps, i, input);
      return `<p class="qtext">${text}</p>
        <p class="story-eq">식: ${a} ÷ ${bx(0)} = ${bx(1, 'wide')} <small>${unit}</small></p>`;
    },
  };
}

// 한 번의 사육 업무: 문제집 순서대로 쉬운 유형에서 응용까지 한 문제씩
const ORDER = [makeSplit, makeLine, makeVertical, makePuzzle, makeStory];

const TYPES = ['split', 'line', 'vertical', 'puzzle', 'story'];
export const keyOf = p => `${p.type}|${p.a}|${p.b}`;

// 틀렸던 문제를 똑같이 다시 만든다. key: "유형|나누어지는 수|나누는 수"
export function remake(key) {
  const [type, a, b] = key.split('|'), i = TYPES.indexOf(type);
  const A = Number(a), B = Number(b);
  if (i < 0 || !(B >= 2 && B <= 9) || A % B || A / B < 11 || A > 99) return null;
  return ORDER[i]({ a: A, b: B, q: A / B });
}

// review: { "유형|a|b": 남은 복습 횟수 }. 틀렸던 문제가 있으면 그 유형 자리에 먼저 낸다.
export function makeRound(count, review = {}) {
  const seen = new Set(), out = [];
  const due = Object.keys(review).filter(k => review[k] > 0);
  while (out.length < count) {
    const type = TYPES[out.length % TYPES.length], make = ORDER[out.length % ORDER.length];
    const mine = due.filter(k => k.startsWith(`${type}|`));
    let p = mine.length ? remake(pick(mine)) : null, guard = 0;
    if (p && !seen.has(`${p.a}/${p.b}`)) p.review = true;
    else do { p = make(); } while (seen.has(`${p.a}/${p.b}`) && guard++ < 50);
    seen.add(`${p.a}/${p.b}`);
    out.push(p);
  }
  return out;
}

// ───────── 원리 설명 ─────────
// 문제집의 수 막대 그림처럼, 십 막대와 낱개를 묶음에 나눠 담는 과정을 한 장면씩 보여 준다.
// 마지막 장면은 답을 숫자로 말하지 않고 그림을 세어 보게 한다.
const rods = n => '<i class="rod"></i>'.repeat(n);
const units = n => '<i class="unit"></i>'.repeat(n);
const groups = (n, inner) => `<div class="grps">${Array.from({ length: n }, () => `<span class="grp">${inner}</span>`).join('')}</div>`;

export function explainSteps(a, b) {
  const a1 = Math.floor(a / 10), a2 = a % 10, q = a / b;
  const qt = Math.floor(q / 10), qo = q % 10, r1 = a1 - b * qt, r = r1 * 10 + a2;
  const steps = [{
    text: `${jo(a, '은')} 십 막대 ${a1}개${a2 ? `와 낱개 ${a2}개` : ''}예요. 이것을 ${b}묶음으로 똑같이 나눌 거예요.`,
    html: `<div class="pile">${rods(a1)}${units(a2)}</div>`,
  }, {
    text: r1 > 0
      ? `먼저 십 막대 ${a1}개를 ${b}묶음에 나눠요. 한 묶음에 ${qt}개씩 주면 ${r1}개가 남아요.`
      : `먼저 십 막대 ${a1}개를 ${b}묶음에 나눠요. 한 묶음에 ${qt}개씩, 딱 맞게 나눠져요.`,
    html: `${groups(b, rods(qt))}<div class="pile left"><small>남은 것</small>${rods(r1)}${units(a2)}</div>`,
  }];
  if (r1 > 0) steps.push({
    text: `남은 십 막대 ${r1}개는 낱개 ${r1 * 10}개로 바꿀 수 있어요.${a2 ? ` 원래 있던 낱개 ${a2}개와 합치면 낱개가 ${r}개!` : ''}`,
    html: `${groups(b, rods(qt))}<div class="pile left"><small>남은 것</small>${units(r)}</div>`,
  });
  steps.push({
    text: qo > 0
      ? `이제 낱개 ${r}개를 ${b}묶음에 똑같이 나눠요. 한 묶음에 십 막대와 낱개가 몇 개씩인지 세어 봐요. 그게 바로 몫이에요!`
      : `남은 것이 없어요. 한 묶음에 십 막대가 몇 개인지 세어 봐요. 그게 바로 몫이에요!`,
    html: groups(b, rods(qt) + units(qo)),
  });
  return steps;
}
