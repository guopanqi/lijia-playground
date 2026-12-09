import { renderTrend, stopMusic } from './insights.js';
import { TONGUE_API_URL, ZONES, statusInfo } from './config.js';
import {
  clearHistory,
  deleteRecord,
  getHistory,
  saveRecord,
} from './storage.js';

function compressImage(file, maxW = 640, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const imgEl = new Image();
    const objUrl = URL.createObjectURL(file);
    imgEl.onload = () => {
      URL.revokeObjectURL(objUrl);
      const scale = Math.min(1, maxW / Math.max(imgEl.width, imgEl.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(imgEl.width * scale));
      cv.height = Math.max(1, Math.round(imgEl.height * scale));
      cv.getContext('2d').drawImage(imgEl, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', quality));
    };
    imgEl.onerror = err => {
      URL.revokeObjectURL(objUrl);
      reject(err);
    };
    imgEl.src = objUrl;
  });
}

function renderOrganBars(vals) {
  return ZONES.map((z, i) => {
    const v = vals[i];
    const info = statusInfo(v);
    return `
      <div class="organ-bar-row">
        <div class="organ-bar-top">
          <div>
            <span class="organ-name">${z.name}</span>
            <span class="organ-region">${z.region}</span>
          </div>
          <span class="badge ${info.cls}">${info.text}</span>
        </div>
        <div class="meter-track">
          <div class="meter-dot" style="left:${v}%;--dot-c:${info.color}"></div>
        </div>
      </div>`;
  }).join('');
}

export function createTongueController({ onVisualize, onHistoryChange, onReplay }) {
  const backdrop = document.getElementById('tongueBackdrop');
  const sheet = document.getElementById('tongueSheet');
  const closeBtn = document.getElementById('tsCloseBtn');
  const sheetBody = sheet.querySelector('.ts-body');

  const tabBtns = document.querySelectorAll('.ts-tab');
  const scanPane = document.getElementById('paneScan');
  const historyPane = document.getElementById('paneHistory');
  const tabHistCount = document.getElementById('tabHistCount');

  const captureBlock = document.getElementById('captureBlock');
  const viewfinder = document.getElementById('viewfinder');
  const vfPhoto = document.getElementById('vfPhoto');
  const scanStatus = document.getElementById('scanStatus');
  const cameraInput = document.getElementById('tongueCameraInput');
  const albumInput = document.getElementById('tongueAlbumInput');
  const btnCamera = document.getElementById('btnTakePhoto');
  const btnAlbum = document.getElementById('btnPickAlbum');
  const errorBox = document.getElementById('tsErrorBox');

  const resultCard = document.getElementById('resultCard');
  const resultThumb = document.getElementById('resultThumb');
  const resultNote = document.getElementById('resultNote');
  const resultBars = document.getElementById('resultBars');
  const btnApplyViz = document.getElementById('btnApplyViz');
  const btnRescan = document.getElementById('btnRescan');

  const histCountLabel = document.getElementById('histCountLabel');
  const clearHistBtn = document.getElementById('clearHistBtn');
  const histContainer = document.getElementById('histContainer');

  let trendDays = 7;
  let activeTab = 'scan';
  let activeRecordId = null;
  let pendingRecord = null;
  let isScanning = false;

  function switchTab(tab) {
    activeTab = tab;
    tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    scanPane.classList.toggle('hide', tab !== 'scan');
    historyPane.classList.toggle('hide', tab !== 'history');
    if (tab === 'history') renderHistory();
    else if (pendingRecord) sheetBody.scrollTop = 0;
  }

  tabBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  function open(tab = 'scan') {
    renderHistory();
    switchTab(tab);
    backdrop.classList.add('open');
    sheet.classList.add('open');
  }

  function close() {
    backdrop.classList.remove('open');
    sheet.classList.remove('open');
    stopMusic();
  }

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheet.classList.contains('open')) close();
  });

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hide');
  }

  function clearError() {
    errorBox.classList.add('hide');
    errorBox.innerHTML = '';
  }

  function resetToCapture() {
    pendingRecord = null;
    isScanning = false;
    clearError();
    captureBlock.classList.remove('hide');
    resultCard.classList.add('hide');
    sheetBody.scrollTop = 0;
    viewfinder.classList.remove('has-photo', 'scanning');
    vfPhoto.removeAttribute('src');
    btnCamera.disabled = false;
    btnAlbum.disabled = false;
  }

  function showResult(record) {
    pendingRecord = record;
    if (record.thumb) {
      resultThumb.src = record.thumb;
      resultThumb.style.display = 'block';
    } else {
      resultThumb.style.display = 'none';
    }
    resultNote.textContent = record.note || '已完成舌象辨识';
    resultBars.innerHTML = renderOrganBars(record.vals);
    captureBlock.classList.add('hide');
    resultCard.classList.remove('hide');
    if (activeTab === 'scan') sheetBody.scrollTop = 0;
  }

  async function handleFile(file) {
    if (!file || isScanning) return;
    clearError();
    isScanning = true;
    btnCamera.disabled = true;
    btnAlbum.disabled = true;

    let dataUrl = '';
    let thumbUrl = '';
    try {
      scanStatus.textContent = '正在读取舌象照片…';
      dataUrl = await compressImage(file, 640, 0.82);
      thumbUrl = await compressImage(file, 140, 0.72);
      vfPhoto.src = dataUrl;
      viewfinder.classList.add('has-photo', 'scanning');
    } catch {
      isScanning = false;
      btnCamera.disabled = false;
      btnAlbum.disabled = false;
      showError('无法读取该图片，请重新拍摄或选择常见图片格式。');
      return;
    }

    scanStatus.textContent = '通义千问正在辨识舌质与舌苔…';
    const stageTimer = setTimeout(() => {
      if (isScanning) scanStatus.textContent = '正在映射心、肝、脾胃、肺、肾五脏气血…';
    }, 2400);

    try {
      const resp = await fetch(TONGUE_API_URL, {
        signal: AbortSignal.timeout(55_000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: dataUrl }),
      });
      const res = await resp.json().catch(() => ({}));

      if (!resp.ok || res.error) {
        throw new Error(res.error || `请求失败 (${resp.status})`);
      }

      if (res.valid === false) {
        viewfinder.classList.remove('scanning');
        showError(res.reason || '未识别到清晰舌象，请在自然光下重新拍摄。');
        return;
      }

      const vals = [res.heart, res.liver, res.spleen, res.kidney, res.lung];
      if (res.valid !== true || !vals.every(Number.isFinite)) {
        throw new Error('辨识服务返回的结果不完整，请重试。');
      }
      const record = saveRecord({ vals, note: res.note, thumb: thumbUrl });
      viewfinder.classList.remove('scanning');
      renderHistory();
      showResult(record);
    } catch (err) {
      viewfinder.classList.remove('scanning');
      const msg = err?.message || '辨识服务暂时不可用，请稍后重试';
      showError(msg);
    } finally {
      clearTimeout(stageTimer);
      isScanning = false;
      btnCamera.disabled = false;
      btnAlbum.disabled = false;
      cameraInput.value = '';
      albumInput.value = '';
    }
  }

  btnCamera.addEventListener('click', () => cameraInput.click());
  btnAlbum.addEventListener('click', () => albumInput.click());
  viewfinder.addEventListener('click', () => {
    if (!isScanning) albumInput.click();
  });

  // Drag & drop support
  viewfinder.addEventListener('dragover', e => {
    e.preventDefault();
    viewfinder.classList.add('dragover');
  });
  viewfinder.addEventListener('dragleave', () => viewfinder.classList.remove('dragover'));
  viewfinder.addEventListener('drop', e => {
    e.preventDefault();
    viewfinder.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) handleFile(file);
  });

  cameraInput.addEventListener('change', e => handleFile(e.target.files?.[0]));
  albumInput.addEventListener('change', e => handleFile(e.target.files?.[0]));

  btnApplyViz.addEventListener('click', () => {
    if (!pendingRecord) return;
    activeRecordId = pendingRecord.id;
    onVisualize(pendingRecord);
    renderHistory();
    close();
    // Reset to fresh capture view after drawer closes so next open is clean
    setTimeout(resetToCapture, 360);
  });

  btnRescan.addEventListener('click', resetToCapture);

  function renderHistory() {
    const list = getHistory();
    tabHistCount.textContent = String(list.length);
    histCountLabel.textContent = `共 ${list.length} 条记录（点击即可回放）`;
    clearHistBtn.style.display = list.length ? 'inline-block' : 'none';
    if (onHistoryChange) onHistoryChange(list.length);
    renderTrend(document.getElementById('trendBox'), list, +document.getElementById('trendBox').dataset.days || trendDays, recs => {
      close();
      onReplay(recs);
    });

    if (!list.length) {
      histContainer.innerHTML = `
        <div class="hist-empty">
          <div>还没有舌诊记录</div>
          <div style="font-size:11px;line-height:1.6">每日晨起拍一张舌象，即可追踪你的心、肝、脾胃、肺、肾五脏气血变化</div>
          <button type="button" class="btn-secondary" id="goFirstScan">去拍第一张舌象</button>
        </div>`;
      const goBtn = document.getElementById('goFirstScan');
      if (goBtn) goBtn.addEventListener('click', () => switchTab('scan'));
      return;
    }

    histContainer.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'hist-cards';

    list.forEach(item => {
      const card = document.createElement('div');
      card.className = 'hist-card' + (item.id === activeRecordId ? ' current' : '');

      const avg = Math.round(item.vals.reduce((a, b) => a + b, 0) / item.vals.length);
      const avgInfo = statusInfo(avg);

      const mediaHtml = item.thumb
        ? `<img class="hist-thumb" src="${item.thumb}" alt="舌象缩略图">`
        : `<div class="hist-orb" style="background:${avgInfo.color}">${avg}</div>`;

      const pillsHtml = ZONES.map((z, idx) => {
        const info = statusInfo(item.vals[idx]);
        return `<span class="hist-pill ${info.cls}">${z.name} ${item.vals[idx]}</span>`;
      }).join('');

      card.innerHTML = `
        ${mediaHtml}
        <div class="hist-main">
          <div class="hist-top">
            <span class="hist-time">${item.time}</span>
            ${item.id === activeRecordId ? '<span class="hist-tag">当前展示</span>' : ''}
          </div>
          <div class="hist-note">${item.note || '舌象辨识记录'}</div>
          <div class="hist-pills">${pillsHtml}</div>
        </div>
        <button type="button" class="hist-del" title="删除此记录" aria-label="删除此记录">×</button>
      `;

      card.addEventListener('click', e => {
        if (e.target.closest('.hist-del')) return;
        activeRecordId = item.id;
        onVisualize(item);
        renderHistory();
        close();
      });

      card.querySelector('.hist-del').addEventListener('click', e => {
        e.stopPropagation();
        deleteRecord(item.id);
        if (activeRecordId === item.id) activeRecordId = null;
        renderHistory();
      });

      wrap.appendChild(card);
    });

    histContainer.appendChild(wrap);
  }

  clearHistBtn.addEventListener('click', () => {
    clearHistory();
    activeRecordId = null;
    renderHistory();
  });

  // Initial badge sync
  renderHistory();

  return {
    open,
    close,
    clearActiveRecord() {
      activeRecordId = null;
      renderHistory();
    },
  };
}
