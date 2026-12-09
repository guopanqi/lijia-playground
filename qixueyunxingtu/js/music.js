// 临时疗愈音乐：Web Audio 实时合成。五音对应五脏：肝角 心徵 脾宫 肺商 肾羽。
// 偏旺(hot)：更低、更慢、更疏，帮助降火安神；偏虚(low)：更暖、更亮一点，温养提振。
const ROOT = { liver: 329.63, heart: 392.0, spleen: 261.63, lung: 293.66, kidney: 440.0 };
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3]; // 五声音阶（纯律）

export function createSynth(zoneId, hot) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const root = ROOT[zoneId] || 261.63;
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // 简易混响：噪声衰减脉冲
  const conv = ctx.createConvolver();
  const len = ctx.sampleRate * 3.5;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  conv.connect(wet).connect(master);
  const dry = ctx.createGain();
  dry.gain.value = 0.6;
  dry.connect(master);

  // 持续低音 pad：根音 + 五度，缓慢呼吸
  const drones = [];
  [[root / 2, 0.16], [root * 0.75, 0.08], [root, hot ? 0.03 : 0.07]].forEach(([f, g], i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const og = ctx.createGain();
    og.gain.value = g;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06 + i * 0.03;
    const lg = ctx.createGain();
    lg.gain.value = g * 0.5;
    lfo.connect(lg).connect(og.gain);
    o.connect(og);
    og.connect(dry); og.connect(conv);
    o.start(); lfo.start();
    drones.push(o, lfo);
  });

  // 稀疏的五声旋律音
  const octaves = hot ? [1, 1, 2] : [1, 2, 2, 4];
  const avgGap = hot ? 3.6 : 2.4;
  let last = 2, timer = 0, stopped = false;
  function note() {
    if (stopped) return;
    // 随机游走，音程偏小，听起来更像旋律
    last = Math.max(0, Math.min(SCALE.length - 1, last + Math.floor(Math.random() * 3) - 1));
    const f = root * SCALE[last] * octaves[Math.floor(Math.random() * octaves.length)];
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = hot ? 'sine' : 'triangle';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(hot ? 0.09 : 0.12, t + (hot ? 0.35 : 0.08));
    g.gain.exponentialRampToValueAtTime(0.0008, t + (hot ? 5 : 3.4));
    o.connect(g);
    g.connect(dry); g.connect(conv);
    o.start(t); o.stop(t + 5.5);
    timer = setTimeout(note, (avgGap * (0.6 + Math.random() * 0.9)) * 1000);
  }

  ctx.resume();
  master.gain.linearRampToValueAtTime(0.85, ctx.currentTime + 2.5);
  timer = setTimeout(note, 600);

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 1.2);
      setTimeout(() => { drones.forEach(o => { try { o.stop(); } catch {} }); ctx.close(); }, 1400);
    },
  };
}
