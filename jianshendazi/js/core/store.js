// 全局只读状态。UI 只读 store 渲染；写入只发生在 session / tools / agent / main 中。
import { bus } from './bus.js';

const state = {
  // 主界面：home | plan | workout | report
  scene: 'home',
  // 教练语音状态
  coach: { status: 'idle', subtitle: '' }, // idle | connecting | listening | speaking | silent | error
  // 用户实时语音输入（让用户说话时立刻看到自己的转写）
  userSpeech: { text: '', interim: false, visible: false },
  // 3D 视图状态
  music: true,
  view3d: { angle: -1, comLine: false, parallelLine: false, muscleGlow: false, phase: 'idle', depth: 0, angles: null, activation: null },
  // 当前周计划（来自 memory）
  weeklyPlan: null,
  // 进行中的训练状态（来自 SquatSession）
  workout: null,
  // 结束后的详细训练报告
  report: null,
  // 本次训练新写入的笔记
  newNotes: [],
};

export const store = {
  get: () => state,

  set(patch) {
    Object.assign(state, patch);
    bus.emit('state.changed', { keys: Object.keys(patch) });
  },

  merge(key, patch) {
    state[key] = { ...(state[key] || {}), ...patch };
    bus.emit('state.changed', { keys: [key] });
  },
};
