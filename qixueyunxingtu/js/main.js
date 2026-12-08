import { PRESETS, ZONES, statusInfo } from './config.js';
import { createParticleScene } from './scene.js';
import { createTongueController } from './tongue.js';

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

const toggleBtn = document.createElement('button');
toggleBtn.textContent = '量化调节';
panel.classList.add('hide');
toggleBtn.onclick = () => {
  const hide = panel.classList.toggle('hide');
  toggleBtn.textContent = hide ? '量化调节' : '收起数值';
};
btnsEl.appendChild(toggleBtn);

const tongue = createTongueController({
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
