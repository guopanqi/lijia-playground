import {lessonCamera} from './perception/lesson-camera.js';
import {voiceAvailable} from './coach/access.js';
// 应用入口：装配 3D 深蹲模块、训练状态机、工具集、语音教练、播报策略与界面。
import { store } from './core/store.js';
import { memory } from './memory/storage.js';
import { getExerciseModule } from './exercises/registry.js';
import { SquatSession } from './training/squat-session.js';
import { createToolRunner } from './coach/tools.js';
import { MossAgent } from './coach/moss-agent.js';
import { buildInstructions, SCENARIO } from './coach/prompt.js';
import { startCuePolicy } from './coach/cue-policy.js';
import { mountCompanion } from './ui/companion.js';
import { initViews } from './ui/views.js';

// 1. 初始化周计划状态
store.set({ weeklyPlan: memory.getWeeklyPlan() });

// 2. 初始化深蹲状态机 + 挂载 3D 场景
const session = new SquatSession();
const squatMod = getExerciseModule('squat');
let sceneCtrl = null;

function mount3D() {
  const container = document.getElementById('workout3d');
  if (!container || sceneCtrl) return;
  sceneCtrl = squatMod.createScene(container, {
    course: true,
    onDrag: () => store.merge('view3d', { angle: null }),
    isPaused: () => session.w?.status === 'paused',
    onRepComplete: () => session.onRepComplete(),
    onPhaseChange: (phase, info) => {
      store.merge('view3d', { phase, depth: info.depth, angles: info.angles });
    },
  });
  session.attachScene(sceneCtrl);
}
mount3D();

// 3. 工具集 + 语音代理 + 播报策略
const camera=lessonCamera(session);
const tools = createToolRunner({ session, camera, getSceneCtrl: () => sceneCtrl });
const agent = new MossAgent(tools);
const unlockLesson=startCuePolicy(agent,sceneCtrl);
const $=id=>document.getElementById(id);
$('devLinks').hidden=!['localhost','127.0.0.1'].includes(location.hostname);
function startLesson(vision){
  unlockLesson();
  if(!session.w||session.w.status==='done')session.start({skipWarmup:true,cameraLoading:vision});
  else store.set({scene:'workout'});
  if(vision&&!session.w.vision)camera.start();
}
$('visionStart').onclick=()=>startLesson(true);
$('plainStart').onclick=()=>startLesson(false);
$('finishLesson').onclick=()=>{
  if(!confirm('结束本次训练并关闭相机？'))return;
  if(!session.w.totalCompletedReps){
    clearInterval(session.timer);sceneCtrl.setMode('idle');camera.stop();
    store.set({workout:null,scene:'home',instruction:''});
  }else session.finish('user');
};
$('backHome').onclick=()=>store.set({scene:'home',report:null,workout:null});
document.body.classList.toggle('no-voice',!voiceAvailable());

initViews({
  onSetAngle: (deg) => {
    if (deg === -1) sceneCtrl.setGuided(true);
    else sceneCtrl.setAngle(deg);
    store.merge('view3d', { angle: deg });
  },
  onPause() {
    if (session.w?.status === 'paused') session.resume();
    else session.pause();
  },
  onMusic() { store.set({ music: !store.get().music }); },
  onToggleMic() {
    if(!voiceAvailable()){
      if(store.get().scene==='home')startLesson(true);
      return;
    }
    if (agent.session) return agent.disconnect();
    agent.connect({
      instructions: buildInstructions({ memorySummary: memory.summaryForPrompt() }) + '\n' + session.progressSummary(),
      scenario: SCENARIO,
    });
  },
});
window.addEventListener('pagehide', () => agent.disconnect());
mountCompanion(document.getElementById('bigOrb'), document.getElementById('miniOrb'));
