import { ZONES, statusInfo, ADVICE, MUSIC } from './config.js';
import { createSynth } from './music.js';

// ---- 今日调养 ----
// 只突出最需要关注的一脏：一句标题 + 吃/动/忌各一行；其余脏腑折叠成小标签
let advState = { vals: null, pick: -1, onClose: null };

export function renderAdvice(el, vals, onClose) {
  if (vals) advState = { vals, pick: -1, onClose };
  vals = advState.vals;
  const abn = vals.map((v, i) => ({ i, v, dev: Math.abs(v - 50) })).filter(o => o.dev > 10).sort((a, b) => b.dev - a.dev);
  const closeBtn = '<button type="button" class="adv-close" aria-label="关闭">×</button>';
  if (!abn.length) {
    el.innerHTML = `<div class="adv-head"><div><div class="adv-title">五脏平和</div><div class="adv-sub">保持现在的节奏就好</div></div>${closeBtn}</div>
      <div class="adv-line"><em>吃</em>清淡均衡</div><div class="adv-line"><em>动</em>散步、正常活动</div>`;
  } else {
    const cur = abn.find(o => o.i === advState.pick) || abn[0];
    const z = ZONES[cur.i];
    const hot = cur.v > 50;
    const a = ADVICE[z.id][hot ? 'hot' : 'low'];
    const others = abn.filter(o => o !== cur);
    el.innerHTML = `
      <div class="adv-head"><div>
        <div class="adv-title">${z.name}${hot ? '火偏旺 · 宜清降' : '气偏虚 · 宜温养'}</div>
        <div class="adv-sub">${z.name} ${cur.v} · ${statusInfo(cur.v).short}</div></div>${closeBtn}</div>
      <div class="adv-line"><em>吃</em>${a.eat}</div>
      <div class="adv-line"><em>动</em>${a.do}</div>
      <div class="adv-line"><em>忌</em>${a.avoid}</div>
      <div class="adv-foot">
        <span class="adv-sport ${hot && a.noHeavy ? 'rest' : ''}">${hot && a.noHeavy ? '今日宜轻运动' : '可正常运动'}</span>
        <button type="button" class="music-btn" data-zone="${z.id}" data-hot="${hot ? 1 : 0}" data-url="${MUSIC[z.id] || ''}">▶ ${z.name}之乐</button>
      </div>
      ${others.length ? `<div class="adv-others">另有 ${others.map(o => `<button type="button" data-i="${o.i}">${ZONES[o.i].name}${o.v > 50 ? '旺' : '虚'}</button>`).join('')}</div>` : ''}`;
    el.querySelectorAll('.adv-others button').forEach(b => b.addEventListener('click', () => {
      advState.pick = +b.dataset.i; haltPlayer(); renderAdvice(el); autoPlay(el);
    }));
    el.querySelectorAll('.music-btn').forEach(btn => btn.addEventListener('click', () => toggleMusic(btn)));
  }
  el.querySelector('.adv-close').addEventListener('click', () => advState.onClose && advState.onClose());
}

let player = null;
let playingBtn = null;
function setBtn(btn, on) { if (btn) btn.textContent = btn.textContent.replace(on ? '▶' : '⏸', on ? '⏸' : '▶'); }
function haltPlayer() {
  if (player) player.stop();
  player = null;
  setBtn(playingBtn, false);
  playingBtn = null;
}
function toggleMusic(btn) {
  if (playingBtn === btn) return haltPlayer();
  haltPlayer();
  if (btn.dataset.url) {
    const a = new Audio(btn.dataset.url);
    a.loop = true;
    a.play().catch(() => {});
    player = { stop: () => a.pause() };
  } else {
    player = createSynth(btn.dataset.zone, btn.dataset.hot === '1');
  }
  setBtn(btn, true);
  playingBtn = btn;
}
export function autoPlay(el, vals) {
  // 播放偏离最大的脏腑对应的配乐
  const btn = el.querySelector('.music-btn');
  if (btn && playingBtn !== btn) toggleMusic(btn);
}
export function stopMusic() { haltPlayer(); }

// ---- 折线图 ----
export const COLORS = ['#ff8a7a', '#8fd18f', '#f0c97a', '#7fc8ff', '#c9a0ff'];
function parseTime(t) { return new Date(String(t).replace(' ', 'T')).getTime() || 0; }

export function filterRange(history, days) {
  const cut = Date.now() - days * 86400000;
  return history.filter(r => parseTime(r.time) >= cut).sort((a, b) => parseTime(a.time) - parseTime(b.time));
}

export function renderTrend(el, history, days, onReplay) {
  el.dataset.days = days;
  const recs = filterRange(history, days);
  const W = 320, H = 150, L = 24, R = 8, T = 8, B = 20;
  let body;
  if (recs.length < 2) {
    body = `<div class="hist-empty"><div>${recs.length ? '再多一条记录就能画出折线' : '这段时间还没有记录'}</div></div>`;
  } else {
    const t0 = parseTime(recs[0].time), t1 = parseTime(recs[recs.length - 1].time) || t0 + 1;
    const x = r => L + ((parseTime(r.time) - t0) / Math.max(1, t1 - t0)) * (W - L - R);
    const y = v => T + (1 - v / 100) * (H - T - B);
    const lines = ZONES.map((z, i) =>
      `<polyline fill="none" stroke="${COLORS[i]}" stroke-width="1.6" points="${recs.map(r => `${x(r).toFixed(1)},${y(r.vals[i]).toFixed(1)}`).join(' ')}"/>`).join('');
    const guides = [40, 60].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(217,199,155,.25)" stroke-dasharray="3 3"/><text x="2" y="${y(v) + 3}" font-size="9" fill="#766c57">${v}</text>`).join('');
    const d = s => s.slice(5, 10);
    body = `<svg viewBox="0 0 ${W} ${H}" class="trend-svg">${guides}${lines}
      <text x="${L}" y="${H - 4}" font-size="9" fill="#766c57">${d(recs[0].time)}</text>
      <text x="${W - R}" y="${H - 4}" font-size="9" fill="#766c57" text-anchor="end">${d(recs[recs.length - 1].time)}</text></svg>
      <div class="trend-legend">${ZONES.map((z, i) => `<span><i style="background:${COLORS[i]}"></i>${z.name}</span>`).join('')}</div>
      <button type="button" class="btn-secondary trend-play">▶ 回放这段时间</button>`;
  }
  el.innerHTML = `
    <div class="trend-head"><span>气血趋势</span>
      <span class="trend-switch">
        <button type="button" data-d="7" class="${days === 7 ? 'act' : ''}">最近一周</button>
        <button type="button" data-d="30" class="${days === 30 ? 'act' : ''}">最近一月</button>
      </span></div>${body}`;
  el.querySelectorAll('.trend-switch button').forEach(b =>
    b.addEventListener('click', () => renderTrend(el, history, +b.dataset.d, onReplay)));
  const play = el.querySelector('.trend-play');
  if (play) play.addEventListener('click', () => onReplay(recs));
}
