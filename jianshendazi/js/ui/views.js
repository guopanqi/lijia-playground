import {voiceAvailable} from '../coach/access.js';
// 主界面视图渲染：由 store 驱动 4 个核心场景（home / plan / workout / report）+ 实时用户语音输入气泡 + 底部教练条。
import { bus } from '../core/bus.js';
import { store } from '../core/store.js';
import { memory } from '../memory/storage.js';
import { SQUAT_SPEC } from '../exercises/squat/spec.js';

const $ = (id) => document.getElementById(id);

const PHASE_LABEL = {
  idle: '站立', ready: '准备', eccentric: '下蹲中', bottom: '稳住', concentric: '站起中', top: '站稳', rest: '休息',
};
const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export function initViews({ onSetAngle, onToggleMic, onPause, onMusic }) {
  // 日期
  const now = new Date();
  $('dateStr').textContent = `${now.getMonth() + 1}月${now.getDate()}日 周${WEEK_LABELS[(now.getDay() + 6) % 7]}`;

  // 搭子点击开关连续语音
  $('bigOrb').onclick = () => onToggleMic?.();
  $('miniOrb').onclick = () => onToggleMic?.();

  $('pauseLesson').onclick = onPause;
  $('music').onclick = onMusic;

  // 视角切换条
  const ANGLES = [['自动', -1], ['正面', 0], ['45°', 45], ['侧面', 82], ['背面', 180]];
  $('angleChips').innerHTML = ANGLES.map(([label, deg]) => `<button class="chip angle-btn" data-deg="${deg}">${label}</button>`).join('');
  $('angleChips').addEventListener('click', (e) => {
    const b = e.target.closest('.angle-btn');
    if (!b) return;
    onSetAngle?.(+b.dataset.deg);
  });

  function render() {
    const st = store.get();
    const wp = st.weeklyPlan || memory.getWeeklyPlan();
    const ws = memory.weeklyStatus();

    // 1. 切换场景
    document.querySelectorAll('.scene').forEach(el => {
      const selected = el.id === 's-' + st.scene;
      el.classList.toggle('on', selected);
      el.inert = !selected;
    });

    // 2. 首页标签
    const mem = memory.get();
    const chips = [
      `本周 ${ws.completed} / ${ws.target} 次`,
      `深蹲 ${wp.sets} 组 × ${wp.reps} 次`,
      ...mem.notes.slice(0, 1).map((n) => `⚠ ${n.key}`),
    ];
    $('homeChips').replaceChildren(...chips.map(text => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = text;
      return chip;
    }));

    // 3. 计划面板（周进度 + 今日安排）
    $('planTitle').textContent = `${SQUAT_SPEC.name} · ${wp.sets} 组 × ${wp.reps} 个`;
    $('weekProgressText').textContent = `${ws.completed} / ${ws.target} 次`;
    $('weekRemainText').textContent = ws.remaining > 0
      ? `本周还差 ${ws.remaining} 次完成周目标，今天练完就是第 ${ws.completed + 1} 次。`
      : '本周计划已全部完成，今天属于加练！';
    $('planWeekStrip').innerHTML = WEEK_LABELS.map((d, i) => {
      const done = ws.doneDays.includes(i);
      const today = i === ws.todayIdx;
      return `<div class="week-day"><span>${d}</span><span class="week-dot ${done ? 'done' : today ? 'today' : ''}">${done ? '✓' : today ? '今' : ''}</span></div>`;
    }).join('');

    const tempoLabel = SQUAT_SPEC.tempoPresets[wp.tempo]?.label || wp.tempo;
    $('planList').innerHTML = [
      { idx: '热身', warm: true, name: '关节热身（可选）', sub: '需要时说「先热身」', amt: `${wp.warmupSec} 秒` },
      { idx: '准备', warm: true, name: '站姿与呼吸准备', sub: SQUAT_SPEC.cues.setup, amt: `${wp.prepSec} 秒` },
      { idx: '主项', warm: false, name: SQUAT_SPEC.name, sub: `节奏 ${tempoLabel} · 组间歇 ${wp.restSec} 秒`, amt: `${wp.sets} × ${wp.reps}` },
    ].map((it) => `<div class="plan-item">
      <div class="plan-idx ${it.warm ? 'warm' : ''}">${it.idx}</div>
      <div class="plan-meta"><div class="plan-name">${it.name}</div><div class="plan-sub">${it.sub}</div></div>
      <div class="plan-amt tnum">${it.amt}</div>
    </div>`).join('');

    // 4. 3D 跟练 HUD
    const w = st.workout;
    if (w) {
      $('wSetLabel').textContent = `第 ${w.setIndex + 1} 组 / ${w.totalSets}`;
      $('wExName').textContent = w.exerciseName;
      const active = w.status === 'active';
      const paused = w.status === 'paused';
      const sec = Math.ceil(w.remainSec);
      const hints = ['吸气，臀部向后坐', '稳住脚跟，膝盖跟随脚尖', '胸口朝前，慢慢下蹲'];
      const [label, tip] = ({
        warmup: ['热身', '轻轻活动髋部和脚踝'],
        prep: ['准备开始', sec <= 3 ? '跟着提示音，准备下蹲' : '双脚站稳，脚尖微微朝外'],
        resume_prep: ['准备继续', `从第 ${w.rep + 1} 个接着练`],
        mid_rest: ['放松一下', '调整呼吸，休息后继续'],
        set_rest: ['组间休息', `下一组 · 第 ${w.setIndex + 2} 组`],
        paused: ['已暂停', '准备好后点继续'],
        active: [PHASE_LABEL[st.view3d.phase], ({ concentric: '呼气，平稳站起', bottom: '脚跟踩稳，保持平衡', top: '放松肩膀，准备下一次' })[st.view3d.phase] || hints[Math.floor(w.rep / 2) % hints.length]],
      })[w.status] || ['', ''];
      $('wPhaseBadge').textContent = label;
      $('wTip').textContent = tip;
      $('wRepCur').textContent = active || paused ? Math.min(w.rep + Number(active&&!w.vision), w.targetReps) : sec;
      $('wRepTarget').textContent = active || paused ? '/ ' + w.targetReps : '秒';
      $('wProgress').style.width = 100 * (w.totalSec ? 1 - w.remainSec / w.totalSec : w.rep / w.targetReps) + '%';
      $('pauseLesson').textContent = paused ? '▶' : 'Ⅱ';
      $('pauseLesson').setAttribute('aria-label', paused ? '继续' : '暂停');
      $('music').setAttribute('aria-pressed', String(st.music));
      $('music').textContent = st.music ? '♫ 音乐' : '音乐关';
    }

    // 视角按钮高亮
    document.querySelectorAll('.angle-btn').forEach((b) => b.classList.toggle('active', +b.dataset.deg === st.view3d.angle));

    // 5. 详细训练报告
    const r = st.report;
    if (r) {
      $('rDuration').textContent = r.durationText;
      $('rWeekBadge').textContent = `本周 ${r.weeklyAfter.completed} / ${r.weeklyAfter.target} ✓`;
      $('rReps').textContent = `${r.completedReps}/${r.targetReps}`;
      $('rSets').textContent = `${r.completedSets}/${r.totalSets}`;
      $('rRate').textContent = `${r.completionRate}%`;

      $('rSetsList').innerHTML = r.setsLog.map((s) => {
        const flags = [];
        if (s.midRests > 0) flags.push(`加歇×${s.midRests}`);
        if (s.speedChanges > 0) flags.push('调速');
        const tempoTxt = SQUAT_SPEC.tempoPresets[s.tempo]?.label || s.tempo;
        return `<div class="sum-row">
          <span>第 ${s.setNo} 组 <span class="muted">(${tempoTxt})</span></span>
          <span class="tnum">${s.completed}/${s.target}${flags.length ? ` · <span style="color:#008769">${flags.join(' ')}</span>` : ''}</span>
        </div>`;
      }).join('');

      const hasAdj = r.adjustments && r.adjustments.length > 0;
      $('rAdjBox').classList.toggle('hidden', !hasAdj);
      if (hasAdj) {
        $('rAdjList').innerHTML = r.adjustments.map((a) => `<div class="sum-row"><span class="muted tnum">${a.timeText}</span><span style="flex:1;text-align:right">${a.text}</span></div>`).join('');
      }
      $('rGrade').textContent = `教练评价 · ${r.grade}`;
      $('rAdvice').textContent = r.nextAdvice;
    }

    // 6. 用户实时语音输入气泡
    const us = st.userSpeech;
    const bubble = $('userSpeechBubble');
    bubble.classList.toggle('hidden', !us.visible || !us.text);
    bubble.classList.toggle('interim', !!us.interim);
    $('userSpeechTag').textContent = us.interim ? '正在说' : '你';
    $('userSpeechText').textContent = us.text || '';

    // 7. 底部教练状态条
    const stateLabel = { idle: '待命', connecting: '连接中...', listening: '在听', speaking: '在说', silent: '静默 · 不插嘴', error: '出错' };
    $('orbState').textContent = st.instruction ? '带练中' : stateLabel[st.coach.status] || '待命';
    $('miniOrb').className = 'mini-orb ' + st.coach.status;
    $('bigOrb').className = 'orb ' + st.coach.status;
    const online = ['listening', 'speaking'].includes(st.coach.status);
    const pending = st.coach.status === 'connecting';
    $('micHint').textContent = pending ? '正在连接 · 轻触取消' : online ? '通话中 · 轻触挂断' : '轻触搭子，开始通话';
    for (const orb of [$('bigOrb'), $('miniOrb')]) {
      orb.setAttribute('aria-label', pending ? '取消连接' : online ? '挂断' : '呼叫教练');
    }
    $('sub').textContent = st.instruction || st.coach.subtitle || '接通后可以说「看看今天的计划」。';
    if(!voiceAvailable()){
      $('bigOrb').setAttribute('aria-label','开启视觉跟练');
      $('micHint').textContent='轻触搭子，跟我做深蹲';
      $('miniOrb').disabled=true;
      $('orbState').textContent=st.scene==='workout'?'跟练中':'';
      $('sub').textContent=st.instruction||(st.scene==='workout'?(w?.vision?'按实际动作计次，站稳后再开始。':'跟着示范节奏，点开相机可按实际动作计次。'):'把手机立稳，侧身对着镜头，让肩膀和脚踝都入镜。');
    }
    for (const el of [$('sub'), $('userSpeechText')]) el.scrollTop = el.scrollHeight;
  }

  bus.on('state.changed', render);
  render();
}
