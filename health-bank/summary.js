import { TYPES, shift } from './rules.js?v=daily-totals';
import { movementFacts, mood, bowelState, hasBlood } from './records.js';

const NAMES = {睡:'睡眠',食:'饮食',动:'运动',情:'情绪',便:'二便'};
const ICONS = {睡:'☾',食:'☘',动:'♢',情:'☁',便:'◎'};
const ADVICE = {
  睡:{loss:'今晚 23:00 前入睡,明早按时起床',none:'记一笔昨夜的入睡和起床时间',ok:'保持规律,明早按时起床'},
  食:{loss:'晚饭清淡些、早点吃,别吃夜宵',none:'把三餐记一记,留意清淡与蔬果',ok:'继续清淡均衡,多添一份蔬果'},
  动:{loss:'活动 20 分钟,或晒晒太阳',none:'傍晚快走或站桩 20 分钟',ok:'保持节奏,饭后走一走'},
  情:{loss:'先离开让你烦的情境,安静几分钟',none:'留意今天的心情,记一笔',ok:'留点时间给自己放松'},
  便:{loss:'多喝温水,留意排便规律',none:'记一下今天的排便情况',ok:'保持现在的饮食和作息'},
};
const MEAL = {'早':'早餐','午':'午餐','晚':'晚餐','加餐':'加餐'};
const STATE_MARK = {充盈:'🌸',饱满:'🌷',平和:'🍃',虚浮:'☁️',亏耗:'🌙'};
export const stateMark = label => STATE_MARK[label] ?? '🍃';

function factOf(type, lines, top) {
  const rows = lines.filter(e => e.id);
  if (!rows.length) return '今天还没记';
  if (type === '睡') {
    const e = rows.at(-1);
    const hours = e.sleepMinutes != null ? '睡了 ' + (e.sleepMinutes / 60).toFixed(1) + ' 小时' : '';
    return [e.start ? e.start + ' 入睡' : '', hours].filter(Boolean).join(',') || '已记录睡眠';
  }
  if (type === '食') return rows.map(e => (MEAL[e.meal] ?? e.title) + ((e.tags ?? []).filter(Boolean).length ? ' ' + e.tags.filter(Boolean).join('、') : '')).join(';');
  if (type === '动') {
    const m = rows.map(movementFacts);
    const minutes = m.reduce((n, f) => n + (f.minutes || 0), 0), steps = m.find(f => f.steps)?.steps;
    return [minutes ? '活动 ' + minutes + ' 分钟' : '', steps ? steps + ' 步' : ''].filter(Boolean).join(',') || '已记录运动';
  }
  if (type === '情') {
    const e = rows.at(-1), neg = mood(e) === 'negative';
    const tags = (e.tags ?? []).filter(t => t && !['开心／放松'].includes(t)).join('、');
    return neg ? '负面感受' + (e.severity ? '(' + ['轻', '中', '重'][e.severity - 1] + '度)' : '') + (tags ? ' · ' + tags : '') : '心情不错,放松';
  }
  const e = rows.at(-1);
  return (bowelState(e) ?? '已记录') + (hasBlood(e) ? ',有便血' : '');
}

export function summarize(day, calc, ai = null) {
  const dims = TYPES.map(type => {
    const lines = calc.lines.filter(e => e.type === type);
    const parts = lines.flatMap(e => e.parts ?? []).filter(([, p]) => p);
    const total = calc.dimensions[type];
    const recorded = lines.some(e => e.id);
    const top = [...parts].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    const status = !recorded ? 'none' : total >= 1 ? 'gain' : total <= -1 ? 'loss' : 'even';
    const fact = ai?.dims?.[type]?.fact ?? factOf(type, lines, top);
    const advice = ai?.dims?.[type]?.advice ?? ADVICE[type][status === 'loss' ? 'loss' : status === 'none' ? 'none' : 'ok'];
    return {type, name: NAMES[type], icon: ICONS[type], total, status, top, recorded, fact, advice, lines};
  });
  const recordedDims = dims.filter(d => d.recorded);
  const best = [...recordedDims].sort((a, b) => b.total - a.total)[0];
  const worst = [...recordedDims].sort((a, b) => a.total - b.total)[0];
  const ruleVerdict = !recordedDims.length ? '今天还没有记录,先记一笔,小结才有话可说。' :
    ([best && best.total > 0 ? best.name + '是今日最大的进项' : '', worst && worst.total < 0 ? worst.name + '偏耗' : ''].filter(Boolean).join(',') || '今天记录的养与耗相抵') + '。';
  const verdict = ai?.headline ?? ruleVerdict;
  const ranked = [
    ...dims.filter(d => d.status === 'loss').sort((a, b) => a.total - b.total),
    ...dims.filter(d => d.status === 'none'),
    ...dims.filter(d => d.status === 'even' || d.status === 'gain'),
  ].slice(0, 3);
  const todos = recordedDims.length ? ranked.map(d => ({type: d.type, text: d.advice})) : [];
  const parts = calc.lines.flatMap(e => (e.parts ?? []).filter(([, p]) => p).map(([name, p]) => ({type: e.type, name, p})));
  const gains = parts.filter(e => e.p > 0).sort((a, b) => b.p - a.p).slice(0, 3);
  const losses = parts.filter(e => e.p < 0).sort((a, b) => a.p - b.p).slice(0, 3);
  const join = rows => rows.map(e => e.name).join('、');
  const saved = ai?.saved ?? (gains.length ? join(gains) : '暂无明显进项');
  const spent = ai?.spent ?? (losses.length ? join(losses) : '暂无明显消耗');
  return {dims, verdict, todos, gains, losses, saved, spent};
}

// 发给 AI 的今日事实(只含当天记录，标题和描述可能含用户输入的个人信息)
export function summaryPayload(day, calc, label, localTime) {
  const s = summarize(day, calc);
  return {day, score: Math.round(calc.score * 10) / 10, state: label, dims: s.dims.map(d => ({
    type: d.type, status: d.status, total: Math.round(d.total * 10) / 10,
    records: d.lines.filter(e => e.id).slice(-12).map(e => ({
      title: e.title?.slice(0,60), time: e.at ? localTime(e.at).slice(11) : '', tags: (e.tags ?? []).filter(Boolean),
      description: e.description?.slice(0,400) ?? '', parts: (e.parts ?? []).filter(([, p]) => p),
    })),
  }))};
}

export const demoSummary = {
  saved: '起床时间规律、排便顺畅、午餐清淡有蔬果',
  spent: '凌晨 1 点后才睡、早餐油甜、运动 0、心里挂事',
  headline: '昨夜睡得晚,心里还挂着事,今天慢一点,把自己暖回来。',
  dims: {
    睡: {fact: '凌晨 1 点多才睡,睡得偏短', advice: '今晚 23:00 前放下手机上床'},
    食: {fact: '早餐油重又偏甜,午餐清淡', advice: '明早加个鸡蛋或豆浆,少点甜饮'},
    动: {fact: '今天还没动起来', advice: '傍晚快走 20 分钟,出点汗'},
    情: {fact: '有点忧思,放不下手头的事', advice: '睡前写下来,告诉自己“明天再办”'},
    便: {fact: '排便顺畅', advice: '继续多喝温水,保持规律'},
  },
};

// 示例数据:当前没有记录时,用来预览小结页的效果。
export function demoEntries(today) {
  const at = (day, time) => day + 'T' + time + ':00+08:00';
  const rows = [];
  let n = 0;
  const add = (day, time, e) => rows.push({id: 'demo-' + (n++), at: at(day, time), description: '', tags: [], ...e});
  const bed = ['23:20', '23:50', '23:10', '00:30', '23:40', '23:15'];
  const wake = ['07:00', '07:10', '07:05', '07:20', '07:00', '07:10'];
  for (let i = 6; i >= 1; i--) {
    const day = shift(today, -i), k = 6 - i;
    const [bh, bm] = bed[k].split(':').map(Number);
    const [wh, wm] = wake[k].split(':').map(Number);
    const sleepMinutes = ((wh * 60 + wm) - (bh * 60 + bm) + 1440) % 1440;
    add(day, wake[k], {type: '睡', title: '睡眠', start: bed[k], end: wake[k], sleepMinutes});
    add(day, '08:00', {type: '食', title: '早餐', meal: '早', tags: ['清淡均衡']});
    add(day, '12:30', {type: '食', title: '午餐', meal: '午', tags: k % 2 ? ['油重'] : ['蔬果丰富']});
    add(day, '18:40', {type: '食', title: '晚餐', meal: '晚', tags: ['清淡均衡']});
    add(day, '18:00', {type: '动', title: '散步', movement: {kind: 'activity', minutes: 20 + k * 5, intensity: 'moderate'}, tags: ['中等强度']});
    add(day, '09:00', {type: '便', title: '排便', bowelStatus: k === 3 ? '不畅' : '顺畅', tags: [k === 3 ? '不畅' : '顺畅']});
    if (k % 3 === 0) add(day, '20:00', {type: '情', title: '心情', feeling: 'positive', tags: ['开心／放松']});
  }
  // 今天:睡得晚、早餐油重、没运动、有些烦
  add(today, '07:30', {type: '睡', title: '睡眠', start: '01:20', end: '07:30', sleepMinutes: 370});
  add(today, '08:20', {type: '食', title: '早餐', meal: '早', tags: ['油重／甜饮'], foodObserved: true});
  add(today, '12:40', {type: '食', title: '午餐', meal: '午', tags: ['清淡均衡', '蔬果丰富']});
  add(today, '10:30', {type: '便', title: '排便', bowelStatus: '顺畅', tags: ['顺畅']});
  add(today, '15:00', {type: '情', title: '心情', feeling: 'negative', severity: 2, tags: ['忧思']});
  return rows;
}
