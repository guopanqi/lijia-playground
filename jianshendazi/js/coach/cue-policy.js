import { bus } from '../core/bus.js';
import { store } from '../core/store.js';

// 固定口令由 MOSS 暖暖预先录制。对话优先，过时的口令不补播。
const lines = {
  prepare: '十秒准备。双脚站稳，脚尖微微朝外。',
  warm: '先热身，轻轻活动一下髋部和脚踝。',
  ready: '五秒准备。', first: '第一组，开始！', next: '下一组，开始！',
  resume: '好，继续。', breath: '下蹲吸气，起身呼气。',
  hips: '臀部慢慢向后坐。', feet: '脚跟踩稳，膝盖对准脚尖。',
  last: '最后两个，稳住。', rest: '这组完成了。放松一下，调整呼吸。',
  finish: '练完啦，辛苦了。',
};

export function startCuePolicy(agent, scene) {
  let ctx, gain, music, voice, count, previous, opening;
  const buffers = new Map();
  let lessonAudio;

  // 在通话手势解锁的 AudioContext 上准备课程音轨。
  function prepare(audio) {
    if (ctx === audio) return;
    previous = opening = music = voice = null;
    ctx = audio;
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    for (const id of ['pulse', ...Object.keys(lines)]) {
      if (buffers.has(id)) continue;
      fetch(new URL('../../assets/course/' + id + '.mp3', import.meta.url))
        .then(res => res.arrayBuffer()).then(bytes => audio.decodeAudioData(bytes))
        .then(buffer => buffers.set(id, buffer))
        .catch(() => console.warn('课程音轨加载失败', id));
    }
  }

  function play(id, destination, loop = false) {
    const source = ctx.createBufferSource();
    source.buffer = buffers.get(id);
    source.loop = loop;
    source.connect(destination);
    source.start();
    return source;
  }

  function stopVoice() {
    if (!voice) return;
    voice.onended = null;
    voice.stop();
    voice = null;
    store.set({ instruction: '' });
  }

  function say(id) {
    if (!ctx || ctx.state !== 'running' || !buffers.has(id)) return;
    const { coach, userSpeech } = store.get();
    if (userSpeech.interim || coach.status === 'speaking') return;
    stopVoice();
    voice = play(id, ctx.destination);
    voice.onended = () => {
      voice = null;
      store.set({ instruction: '' });
    };
    store.set({ instruction: lines[id], coach: { ...coach, subtitle: lines[id] } });
  }

  function bell(hz) {
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.frequency.value = hz;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(.055, t + .012);
    env.gain.exponentialRampToValueAtTime(.0001, t + .34);
    osc.connect(env).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + .35);
  }

  function mix() {
    const { coach, workout, userSpeech, music: enabled } = store.get();
    const audio=agent.session?.audio||lessonAudio;
    if(audio&&audio!==ctx){music?.stop();stopVoice();prepare(audio);}
    if (!ctx || ctx.state === 'closed') return;
    const talking = userSpeech.interim || coach.status === 'speaking';
    const phase = workout?.status;
    // 工具调用有时比「好，这就开始」的尾音早几百毫秒。
    if (opening) {
      if (userSpeech.interim || phase !== opening.phase || workout.totalSec - workout.remainSec > 1.6) {
        opening = null;
      } else if (!talking && !workout.cameraLoading && buffers.has(opening.id)) {
        const { id } = opening;
        opening = null;
        say(id);
      }
    }
    if (talking || phase === 'paused') stopVoice();
    if (!phase || phase === 'done' || !audio) {
      music?.stop();
      music = null;
      previous = null;
      return;
    }
    if (phase === 'active' && previous !== phase) {
      // 标准节奏 4.5 秒一轮，八拍。每组第一拍对齐起蹲。
      music?.stop();
      music = null;
    }
    previous = phase;
    if (!music && buffers.has('pulse')) music = play('pulse', gain, true);
    const volume = !enabled || phase === 'paused' ? 0 : talking || voice ? .075 : phase === 'active' ? .29 : .19;
    gain.gain.setTargetAtTime(volume, ctx.currentTime, volume < .1 ? .04 : .28);
    const sec = Math.ceil(workout.remainSec);
    if (['prep', 'resume_prep'].includes(phase) && sec > 0 && sec <= 3 && count !== sec) bell(660);
    count = sec;
  }

  bus.on('state.changed', mix);
  bus.on('workout.started', ({ status }) => {
    const auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scene.setGuided(auto);
    if (!auto) scene.setAngle(45);
    store.merge('view3d', { angle: auto ? -1 : 45 });
    opening = { phase: status, id: status === 'warmup' ? 'warm' : 'prepare' };
    mix();
  });
  bus.on('workout.prep_started', ({ sec }) => say(sec === 10 ? 'prepare' : 'ready'));
  bus.on('workout.active', ({ setNo, rep }) => {
    bell(990);
    say(rep ? 'resume' : setNo === 1 ? 'first' : 'next');
  });
  bus.on('workout.rep', ({ rep, targetReps }) => {
    if (rep >= targetReps) return;
    if (targetReps - rep === 2) say('last');
    else if (rep === 1) say('breath');
    else if (rep === 4) say('hips');
    else if (rep === 7) say('feet');
  });
  bus.on('workout.rest_started', () => say('rest'));
  bus.on('workout.mid_rest', stopVoice);
  bus.on('workout.finished', ({ report }) => {
    stopVoice();
    if (report.reason === 'completed') say('finish');
  });
  return function unlockLesson(){
    if(!lessonAudio||lessonAudio.state==='closed')lessonAudio=new AudioContext();
    lessonAudio.resume().catch(()=>{});
    if(!agent.session)prepare(lessonAudio);
  };
}
