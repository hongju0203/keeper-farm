// 기기 연동: 가족 코드 하나로 농장 상태(JSON)를 클라우드(Supabase)에 올리고 내려받는다.
// 설정 전에는 아무 일도 하지 않고, 앱은 기기 안 저장만으로 동작한다.
import { state, replaceState, subscribe } from './store.js';

const CFG_KEY = 'jua-sync-v1';
let status = 'off'; // off | ok | syncing | error
let timer = null;
const statusListeners = new Set();

export function getConfig() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY)) || null; } catch { return null; }
}
export function setConfig(cfg) {
  if (cfg) localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  else localStorage.removeItem(CFG_KEY);
}
export const getStatus = () => status;
export const onStatus = fn => statusListeners.add(fn);
function setStatus(s) { status = s; statusListeners.forEach(fn => fn(s)); }

async function rpc(name, body) {
  const cfg = getConfig();
  const res = await fetch(`${cfg.url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`sync ${name} ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function push() {
  const cfg = getConfig();
  if (!cfg) return;
  try {
    setStatus('syncing');
    await rpc('put_farm', { p_code: cfg.code, p_state: state });
    setStatus('ok');
  } catch (e) { setStatus('error'); }
}

// 클라우드 쪽이 더 최신이면 받아오고, 이 기기가 더 최신이면 올린다.
export async function pull() {
  const cfg = getConfig();
  if (!cfg) return;
  try {
    setStatus('syncing');
    const remote = await rpc('get_farm', { p_code: cfg.code });
    if (remote && (remote.updatedAt || 0) > (state.updatedAt || 0)) replaceState(remote);
    else if ((state.updatedAt || 0) > ((remote && remote.updatedAt) || 0)) await rpc('put_farm', { p_code: cfg.code, p_state: state });
    setStatus('ok');
  } catch (e) { setStatus('error'); }
}

export function initSync() {
  if (!getConfig()) { setStatus('off'); return; }
  pull();
  subscribe(({ remote }) => {
    if (remote) return;
    clearTimeout(timer);
    timer = setTimeout(push, 2000);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pull();
    else { clearTimeout(timer); push(); }
  });
}
