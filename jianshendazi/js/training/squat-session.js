// 深蹲可控跟练状态机（App 侧真相）。
// 负责把语音指令、定时倒计时与 3D 动画控制器（createSquatScene）严密同步：
//   warmup → prep(10s) → active(逐次跟练，支持实时变速/暂停/中途加歇20s→5s准备续接/跳组) → set_rest → done(生成详细报告)
import { bus } from '../core/bus.js';
import { store } from '../core/store.js';
import { memory } from '../memory/storage.js';
import { getExerciseModule } from '../exercises/registry.js';

const TEMPO_ORDER = ['brisk', 'normal', 'slow', 'control'];
const TICK_MS = 100;

export class SquatSession {
  constructor() {
    this.mod = getExerciseModule('squat');
    this.spec = this.mod.spec;
    this.sceneCtrl = null;
    this.timer = null;
    this.adjustments = []; // { timeText, text }
    this.setsLog = [];     // [{ setNo, target, completed, tempo, midRests, speedChanges }]
  }

  /** 绑定已挂载的 3D 控制器 */
  attachScene(ctrl) {
    this.sceneCtrl = ctrl;
  }

  get w() { return store.get().workout; }
  setW(patch) { store.set({ workout: { ...this.w, ...patch } }); }

  elapsedText() {
    const w = this.w;
    if (!w?.startedAt) return '00:00';
    const s = Math.max(0, Math.floor((Date.now() - w.startedAt) / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  recordAdjustment(text) {
    const item = { timeText: this.elapsedText(), text };
    this.adjustments.push(item);
    this.setW({ adjustments: [...this.adjustments] });
  }

  /** 开始一次新的深蹲跟练 */
  start({ skipWarmup = false, cameraLoading = false } = {}) {
    const wp = memory.getWeeklyPlan();
    this.adjustments = [];
    this.setsLog = Array.from({ length: wp.sets }, (_, i) => ({
      setNo: i + 1,
      target: wp.reps,
      completed: 0,
      tempo: wp.tempo || 'normal',
      midRests: 0,
      speedChanges: 0,
    }));

    const initStatus = skipWarmup ? 'prep' : 'warmup';
    const initRemain = skipWarmup ? wp.prepSec : wp.warmupSec;

    store.set({
      scene: 'workout',
      weeklyPlan: wp,
      report: null,
      newNotes: [],
      workout: {
        exerciseId: 'squat',
        exerciseName: this.spec.name,
        cameraLoading,
        status: initStatus, // warmup | prep | active | paused | mid_rest | resume_prep | set_rest | done
        setIndex: 0,
        totalSets: wp.sets,
        rep: 0,
        targetReps: wp.reps,
        totalCompletedReps: 0,
        totalTargetReps: wp.sets * wp.reps,
        tempo: wp.tempo || 'normal',
        speedScale: 1.0,
        remainSec: initRemain,
        totalSec: initRemain,
        restSecDefault: wp.restSec,
        prepSec: wp.prepSec,
        resumePrepSec: wp.resumePrepSec,
        startedAt: Date.now(),
        adjustments: [],
        warned: false,
      },
    });

    this.sceneCtrl?.setTempo(wp.tempo || 'normal');
    this.sceneCtrl?.setSpeedScale(1.0);
    this.sceneCtrl?.setMode(skipWarmup ? 'ready' : 'idle');

    clearInterval(this.timer);
    let last = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      this.tick(now - last);
      last = now;
    }, TICK_MS);

    bus.emit('workout.started', { status: initStatus, remainSec: initRemain, sets: wp.sets, reps: wp.reps });
    return { ok: true, status: initStatus };
  }

  /** 来自 3D 动画 `onRepComplete` 回调：完成了一次完整深蹲 */
  onRepComplete(source='demo') {
    const w = this.w;
    if ((source==='camera') !== !!w?.vision) return;
    if (!w || w.status !== 'active') return;
    const nextRep = w.rep + 1;
    const totalDone = w.totalCompletedReps + 1;
    this.setsLog[w.setIndex].completed = nextRep;
    this.setW({ rep: nextRep, totalCompletedReps: totalDone });

    bus.emit('workout.rep', {
      rep: nextRep,
      targetReps: w.targetReps,
      setNo: w.setIndex + 1,
      totalSets: w.totalSets,
      tempo: w.tempo,
    });

    if (nextRep >= w.targetReps) {
      this.completeSet();
    }
  }

  completeSet() {
    const w = this.w;
    const setNo = w.setIndex + 1;
    this.sceneCtrl?.pause();
    this.sceneCtrl?.setMode('rest');
    bus.emit('workout.set_completed', { setNo, totalSets: w.totalSets, completed: w.rep, target: w.targetReps });

    if (setNo >= w.totalSets) {
      this.finish('completed');
      return;
    }

    const restSec = w.restSecDefault || 45;
    this.setW({
      status: 'set_rest',
      remainSec: restSec,
      totalSec: restSec,
      warned: false,
    });
    bus.emit('workout.rest_started', { kind: 'set', sec: restSec, nextSetNo: setNo + 1 });
  }

  enterPrep(sec, isResume = false) {
    this.sceneCtrl?.setMode('ready');
    this.setW({
      status: isResume ? 'resume_prep' : 'prep',
      remainSec: sec,
      totalSec: sec,
      warned: false,
    });
    bus.emit('workout.prep_started', { sec, isResume, setNo: this.w.setIndex + 1, nextRep: this.w.rep + 1 });
  }

  enterActive() {
    const w = this.w;
    this.setW({ status: 'active', remainSec: 0, totalSec: 0 });
    this.sceneCtrl?.setTempo(w.tempo);
    this.sceneCtrl?.setSpeedScale(w.speedScale);
    this.sceneCtrl?.play();
    bus.emit('workout.active', { setNo: w.setIndex + 1, rep: w.rep, targetReps: w.targetReps, tempo: w.tempo });
  }

  tick(dt) {
    const w = this.w;
    if (!w) return;
    if(w.cameraLoading && ['prep','resume_prep'].includes(w.status))return;
    if (['warmup', 'prep', 'resume_prep', 'mid_rest', 'set_rest'].includes(w.status)) {
      const remain = Math.max(0, w.remainSec - dt / 1000);
      this.setW({ remainSec: remain });

      // 休息剩 5 秒 / 准备最后 3 秒提示
      if ((w.status === 'set_rest' || w.status === 'mid_rest') && !w.warned && remain <= 5 && w.totalSec >= 12) {
        this.setW({ warned: true });
        bus.emit('workout.rest_almost_done', { remain: Math.ceil(remain), kind: w.status });
      }

      if (remain <= 0) {
        if (w.status === 'warmup') {
          this.enterPrep(w.prepSec, false);
        } else if (w.status === 'prep' || w.status === 'resume_prep') {
          this.enterActive();
        } else if (w.status === 'mid_rest') {
          this.enterPrep(w.resumePrepSec, true);
        } else if (w.status === 'set_rest') {
          const nextIdx = w.setIndex + 1;
          this.setW({ setIndex: nextIdx, rep: 0, targetReps: this.setsLog[nextIdx].target });
          this.enterPrep(w.resumePrepSec, false);
        }
      }
    }
  }

  // ---------- 语音/手动实时控制接口 ----------

  skipWarmup() {
    if (this.w?.status !== 'warmup') return { ok: false, error: '当前不在热身阶段' };
    this.enterPrep(this.w.prepSec, false);
    return { ok: true };
  }

  pause() {
    const w = this.w;
    if (!w || ['paused', 'done', 'idle'].includes(w.status)) return { ok: false, error: '当前没有进行中的动作' };
    this.sceneCtrl?.pause();
    this.setW({ status: 'paused', resumeStatus: w.status });
    this.recordAdjustment(`第 ${w.setIndex + 1} 组第 ${w.rep} 次暂停`);
    bus.emit('workout.paused', { setNo: w.setIndex + 1, rep: w.rep });
    return { ok: true };
  }

  resume() {
    const w = this.w;
    if (!w) return { ok: false, error: '还没开始训练' };
    if (w.status === 'paused') {
      const target = w.resumeStatus || 'active';
      if (target === 'active') {
        this.enterPrep(w.resumePrepSec, true);
      } else {
        this.setW({ status: target });
      }
      return { ok: true };
    }
    if (w.status === 'mid_rest' || w.status === 'set_rest') {
      return this.skipRest();
    }
    return { ok: false, error: '当前已经在进行了' };
  }

  /** 做到一半练不动了：定格当前 3D 动画，中途加歇 N 秒（默认 20 秒），歇完给 5 秒准备续接 */
  midRest(seconds = 20) {
    const w = this.w;
    if (!w || !['active', 'paused', 'prep', 'resume_prep'].includes(w.status)) {
      return { ok: false, error: '当前不在跟练阶段' };
    }
    const sec = Math.max(5, Math.min(180, Math.round(seconds)));
    this.sceneCtrl?.pause();
    this.setsLog[w.setIndex].midRests++;
    this.setW({ status: 'mid_rest', remainSec: sec, totalSec: sec, warned: false });
    this.recordAdjustment(`第 ${w.setIndex + 1} 组做到第 ${w.rep} 个时中途加歇 ${sec} 秒`);
    bus.emit('workout.mid_rest', { sec, setNo: w.setIndex + 1, rep: w.rep, nextRep: w.rep + 1 });
    return { ok: true, sec };
  }

  skipRest() {
    const w = this.w;
    if (!w) return { ok: false, error: '还没开始训练' };
    if (w.status === 'mid_rest') {
      this.enterPrep(w.resumePrepSec, true);
      return { ok: true };
    }
    if (w.status === 'set_rest') {
      const nextIdx = w.setIndex + 1;
      this.setW({ setIndex: nextIdx, rep: 0, targetReps: this.setsLog[nextIdx].target });
      this.enterPrep(w.resumePrepSec, false);
      return { ok: true };
    }
    if (w.status === 'prep' || w.status === 'resume_prep') {
      this.enterActive();
      return { ok: true };
    }
    return { ok: false, error: '当前不在休息或准备阶段' };
  }

  extendRest(seconds = 20) {
    const w = this.w;
    if (!w || !['mid_rest', 'set_rest'].includes(w.status)) return { ok: false, error: '当前不在休息阶段' };
    const sec = Math.max(5, Math.round(seconds));
    this.setW({ remainSec: w.remainSec + sec, totalSec: w.totalSec + sec, warned: false });
    this.recordAdjustment(`延长休息 +${sec} 秒`);
    return { ok: true, sec };
  }

  /** 变速：slower / faster / 指定节奏档位 */
  adjustTempo({ direction, tempo, speedScale } = {}) {
    const w = this.w;
    if (!w) return { ok: false, error: '还没开始训练' };
    let nextTempo = w.tempo;
    let nextScale = w.speedScale;

    if (tempo && this.spec.tempoPresets[tempo]) {
      nextTempo = tempo;
      nextScale = 1.0;
    } else if (direction === 'slower') {
      const idx = TEMPO_ORDER.indexOf(w.tempo);
      if (idx < TEMPO_ORDER.length - 1) nextTempo = TEMPO_ORDER[idx + 1];
      else nextScale = Math.max(0.55, +(w.speedScale * 0.82).toFixed(2));
    } else if (direction === 'faster') {
      const idx = TEMPO_ORDER.indexOf(w.tempo);
      if (idx > 0) nextTempo = TEMPO_ORDER[idx - 1];
      else nextScale = Math.min(1.5, +(w.speedScale * 1.18).toFixed(2));
    }
    if (typeof speedScale === 'number') nextScale = Math.max(0.5, Math.min(1.6, speedScale));

    this.sceneCtrl?.setTempo(nextTempo);
    this.sceneCtrl?.setSpeedScale(nextScale);
    this.setsLog[w.setIndex].tempo = nextTempo;
    this.setsLog[w.setIndex].speedChanges++;
    this.setW({ tempo: nextTempo, speedScale: nextScale });

    const label = this.spec.tempoPresets[nextTempo].label;
    this.recordAdjustment(`第 ${w.setIndex + 1} 组节奏调为 ${label}${nextScale !== 1 ? ` (${nextScale}×)` : ''}`);
    bus.emit('workout.tempo_changed', { tempo: nextTempo, label, speedScale: nextScale });
    return { ok: true, tempo: nextTempo, label, speedScale: nextScale };
  }

  jumpToSet(setNo) {
    const w = this.w;
    if (!w) return { ok: false, error: '还没开始训练' };
    const idx = Math.max(0, Math.min(w.totalSets - 1, Math.round(setNo) - 1));
    this.setW({ setIndex: idx, rep: this.setsLog[idx].completed, targetReps: this.setsLog[idx].target });
    this.recordAdjustment(`切换到第 ${idx + 1} 组`);
    this.enterPrep(w.resumePrepSec, false);
    return { ok: true, setNo: idx + 1 };
  }

  changeCurrentSetTarget(reps) {
    const w = this.w;
    if (!w) return { ok: false, error: '还没开始训练' };
    const n = Math.max(1, Math.min(50, Math.round(reps)));
    const diff = n - w.targetReps;
    this.setsLog[w.setIndex].target = n;
    this.setW({ targetReps: n, totalTargetReps: Math.max(1, w.totalTargetReps + diff) });
    this.recordAdjustment(`第 ${w.setIndex + 1} 组目标调整为 ${n} 个`);
    if (w.rep >= n && w.status === 'active') this.completeSet();
    return { ok: true, targetReps: n };
  }

  /** 结束训练并生成详细报告 */
  finish(reason = 'user') {
    clearInterval(this.timer);
    const w = this.w;
    if (!w || w.status === 'done') return { ok: false, error: '当前没有进行中的训练' };

    this.sceneCtrl?.pause();
    this.sceneCtrl?.setMode('idle');

    const endedAt = Date.now();
    const durationSec = Math.max(1, Math.round((endedAt - w.startedAt) / 1000));
    const durationText = `${String(Math.floor(durationSec / 60)).padStart(2, '0')}:${String(durationSec % 60).padStart(2, '0')}`;
    const completedSets = this.setsLog.filter((s) => s.completed >= s.target).length;
    const rate = w.totalTargetReps ? Math.round((w.totalCompletedReps / w.totalTargetReps) * 100) : 0;

    let grade = '完成度优秀，节奏很稳';
    let nextAdvice = '保持当前 4 组 × 10 个，下次可尝试慢速 3-1-2 强化离心控制。';
    if (rate < 60) {
      grade = '先动起来就是胜利，量力而行';
      nextAdvice = '下次可以把每组目标先调成 8 个，把每一组动作质量稳住。';
    } else if (this.adjustments.some((a) => a.text.includes('中途加歇'))) {
      grade = '顶住了后程疲劳，懂得中途调整很聪明';
      nextAdvice = '下次组间休息可以延长到 60 秒，或全程采用慢速节奏。';
    }

    const wsBefore = memory.weeklyStatus();
    const report = {
      id: 'rep_' + Date.now().toString(36),
      exerciseId: 'squat',
      exerciseName: this.spec.name,
      startedAt: w.startedAt,
      endedAt,
      durationSec,
      durationText,
      completedSets,
      totalSets: w.totalSets,
      completedReps: w.totalCompletedReps,
      targetReps: w.totalTargetReps,
      completionRate: rate,
      finalTempo: this.spec.tempoPresets[w.tempo]?.label || w.tempo,
      setsLog: structuredClone(this.setsLog),
      adjustments: structuredClone(this.adjustments),
      grade,
      nextAdvice,
      weeklyAfter: { completed: wsBefore.completed + 1, target: wsBefore.target },
      reason,
    };

    memory.addReport(report);
    this.setW({ status: 'done' });
    store.set({ scene: 'report', report });
    bus.emit('workout.finished', { report });
    return { ok: true, report };
  }

  progressSummary() {
    const w = this.w;
    if (!w) return '尚未开始训练';
    return `动作：${w.exerciseName}，状态：${w.status}，第 ${w.setIndex + 1}/${w.totalSets} 组，本组已完成 ${w.rep}/${w.targetReps} 个，当前节奏 ${this.spec.tempoPresets[w.tempo]?.label}`;
  }
}
