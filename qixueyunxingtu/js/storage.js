import { DEFAULT_WORKER_URL, STORAGE_KEYS, formatNow } from './config.js';

const MAX_RECORDS = 30;

export function getWorkerUrl() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.workerUrl);
    return (saved && saved.trim()) ? saved.trim() : DEFAULT_WORKER_URL;
  } catch {
    return DEFAULT_WORKER_URL;
  }
}

export function setWorkerUrl(url) {
  const trimmed = (url || '').trim();
  try {
    if (!trimmed || trimmed === DEFAULT_WORKER_URL) {
      localStorage.removeItem(STORAGE_KEYS.workerUrl);
    } else {
      localStorage.setItem(STORAGE_KEYS.workerUrl, trimmed);
    }
  } catch {
    // ignore quota errors
  }
}

export function getHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.map((item, idx) => ({
      id: item.id || `rec_${idx}_${item.time || ''}`,
      time: item.time || '',
      vals: Array.isArray(item.vals) && item.vals.length === 4 ? item.vals : [50, 50, 50, 50],
      note: item.note || '',
      thumb: item.thumb || '',
    }));
  } catch {
    return [];
  }
}

function persistHistory(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(list.slice(0, MAX_RECORDS)));
  } catch {
    // If localStorage is full because of thumbnails, retry without older thumbnails
    const slim = list.slice(0, MAX_RECORDS).map((item, i) => (i < 5 ? item : { ...item, thumb: '' }));
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }
}

export function saveRecord({ vals, note, thumb = '' }) {
  const list = getHistory();
  const record = {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    time: formatNow(),
    vals: [...vals],
    note: note || '',
    thumb,
  };
  list.unshift(record);
  persistHistory(list);
  return record;
}

export function deleteRecord(id) {
  const list = getHistory().filter(item => item.id !== id);
  persistHistory(list);
  return list;
}

export function clearHistory() {
  try {
    localStorage.removeItem(STORAGE_KEYS.history);
  } catch {
    // ignore
  }
}
