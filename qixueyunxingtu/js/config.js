export const DEFAULT_WORKER_URL = 'https://qixue-tongue-worker.guopanqi.workers.dev';

export const STORAGE_KEYS = {
  history: 'qixue_tongue_history',
  workerUrl: 'qixue_worker_url',
};

export const ZONES = [
  { id: 'heart',  name: '心',   region: '舌尖', pos: [0.0,   0.78,  0.08], side: 'l' },
  { id: 'liver',  name: '肝',   region: '舌边', pos: [-0.24, 0.38,  0.06], side: 'l' },
  { id: 'spleen', name: '脾胃', region: '舌中', pos: [0.10,  0.18,  0.08], side: 'r' },
  { id: 'kidney', name: '肾',   region: '舌根', pos: [0.0,  -0.08, -0.04], side: 'l' },
  { id: 'lung',   name: '肺',   region: '舌前', pos: [0.24,  0.58,  0.06], side: 'r' },
];

export const PRESETS = {
  normal: { label: '平和',     vals: [50, 50, 50, 50, 50] },
  liver:  { label: '肝火旺',   vals: [58, 86, 42, 46, 52] },
  lung:   { label: '肺热气逆', vals: [58, 52, 48, 44, 86] },
  heart:  { label: '心肾不交', vals: [86, 54, 46, 24, 52] },
  spleen: { label: '中焦淤滞', vals: [52, 56, 84, 48, 46] },
  weak:   { label: '气血虚',   vals: [28, 30, 25, 22, 26] },
};

export function statusInfo(v) {
  if (v > 60) return { text: `${v} 上火`, short: '上火', cls: 'b-hot', color: '#ff7256' };
  if (v < 40) return { text: `${v} 偏虚`, short: '偏虚', cls: 'b-low', color: '#7fc8ff' };
  return { text: `${v} 平和`, short: '平和', cls: 'b-ok', color: '#a8e0c0' };
}

export function formatNow() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}
