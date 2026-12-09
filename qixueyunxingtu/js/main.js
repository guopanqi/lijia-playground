import { PRESETS, ZONES, statusInfo } from './config.js';
import { createParticleScene } from './scene.js';
import { createTongueController } from './tongue.js';
import { filterRange, renderAdvice, autoPlay, stopMusic, COLORS } from './insights.js';
import { getHistory } from './storage.js';

const $ = id => document.getElementById(id);

const panel = $('panel');
const tagsEl = $('tags');
const btnsEl = $('btns');
const summaryEl = $('summary');
const bgEl = $('bg');
const activePill = $('activeDiagnosisPill');
const activePillText = $('activeDiagnosisText');
const entryBtn = $('tongueEntryBtn');
const entryCount = $('entryCount');

let targetVals = [50, 50, 50, 50, 50];
let curPreset = 'normal';
let customNote = '';
let activeRecord = null;

// Build organ sliders and 3D floating tags
const sliders = [];
const badges = [];
const tagEls = [];

ZONES.forEach((z, idx) => {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `
    <div class="row-top">
      <span>${z.name}</span>
      <span class="badge b-ok">50 平和</span>
    </div>
    <input type="range" min="0" max="100" value="50">
  `;
  panel.appendChild(row);

  const sl = row.querySelector('input');
  const bg = row.querySelector('.badge');
  sl.oninput = () => {
    targetVals[idx] = +sl.value;
    curPreset = null;
    customNote = '';
    activeRecord = null;
    tongue.clearActiveRecord();
    sceneApi.setTargets(targetVals);
    refreshUI();
  };
  sliders.push(sl);
  badges.push(bg);

  const tag = document.createElement('div');
  tag.className = 'tag ' + z.side;
  tag.innerHTML = `<i></i><b></b><span class="n">${z.name}</span><span class="v"></span>`;
  tagsEl.appendChild(tag);
  tagEls.push({ el: tag, v: new window.THREE.Vector3(...z.pos), side: z.side });
});

const sceneApi = createParticleScene({
  canvas: $('c'),
  tagEls,
});

function applyScores(arr, { note = '', presetKey = null, record = null, reveal = false } = {}) {
  targetVals = [...arr];
  targetVals.forEach((v, i) => {
    sliders[i].value = v;
  });
  curPreset = presetKey;
  customNote = note;
  activeRecord = record;
  sceneApi.setTargets(targetVals);
  if (reveal) sceneApi.triggerReveal();
  refreshUI();
}

// Preset buttons
Object.entries(PRESETS).forEach(([k, p]) => {
  const b = document.createElement('button');
  b.textContent = p.label;
  b.dataset.k = k;
  b.onclick = () => {
    tongue.clearActiveRecord();
    applyScores(p.vals, { presetKey: k });
  };
  btnsEl.appendChild(b);
});

// Presets + sliders are debug tools: collapsed by default behind a "调试" toggle
const debugBtn = document.createElement('button');
debugBtn.textContent = '⚙';
debugBtn.title = '调试';
debugBtn.className = 'debug-toggle';
const debugItems = [...btnsEl.querySelectorAll('button')];
const setDebug = (open) => {
  debugItems.forEach((b) => b.classList.toggle('hide', !open));
  if (!open) panel.classList.add('hide');
  btnsEl.classList.toggle('open', open);
  debugBtn.classList.toggle('on', open);
};
const replayBtn = document.createElement('button');
replayBtn.textContent = '预览回放';
replayBtn.onclick = () => {
  // 优先回放真实历史（最近30天），没有则用示例数据：肝火逐渐变旺
  const real = filterRange(getHistory(), 30);
  const demo = [[50,48,50,50,50],[52,56,48,48,50],[55,66,46,46,52],[58,76,44,44,52],[60,86,42,42,54],[62,92,38,40,54]]
    .map((vals, i) => ({ vals, time: `2026-01-0${i + 1} 07:30`, note: '示例：肝火渐旺' }));
  replay(real.length >= 2 ? real : demo);
};
btnsEl.appendChild(replayBtn);
debugItems.push(replayBtn);
const toggleBtn = document.createElement('button');
toggleBtn.textContent = '量化调节';
panel.classList.add('hide');
toggleBtn.onclick = () => {
  const hide = panel.classList.toggle('hide');
  toggleBtn.textContent = hide ? '量化调节' : '收起数值';
};
btnsEl.appendChild(toggleBtn);
debugItems.push(toggleBtn);
document.body.appendChild(debugBtn);
document.body.appendChild(btnsEl); // 移出带 transform 的 dock，fixed 才相对视口
let debugOpen = false;
debugBtn.onclick = () => setDebug((debugOpen = !debugOpen));
setDebug(false);

// ---- 回放：连续播放 + 可拖动的五脏曲线时间轴 ----
const replayBar = $('replayBar');
let replayRaf = 0;
function stopReplay() {
  cancelAnimationFrame(replayRaf);
  replayBar.classList.add('hide');
  $('dock').classList.remove('replaying');
}
function replay(recs) {
  stopReplay();
  if (recs.length < 2) return;
  closeAdvice();
  setDebug(false); debugOpen = false;
  $('dock').classList.add('replaying');

  const n = recs.length;
  const W = 320, H = 92, PX = 10, PT = 8, PB = 8;
  const X = i => PX + (i / (n - 1)) * (W - PX * 2);
  const Y = v => PT + (1 - v / 100) * (H - PT - PB);
  const path = k => recs.map((r, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(r.vals[k]).toFixed(1)}`).join(' ');
  const lines = ZONES.map((z, k) => `<path d="${path(k)}" fill="none" stroke="${COLORS[k]}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  const guides = [40, 60].map(v => `<line x1="${PX}" x2="${W - PX}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(217,199,155,.18)" stroke-dasharray="2 4"/>`).join('');
  const ticks = recs.map((_, i) => `<circle cx="${X(i)}" cy="${H - 2}" r="1.5" fill="#766c57"/>`).join('');
  const dots = ZONES.map((z, k) => `<circle class="rp-dot" r="3.2" fill="${COLORS[k]}" stroke="#0c1010" stroke-width="1.5"/>`).join('');
  const chips = ZONES.map((z, k) => `<div class="rp-chip"><i style="background:${COLORS[k]}"></i><span>${z.name}</span><b></b></div>`).join('');

  replayBar.innerHTML = `
    <div class="rp-top">
      <div class="rp-date"><span class="rp-md"></span><small class="rp-sub"></small></div>
      <div class="rp-ctl"><button type="button" class="rp-play" aria-label="播放/暂停">❚❚</button><button type="button" class="rp-stop">结束</button></div>
    </div>
    <svg class="rp-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><clipPath id="rpClip"><rect class="rp-clip" x="0" y="0" width="0" height="${H}"/></clipPath></defs>
      ${guides}
      <g opacity=".28">${lines}</g>
      <g clip-path="url(#rpClip)">${lines}</g>
      ${ticks}
      <line class="rp-head" y1="0" y2="${H}" stroke="#f0c97a" stroke-width="1"/>
      ${dots}
    </svg>
    <div class="rp-chips">${chips}</div>`;
  replayBar.classList.remove('hide');

  const q = sel => replayBar.querySelector(sel);
  const dateEl = q('.rp-date'), mdEl = q('.rp-md'), subEl = q('.rp-sub');
  const clip = q('.rp-clip'), head = q('.rp-head'), playBtn = q('.rp-play');
  const dotEls = [...replayBar.querySelectorAll('.rp-dot')];
  const chipEls = [...replayBar.querySelectorAll('.rp-chip b')];
  const svg = q('.rp-chart');

  const segDur = Math.max(0.9, Math.min(1.8, 8 / (n - 1)));
  let pos = 0, playing = true, last = performance.now(), shownIdx = -1;

  function render() {
    const i = Math.min(n - 2, Math.floor(pos));
    const f = pos - i;
    const A = recs[i], B = recs[i + 1];
    const vals = A.vals.map((v, k) => Math.round(v + (B.vals[k] - v) * f));
    const near = recs[Math.round(pos)];
    applyScores(vals, { note: near.note ? `${near.time.slice(5, 10)} · ${near.note}` : '' });

    const x = PX + (pos / (n - 1)) * (W - PX * 2);
    clip.setAttribute('width', x);
    head.setAttribute('x1', x); head.setAttribute('x2', x);
    dotEls.forEach((d, k) => { d.setAttribute('cx', x); d.setAttribute('cy', Y(vals[k])); });
    chipEls.forEach((c, k) => {
      const info = statusInfo(vals[k]);
      c.textContent = vals[k];
      c.style.color = info.color;
    });
    const idx = Math.round(pos);
    if (idx !== shownIdx) {
      shownIdx = idx;
      const t = recs[idx].time;
      mdEl.textContent = `${+t.slice(5, 7)}月${+t.slice(8, 10)}日`;
      subEl.textContent = `${t.slice(0, 4)} · ${t.slice(11, 16)}`;
      dateEl.classList.remove('tick'); void dateEl.offsetWidth; dateEl.classList.add('tick');
    }
    playBtn.textContent = playing ? '❚❚' : (pos >= n - 1 ? '↺' : '▶');
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (playing) {
      pos += dt / segDur;
      if (pos >= n - 1) { pos = n - 1; playing = false; }
    }
    render();
    replayRaf = requestAnimationFrame(frame);
  }

  playBtn.onclick = () => {
    if (!playing && pos >= n - 1) pos = 0;
    playing = !playing;
  };
  q('.rp-stop').onclick = stopReplay;

  const seek = e => {
    const r = svg.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    pos = Math.min(n - 1, Math.max(0, ((ratio * W - PX) / (W - PX * 2)) * (n - 1)));
    playing = false;
  };
  let dragging = false;
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture(e.pointerId); seek(e); });
  svg.addEventListener('pointermove', e => { if (dragging) seek(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });

  last = performance.now();
  replayRaf = requestAnimationFrame(frame);
}

// 今日调养：底部独立按钮 + 小弹窗（含配乐，自动播放）
const advicePop = $('advicePop');
const adviceBtn = document.createElement('button');
adviceBtn.type = 'button';
adviceBtn.className = 'advice-entry';
adviceBtn.textContent = '今日调养';
function closeAdvice() {
  advicePop.classList.add('hide');
  adviceBtn.classList.remove('act');
  stopMusic();
}
adviceBtn.onclick = () => {
  if (!advicePop.classList.contains('hide')) return closeAdvice();
  renderAdvice(advicePop, targetVals, closeAdvice);
  advicePop.classList.remove('hide');
  adviceBtn.classList.add('act');
  autoPlay(advicePop, targetVals);
};
$('dockBar').appendChild(adviceBtn);

const tongue = createTongueController({
  onReplay: replay,
  onVisualize(record) {
    applyScores(record.vals, {
      note: record.note,
      record,
      reveal: true,
    });
  },
  onHistoryChange(count) {
    entryCount.textContent = String(count);
    entryCount.classList.toggle('hide', count === 0);
  },
});

entryBtn.addEventListener('click', () => tongue.open('scan'));
activePill.addEventListener('click', () => tongue.open('history'));

function refreshUI() {
  document.querySelectorAll('#btns button[data-k]').forEach(b => {
    b.classList.toggle('act', b.dataset.k === curPreset);
  });

  const hots = [];
  const lows = [];
  targetVals.forEach((v, i) => {
    const info = statusInfo(v);
    badges[i].textContent = info.text;
    badges[i].className = 'badge ' + info.cls;

    const t = tagEls[i];
    if (v > 60 || v < 40) {
      t.el.style.setProperty('--c', info.color);
      t.el.querySelector('.v').textContent = v > 60 ? `${v} 上火` : `${v} 偏虚`;
      t.el.dataset.show = '1';
      (v > 60 ? hots : lows).push(`${ZONES[i].name}(${v})`);
    } else {
      t.el.dataset.show = '0';
    }
  });

  const [heart, liver, spleen, kidney, lung] = targetVals;
  const avg = Math.round((heart + liver + spleen + kidney + lung) / 5);
  if (customNote) {
    summaryEl.textContent = customNote;
  } else if (heart > 60 && kidney < 40) {
    summaryEl.textContent = `心肾不交 · 水少火浮（上焦心火浮炎，下焦肾水不足，腰腹断流）`;
  } else if (liver > 60 && spleen < 45) {
    summaryEl.textContent = `肝木克脾 · 左路肝火横逆冲撞中焦`;
  } else if (lung > 60 && hots.length === 1) {
    summaryEl.textContent = `肺热气逆 · 右路肃降受阻，气机反冲上胸`;
  } else if (spleen > 60 && hots.length === 1) {
    summaryEl.textContent = `中焦淤滞 · 脾胃气机在腹部聚团受阻`;
  } else if (hots.length) {
    summaryEl.textContent = `${hots.join('、')} 偏旺 · 局部气机上炎躁动`;
  } else if (lows.length) {
    summaryEl.textContent = `综合气血 ${avg} · ${lows.join('、')} 偏虚，环流迟缓`;
  } else {
    summaryEl.textContent = `综合气血 ${avg} · 五脏和调，左肝升、右肺降一气周流`;
  }

  if (activeRecord) {
    const shortTime = activeRecord.time ? activeRecord.time.slice(5, 16) : '刚刚';
    activePillText.textContent = `舌诊回放 · ${shortTime} · 切换记录`;
    activePill.classList.remove('hide');
  } else {
    activePill.classList.add('hide');
  }

  if (hots.length) {
    bgEl.style.background = 'radial-gradient(ellipse at 50% 45%,#280d0c 0%,#050303 72%)';
  } else if (lows.length) {
    bgEl.style.background = 'radial-gradient(ellipse at 50% 45%,#0e1722 0%,#040507 72%)';
  } else {
    bgEl.style.background = 'radial-gradient(ellipse at 50% 45%,#101d1c 0%,#040606 72%)';
  }
}

refreshUI();
