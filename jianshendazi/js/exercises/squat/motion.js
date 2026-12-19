import {validateSequence,sampleSequence} from '../sequence.js';
// 单位为米、秒、度。+Y 向上，+Z 向前。只有三个关节方向和抬臂量参与插值。
// 踝与脚尖是固定约束；髋位置由两段骨长反求。教学权重与几何求解相互独立。
import { Vector3 } from '../../vendor/three.module.min.js';
import { SQUAT_SPEC } from './spec.js';

const rad = Math.PI / 180;
const rig = SQUAT_SPEC.biomechanics;
export const key = 'jsdz.squat.score.v1';
export const fields = {
  shin: ['小腿前倾', 0, 38],
  thigh: ['大腿前摆', 0, 98],
  lean: ['躯干前倾', 0, 46],
  reach: ['向前抬臂', 0, 100],
};
export const names = {eccentric:'下蹲', bottom:'停留', concentric:'起身', top:'站稳'};
export const muscles = SQUAT_SPEC.muscles.labels;
export function defaultScore(tempo = 'normal') {
  const times = SQUAT_SPEC.tempoPresets[tempo];
  return {
    version: 1,
    poses: {
      stand: {shin: 1, thigh: 2, lean: 2, reach: 0},
      squat: {shin: 30, thigh: 90, lean: 34, reach: 90},
    },
    steps: Object.keys(names).map((phase,i) => ({
      phase, to: i < 2 ? 'squat' : 'stand', seconds: times[phase], ease: 'smooth',
      emphasis: {...SQUAT_SPEC.muscles.activationByPhase[phase]},
    })),
  };
}
const definition={fields,names,muscles,solve};
export const validate=score=>validateSequence(score,definition);
export const sample=(score,progress)=>sampleSequence(score,progress,definition);
export {duration} from '../sequence.js';
// 工作台允许自由编排。正式计次要求完整的一次下降、停留、上升和站稳。
export function validateCourse(score) {
  validate(score);
  const phases=score.steps.map(s=>s.phase).filter((x,i,a)=>x!==a[i-1]);
  if(phases.join()!=='eccentric,bottom,concentric,top') throw Error('应用到跟练前，需按下蹲、停留、起身、站稳的顺序完成一轮。');
  let prev=score.poses[score.steps.at(-1).to];
  for (const {phase,to} of score.steps) {
    const pose=score.poses[to];
    if ((phase==='top' && (pose.thigh>10 || pose.shin>10 || pose.lean>12)) ||
        (phase==='bottom' && pose.thigh<35)) throw Error('请检查最低点和站稳姿势，当前动作仅供预览。');
    const delta=pose.thigh-prev.thigh;
    if ((phase==='eccentric' && delta<0) || (phase==='concentric' && delta>0) ||
        (['bottom','top'].includes(phase) && (delta!==0 || pose.shin!==prev.shin)))
      throw Error('请检查下蹲与起身方向，停留和站稳时保持大小腿角度不变。');
    prev=pose;
  }
  return score;
}

export function loadScore(tempo) {
  if (tempo === 'normal') {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return validateCourse(JSON.parse(saved));
    } catch { /* 不兼容的草稿不阻塞训练 */ }
  }
  return defaultScore(tempo);
}
export function solve({shin,thigh,lean,reach}) {
  const a = shin*rad, f = thigh*rad, l = lean*rad, toe = rig.toeOutDeg*rad;
  const forward = new Vector3(Math.sin(toe),0,Math.cos(toe));
  const ankle = new Vector3(rig.stance/2,rig.ankleHeight,0);
  // 直立时髋膝踝接近共线，屈曲时膝沿脚尖方向向外。横向偏移也计入骨长。
  const hx = rig.pelvis/2;
  const spread=(ankle.x-hx)*rig.shin/(rig.shin+rig.thigh);
  const open=Math.max(0,Math.min(1,(thigh-2)/65));
  const dx=rig.shin*Math.sin(a)*Math.sin(toe)-spread*(1-open);
  const sagittal=Math.sqrt(rig.shin**2-dx**2);
  const knee = ankle.clone().add(new Vector3(dx,sagittal*Math.cos(a),sagittal*Math.sin(a)));
  const radius = Math.sqrt(rig.thigh**2-(knee.x-hx)**2);
  const hip = new Vector3(hx,knee.y+radius*Math.cos(f),knee.z-radius*Math.sin(f));
  const root = hip.clone().setX(0);
  const up = new Vector3(0,Math.cos(l),Math.sin(l));
  const shoulder = root.clone().addScaledVector(up,rig.torso).setX(rig.shoulder/2);
  const arm = (angle,spread) => new Vector3(spread,-Math.cos(angle*rad),Math.sin(angle*rad)).normalize();
  const elbow = shoulder.clone().addScaledVector(arm(reach-4,.12-.14*reach/90),rig.upperArm);
  const wrist = elbow.clone().addScaledVector(arm(reach+7,-.05-.18*reach/90),rig.forearm);
  const heel = ankle.clone().setY(0).addScaledVector(forward,-rig.heel);
  const tip = ankle.clone().setY(0).addScaledVector(forward,rig.toe);
  const left = {heel,tip,ankle,knee,hip,shoulder,elbow,wrist};
  const right = Object.fromEntries(Object.entries(left).map(([k,v])=>[k,v.clone().setX(-v.x)]));
  const upper = knee.clone().sub(hip), lower = ankle.clone().sub(knee);
  return {
    joints: {root,left,right},
    depth: Math.max(0,Math.min(1,(thigh-2)/88)),
    angles: {
      kneeDeg: upper.angleTo(lower)/rad,
      hipDeg: Math.atan2(upper.z,-upper.y)/rad + lean,
      ankleDeg: shin, torsoLeanDeg: lean,
    },
  };
}
