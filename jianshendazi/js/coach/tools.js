// 教练可调用的工具集（Function Calling）。
// 所有屏幕切换、计划修改、3D 动画控制、节奏变速、暂停加歇、视角旋转都从这里落地。
import { store } from '../core/store.js';
import { memory } from '../memory/storage.js';

const ANGLES = { front: 0, '正面': 0, '45': 45, side: 82, '侧面': 82, back: 180, '背面': 180 };

export const TOOL_SCHEMAS = [
  { name:'read_motion', description:'查询摄像头对当前深蹲的观察及最近一次完成的动作摘要。', parameters:{type:'object',properties:{}} },
  {
    name: 'show_plan',
    description: '拉出本周计划与今日训练安排面板给用户看。用户问这周还有什么计划、看看今天计划时调用。',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'update_weekly_plan',
    description: '制定或修改周期计划（每周几次、每次几组、每组几个、组间休息几秒）。',
    parameters: {
      type: 'object',
      properties: {
        sessionsPerWeek: { type: 'integer', description: '每周练几次' },
        sets: { type: 'integer', description: '每次几组' },
        reps: { type: 'integer', description: '每组几个' },
        restSec: { type: 'integer', description: '组间休息秒数' },
      },
    },
  },
  {
    name: 'start_workout',
    description: '开始今天的深蹲跟练，调出 3D 示范框并开始热身或准备倒计时。',
    parameters: {
      type: 'object',
      properties: {
        skipWarmup: { type: 'boolean', description: '默认 true，直接进入十秒准备。用户明确要求热身时传 false' },
      },
    },
  },
  {
    name: 'control_workout',
    description: '实时控制正在进行的深蹲训练：skip_warmup 跳过热身；pause 暂停定格；resume 恢复；mid_rest 做不动了中途加歇（可传 seconds 如 20）；skip_rest 跳过休息；extend_rest 多歇一会；jump_set 跳到第几组；change_reps 改当前组目标个数；finish 结束训练出报告。',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['skip_warmup', 'pause', 'resume', 'mid_rest', 'skip_rest', 'extend_rest', 'jump_set', 'change_reps', 'finish'] },
        seconds: { type: 'integer' },
        setNo: { type: 'integer' },
        reps: { type: 'integer' },
      },
      required: ['action'],
    },
  },
  {
    name: 'adjust_tempo',
    description: '调整 3D 示范与跟练节奏快慢。用户说「慢一点」「快一点」时调用。',
    parameters: {
      type: 'object',
      properties: {
        direction: { type: 'string', enum: ['slower', 'faster'] },
        tempo: { type: 'string', enum: ['brisk', 'normal', 'slow', 'control'] },
      },
    },
  },
  {
    name: 'control_view',
    description: '旋转 3D 示范视角或开关科学参考线。用户说「转到侧面」「正面看」「打开重心线」时调用。',
    parameters: {
      type: 'object',
      properties: {
        angle: { type: 'string', enum: ['front', '45', 'side', 'back'] },
        comLine: { type: 'boolean' },
        parallelLine: { type: 'boolean' },
        muscleGlow: { type: 'boolean' },
      },
    },
  },
  {
    name: 'save_training_note',
    description: '把用户的长期身体状况或偏好写入记忆（如膝盖敏感、喜欢慢速节奏）。',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        value: { type: 'string' },
        kind: { type: 'string', enum: ['injury', 'preference', 'goal', 'other'] },
      },
      required: ['key', 'value'],
    },
  },
];

/** @param {{ session: import('../training/squat-session.js').SquatSession, getSceneCtrl: () => any }} deps */
export function createToolRunner({ session, getSceneCtrl, camera }) {
  const handlers = {
    read_motion(){return camera?.read()||{enabled:false};},
    show_plan() {
      const wp = memory.getWeeklyPlan();
      const ws = memory.weeklyStatus();
      store.set({ scene: 'plan', weeklyPlan: wp });
      return { ok: true, weekly: ws, plan: wp };
    },

    update_weekly_plan(args) {
      const patch = {};
      if (args.sessionsPerWeek) patch.sessionsPerWeek = Math.max(1, Math.min(7, Math.round(args.sessionsPerWeek)));
      if (args.sets) patch.sets = Math.max(1, Math.min(10, Math.round(args.sets)));
      if (args.reps) patch.reps = Math.max(3, Math.min(40, Math.round(args.reps)));
      if (args.restSec) patch.restSec = Math.max(10, Math.min(180, Math.round(args.restSec)));
      const wp = memory.updateWeeklyPlan(patch);
      store.set({ weeklyPlan: wp, scene: 'plan' });
      return { ok: true, plan: wp };
    },

    start_workout(args = {}) {
      const workout = store.get().workout;
      if (workout && workout.status !== 'done') {
        store.set({ scene: 'workout' });
        return { ok: false, error: workout.status === 'paused' ? '训练已暂停，说继续就能接着练。' : '已经在训练中了。' };
      }
      const r = session.start({ skipWarmup: args.skipWarmup !== false });
      return { ...r, plan: memory.getWeeklyPlan(), remainingSeconds: store.get().workout?.remainSec };
    },

    control_workout({ action, seconds, setNo, reps }) {
      const map = {
        skip_warmup: () => session.skipWarmup(),
        pause: () => session.pause(),
        resume: () => session.resume(),
        mid_rest: () => session.midRest(seconds || 20),
        skip_rest: () => session.skipRest(),
        extend_rest: () => session.extendRest(seconds || 20),
        jump_set: () => session.jumpToSet(setNo || 1),
        change_reps: () => session.changeCurrentSetTarget(reps || 8),
        finish: () => session.finish('user'),
      };
      const r = map[action]?.() || { ok: false, error: '未知控制指令' };
      return r;
    },

    adjust_tempo(args) {
      return session.adjustTempo(args);
    },

    control_view(args = {}) {
      const ctrl = getSceneCtrl();
      const patch = {};
      if (args.angle && ANGLES[args.angle] !== undefined) {
        const deg = ANGLES[args.angle];
        ctrl?.setAngle(deg);
        patch.angle = deg;
      }
      const ov = {};
      if (typeof args.comLine === 'boolean') { ov.comLine = args.comLine; patch.comLine = args.comLine; }
      if (typeof args.parallelLine === 'boolean') { ov.parallelLine = args.parallelLine; patch.parallelLine = args.parallelLine; }
      if (typeof args.muscleGlow === 'boolean') { ov.muscleGlow = args.muscleGlow; patch.muscleGlow = args.muscleGlow; }
      if (Object.keys(ov).length) ctrl?.setOverlay(ov);
      store.merge('view3d', patch);
      return { ok: true, ...patch };
    },

    save_training_note({ key, value, kind }) {
      const note = memory.addNote({ key, value, kind });
      store.set({ newNotes: [...store.get().newNotes, note] });
      return { ok: true };
    },
  };

  return {
    async run(name, args = {}) {
      const schema = TOOL_SCHEMAS.find(tool => tool.name === name)?.parameters;
      if (!schema) return { ok: false, error: '未知工具' };
      const valid = args && typeof args === 'object' && !Array.isArray(args)
        && (schema.required || []).every(key => Object.hasOwn(args, key))
        && Object.entries(args).every(([key, value]) => {
          const field = schema.properties[key];
          if (!field || (field.enum && !field.enum.includes(value))) return false;
          return field.type === 'integer' ? Number.isSafeInteger(value) && value > 0 : typeof value === field.type;
        });
      if (!valid) return { ok: false, error: '工具参数无效' };
      const result = handlers[name](args);
      return { ...result, progress: session.progressSummary() };
    },
  };
}
