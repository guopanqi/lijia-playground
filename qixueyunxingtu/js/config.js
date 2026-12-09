export const TONGUE_API_URL = 'https://playground-api.guopanqi.dynv6.net/api/tongue';

export const STORAGE_KEYS = {
  history: 'qixue_tongue_history',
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

// 五脏配乐：填入音频 URL 后，调养页会出现播放按钮
export const MUSIC = { heart: '', liver: '', spleen: '', kidney: '', lung: '' };

export const ADVICE = {
  heart:  { hot: { eat: '莲子心茶、百合、绿豆', do: '午间小憩，深呼吸静心', avoid: '熬夜、浓茶咖啡、辛辣', noHeavy: true },
            low: { eat: '红枣、桂圆、小米粥', do: '晒太阳，规律作息', avoid: '过度思虑、受凉' } },
  liver:  { hot: { eat: '菊花枸杞茶、芹菜、绿叶菜', do: '散步舒展，23点前入睡', avoid: '发怒、饮酒、油炸烧烤', noHeavy: true },
            low: { eat: '黑芝麻、枸杞、猪肝（适量）', do: '拉伸、早睡养血', avoid: '久视屏幕、熬夜' } },
  spleen: { hot: { eat: '薏米、冬瓜、白萝卜', do: '饭后慢走，七分饱', avoid: '暴饮暴食、肥甘厚味', noHeavy: true },
            low: { eat: '山药、小米、南瓜', do: '规律三餐，按摩足三里', avoid: '生冷、甜腻' } },
  kidney: { hot: { eat: '黑豆、银耳、梨', do: '放松腰背，早睡', avoid: '过度劳累、重口味', noHeavy: true },
            low: { eat: '黑豆、核桃、板栗、山药', do: '泡脚，护腰保暖', avoid: '久坐、受寒、熬夜' } },
  lung:   { hot: { eat: '雪梨、银耳、百合、蜂蜜水', do: '多喝温水，开窗通风', avoid: '烟尘、辛辣、干燥环境', noHeavy: true },
            low: { eat: '白梨、杏仁、山药', do: '深呼吸、慢走', avoid: '吹冷风、悲伤过度' } },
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
