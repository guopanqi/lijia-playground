// Floor exercises use the same articulated figure and timeline as squats.
import {Vector3 as V,Quaternion} from '../vendor/three.module.min.js';
import {alignedSpan,hipAlignment} from './alignment.js';
import {SQUAT_SPEC} from './squat/spec.js';
import {validateSequence,sampleSequence,duration} from './sequence.js';
const rig=SQUAT_SPEC.biomechanics;
const rad=Math.PI/180;
const pitch=a=>new Quaternion().setFromAxisAngle(new V(1,0,0),a);
const muscles={chest:'胸部',arms:'上臂',core:'核心',glutes:'臀部'};
const legLength=rig.shin+rig.thigh;
const bodyLength=legLength+rig.torso;

// Two-link arm IK. The wrist stays planted as the shoulder arcs around the toes.
function elbowAt(shoulder,wrist,flare){
  const axis=wrist.clone().sub(shoulder),d=axis.length();
  axis.normalize();
  const along=(rig.upperArm**2-rig.forearm**2+d*d)/(2*d);
  const bend=new V(Math.sin(flare),0,-Math.cos(flare));
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  return shoulder.clone().addScaledVector(axis,along)
    .addScaledVector(bend,Math.sqrt(Math.max(0,rig.upperArm**2-along**2)));
}
function solve(pose,plank){
  const ankle=new V(rig.pelvis/2,.198,-.79);
  const elbowY=.052;
  const offset=pose.hipOffset/100;
  const span=alignedSpan(legLength,rig.torso,offset);
  let wrist,elbow,axis;
  if(plank){
    // Fixed elbow. Shoulder is the intersection of the upper-arm and body arcs.
    const dy=elbowY-ankle.y;
    const dz=Math.sqrt(bodyLength**2-(dy+rig.upperArm)**2);
    elbow=new V(rig.shoulder/2,elbowY,ankle.z+dz);
    const d=Math.hypot(dy,dz);
    axis=Math.atan2(dy,dz)+Math.acos((span**2+d**2-rig.upperArm**2)/(2*span*d));
  }else axis=Math.asin((pose.height/100-ankle.y)/span);
  const legTilt=axis+Math.asin(offset/legLength);
  const tilt=axis-Math.asin(offset/rig.torso);
  const along=new V(0,Math.sin(legTilt),Math.cos(legTilt));
  const knee=ankle.clone().addScaledVector(along,rig.shin);
  const hip=ankle.clone().addScaledVector(along,legLength);
  const shoulder=ankle.clone().addScaledVector(new V(0,Math.sin(axis),Math.cos(axis)),span).setX(rig.shoulder/2);
  if(plank){
    wrist=elbow.clone().add(new V(-Math.sin(pose.inward*rad),0,Math.cos(pose.inward*rad)).multiplyScalar(rig.forearm));
  }else{
    wrist=new V(.245,.044,.445);
    elbow=elbowAt(shoulder,wrist,pose.flare*rad);
  }
  const tip=ankle.clone().setY(0).setZ(ankle.z-rig.ankleHeight);
  const heel=tip.clone().setY(.276);
  const left={hip,knee,ankle,tip,heel,shoulder,elbow,wrist};
  const right=Object.fromEntries(Object.entries(left).map(([k,v])=>[k,v.clone().setX(-v.x)]));
  const rotation={torso:pitch(Math.PI/2-tilt),pelvis:pitch(Math.PI/2-tilt),
    head:pitch(Math.PI/2-tilt-pose.gaze*rad),feet:[0,0],floor:true};
  const alignment=hipAlignment(...[shoulder,hip,ankle].map(v=>({x:v.z,y:v.y})));
  return {alignment,joints:{left,right,root:hip.clone().setX(0)},rotation,depth:0,
    angles:{elbowDeg:elbow.clone().sub(shoulder).angleTo(wrist.clone().sub(elbow))/rad,tiltDeg:tilt/rad}};
}

export function supportMotion(id){
  const plank=id==='plank';
  if(!plank&&id!=='pushup')throw Error('未知支撑动作');
  const key='jsdz.'+id+'.score.v1';
  const fields=plank?{inward:['前臂内收',0,25]}:{height:['肩部离地',24,59,' cm'],flare:['屈肘外展',12,60]};
  fields.hipOffset=['髋部偏移',-10,10,' cm'];
  fields.gaze=['头部上抬',0,18];
  const names=plank?{inhale:'吸气',exhale:'呼气'}:{down:'下降',hold:'停留',up:'推起',top:'支撑'};
  const definition={fields,names,muscles,solve:pose=>solve(pose,plank)};
  function defaultScore(){
    const poses=plank?{brace:{inward:6,gaze:3}}:
      {high:{height:59,flare:35,gaze:4},low:{height:34,flare:35,gaze:4}};
    for(const pose of Object.values(poses))pose.hipOffset=0;
    const steps=Object.keys(names).map((phase,i)=>({
      phase,to:plank?'brace':i<2?'low':'high',seconds:(plank?[3,3]:[2,.4,1.5,.5])[i],ease:'smooth',
      emphasis:plank?{chest:.3,arms:.42,core:.9,glutes:.52}:
        {chest:[.75,.84,1,.25][i],arms:[.62,.71,.95,.34][i],core:.65,glutes:.3}
    }));
    return {version:1,exercise:id,poses,steps};
  }
  function validate(score){
    if(score?.exercise!==id)throw Error('请使用当前动作的数据');
    // Earlier v1 files implicitly constrained the hips to the axis.
    for(const pose of Object.values(score.poses||{})){
      if(pose&&typeof pose==='object'&&!Object.hasOwn(pose,'hipOffset'))pose.hipOffset=0;
    }
    return validateSequence(score,definition);
  }
  function loadScore(){
    try{return validate(JSON.parse(localStorage.getItem(key)));}catch{return defaultScore();}
  }
  return {...definition,key,defaultScore,loadScore,validate,validateCourse:validate,duration,
    sample:(score,p)=>sampleSequence(score,p,definition)};
}
