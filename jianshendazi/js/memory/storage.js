// 本地记忆与周计划存储（V1 使用 localStorage）。
// 包含：周计划配置、身体/偏好笔记、每次训练详细报告记录。
import { SQUAT_SPEC } from '../exercises/squat/spec.js';

const KEY = 'jsdz.memory.v2';

const DEFAULT_WEEKLY_PLAN = {
  exerciseId: 'squat',
  ...SQUAT_SPEC.defaultWeeklyPlan,
};

const EMPTY = {
  weeklyPlan: { ...DEFAULT_WEEKLY_PLAN },
  notes: [],    // { key, value, kind, createdAt }
  history: [],  // DetailedWorkoutReport[]
};

let mem = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      weeklyPlan: { ...DEFAULT_WEEKLY_PLAN, ...(raw.weeklyPlan || {}) },
      notes: Array.isArray(raw.notes) ? raw.notes : [],
      history: Array.isArray(raw.history) ? raw.history : [],
    };
  } catch {
    return structuredClone(EMPTY);
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(mem));
}

function startOfWeekMs() {
  const now = new Date();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return monday.getTime();
}

export const memory = {
  get: () => mem,
  reset() {
    mem = structuredClone(EMPTY);
    save();
  },

  getWeeklyPlan() {
    return { ...mem.weeklyPlan };
  },

  updateWeeklyPlan(patch) {
    mem.weeklyPlan = { ...mem.weeklyPlan, ...patch };
    save();
    return this.getWeeklyPlan();
  },

  addNote({ key, value, kind = 'other' }) {
    mem.notes = mem.notes.filter((n) => n.key !== key);
    const note = { key, value, kind, createdAt: Date.now() };
    mem.notes.push(note);
    save();
    return note;
  },

  addReport(report) {
    mem.history.push(report);
    mem.history = mem.history.slice(-60);
    save();
  },

  lastReport() {
    return mem.history[mem.history.length - 1] || null;
  },

  /** 返回本周打卡情况（周一=0 .. 周日=6） */
  weeklyStatus() {
    const mon = startOfWeekMs();
    const thisWeek = mem.history.filter((h) => h.startedAt >= mon);
    const doneDays = new Set(thisWeek.map((h) => (new Date(h.startedAt).getDay() + 6) % 7));
    const todayIdx = (new Date().getDay() + 6) % 7;
    const target = mem.weeklyPlan.sessionsPerWeek || 3;
    const completed = thisWeek.length;
    return {
      target,
      completed,
      remaining: Math.max(0, target - completed),
      doneDays: [...doneDays],
      todayIdx,
      sessions: thisWeek,
    };
  },

  /** 给教练模型的简洁记忆摘要 */
  summaryForPrompt() {
    const wp = mem.weeklyPlan;
    const ws = this.weeklyStatus();
    const last = this.lastReport();
    const lines = [
      `当前周计划：每周 ${wp.sessionsPerWeek} 次深蹲，每次 ${wp.sets} 组 × ${wp.reps} 个，组间休息 ${wp.restSec} 秒，默认节奏 ${wp.tempo}。`,
      `本周进度：已完成 ${ws.completed}/${ws.target} 次，还剩 ${ws.remaining} 次未完成。`,
    ];
    if (last) {
      lines.push(`上次训练：完成 ${last.completedReps}/${last.targetReps} 个深蹲，耗时 ${last.durationText}，评价：${last.grade}`);
    } else {
      lines.push('这是用户本周/首次使用。');
    }
    if (mem.notes.length) {
      lines.push('身体与偏好记忆：' + mem.notes.map((n) => `${n.key}（${n.value}）`).join('；'));
    }
    return lines.join('\n');
  },
};
