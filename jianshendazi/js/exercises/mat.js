import {exercises} from './catalog.js';
// Mat poses use the same joint structure as the support exercises.
// Y is vertical. Supine heads point toward -Z, prone heads toward +Z.
import {Vector3 as V,Quaternion} from '../vendor/three.module.min.js';
import {SQUAT_SPEC} from './squat/spec.js';
import {sampleSequence,validateSequence,duration} from './sequence.js';
const rig=SQUAT_SPEC.biomechanics,rad=Math.PI/180;
const pitch=a=>new Quaternion().setFromAxisAngle(new V(1,0,0),a);
const ray=(a,b,length)=>a.clone().addScaledVector(b,length);
const direction=a=>new V(0,Math.cos(a),Math.sin(a));
const limbs=[['left',1],['right',-1]];
const muscles={glutes:'臀部',back:'上背',core:'核心',arms:'上臂',quads:'大腿前侧'};

function body(root,angle,headY,headAngle=angle){
  const torso=pitch(angle);
  const headAt=ray(root,direction(angle),.736).setY(headY);
  const rotation={torso,pelvis:torso,head:pitch(headAngle),headAt,shoes:{},palms:{}};
  const joints={root};
  for(const [side,sign] of limbs){
    const hip=root.clone().setX(sign*rig.pelvis/2);
    const shoulder=ray(root,direction(angle),rig.torso).setX(sign*rig.shoulder/2);
    joints[side]={hip,shoulder};
  }
  return {joints,rotation,depth:0};
}
function feet(f,side,angle){
  const j=f.joints[side],q=pitch(angle);
  f.rotation.shoes[side]=q;
  for(const [name,z] of [['tip',.198],['heel',-.078]]){
    j[name]=new V(0,-rig.ankleHeight,z).applyQuaternion(q).add(j.ankle);
  }
}
function arm(j,d){
  j.elbow=ray(j.shoulder,d,rig.upperArm);
  j.wrist=ray(j.elbow,d,rig.forearm);
}
function bridge({height,inward}){
  const rise=height/100-.115;
  const a=Math.asin(rise/rig.torso);
  const f=body(new V(0,height/100,-.64+rig.torso*Math.cos(a)),-Math.PI/2-a,.153,-Math.PI/2);
  f.rotation.headAt.z=-.89;
  for(const [side,sign] of limbs){
    const j=f.joints[side];
    j.ankle=new V(sign*.15,.096,.46);
    const axis=j.ankle.clone().sub(j.hip),d=axis.length();
    axis.normalize();
    const along=(rig.thigh**2-rig.shin**2+d*d)/(2*d);
    const up=new V(-sign*inward/100,1,0);
    up.addScaledVector(axis,-up.dot(axis)).normalize();
    j.knee=ray(ray(j.hip,axis,along),up,Math.sqrt(rig.thigh**2-along**2));
    arm(j,new V(sign*.18,-.11,1).normalize());
    feet(f,side,0);
  }
  return {...f,angles:{tilt:a/rad},check:'髋高 '+height.toFixed(1)+' cm　双脚固定'};
}
function proneY({lift,spread,gaze}){
  const f=body(new V(0,.125,-.14),Math.PI/2,.156,Math.PI/2-gaze*rad);
  for(const [side,sign] of limbs){
    const j=f.joints[side];
    const d=new V(sign*.06,-.04,-1).normalize();
    j.knee=ray(j.hip,d,rig.thigh);
    j.ankle=ray(j.knee,d,rig.shin);
    feet(f,side,Math.PI);
    const a=lift*rad,b=spread*rad;
    arm(j,new V(sign*Math.sin(b)*Math.cos(a),Math.sin(a),Math.cos(b)*Math.cos(a)));
  }
  return {...f,angles:{lift,spread},check:'手腕离地 '+(100*f.joints.left.wrist.y).toFixed(1)+' cm'};
}
function birdDog({reach,legLift}){
  const f=body(new V(0,rig.thigh+.078,-.15),Math.PI/2-.17,.66,Math.PI/2-.17);
  for(const [side,sign] of limbs){
    const j=f.joints[side],hand=Math.max(0,sign*reach/100),leg=Math.max(0,-sign*reach/100);
    const a=Math.PI-hand*(Math.PI/2+.17);
    arm(j,direction(a));
    f.rotation.palms[side]=pitch(-Math.PI/2-.17*hand);
    j.knee=ray(j.hip,direction(Math.PI+leg*(Math.PI/2+legLift*rad)),rig.thigh);
    j.ankle=ray(j.knee,direction(1.5*Math.PI+leg*legLift*rad+.042*(1-leg)),rig.shin);
    feet(f,side,Math.PI);
  }
  return {...f,angles:{lift:legLift*Math.abs(reach)/100},check:reach>0?'左手 · 右腿':reach<0?'右手 · 左腿':'四点支撑'};
}
function deadBug({reach,bend}){
  const f=body(new V(0,.132,.11),-Math.PI/2,.154);
  for(const [side,sign] of limbs){
    const j=f.joints[side],hand=Math.max(0,sign*reach/100),leg=Math.max(0,-sign*reach/100);
    arm(j,direction(-hand*83*rad));
    j.knee=ray(j.hip,direction(leg*(80-bend)*rad),rig.thigh);
    j.ankle=ray(j.knee,direction(Math.PI/2),rig.shin);
    feet(f,side,-Math.PI/2);
  }
  return {...f,angles:{knee:90+(bend-80)*Math.abs(reach)/100},check:reach>0?'左手 · 右腿':reach<0?'右手 · 左腿':'屈膝准备'};
}
const reach=['对侧伸展 · 左手为正',-100,100,'%'];
export const matMoves={
  bridge:{name:exercises.bridge,solve:bridge,fields:{height:['髋部离地',12,38,' cm'],inward:['膝盖内收程度',0,24,'%']},
    rest:{height:12,inward:0},peak:{height:34,inward:0},example:['膝盖内收','inward',22],
    metrics:{tilt:'躯干倾角'},weights:{glutes:1,core:.6},view:90},
  proneY:{name:exercises.proneY,solve:proneY,fields:{lift:['抬臂角度',-4,23],spread:['双臂单侧展开',18,65],gaze:['抬头角度',0,38]},
    rest:{lift:-4,spread:32,gaze:0},peak:{lift:10,spread:32,gaze:0},example:['抬头代偿','gaze',33],
    metrics:{lift:'抬臂',spread:'展开'},weights:{back:1,arms:.65},view:45,pitch:.82},
  birdDog:{name:exercises.birdDog,solve:birdDog,fields:{reach,legLift:['伸腿仰角',-8,32]},
    rest:{reach:0,legLift:9},peak:{reach:100,legLift:9},example:['抬腿过高','legLift',30],
    metrics:{lift:'腿部仰角'},weights:{back:.7,core:1,glutes:.8},view:90},
  deadBug:{name:exercises.deadBug,solve:deadBug,fields:{reach,bend:['额外屈膝',0,48]},
    rest:{reach:0,bend:0},peak:{reach:100,bend:0},example:['伸腿不足','bend',38],
    metrics:{knee:'伸展侧膝屈'},weights:{core:1,quads:.4},view:90}
};
export function matMotion(id){
  const config=matMoves[id],alternate=!!config.fields.reach;
  const names=alternate?{left:'左手 · 右腿',hold:'保持',back:'收回',right:'右手 · 左腿'}:
    {lift:id==='bridge'?'抬髋':'抬臂',hold:'保持',back:'放下',rest:'准备'};
  const definition={...config,names,muscles};
  const key='jsdz.'+id+'.score.v1';
  function defaultScore(){
    const poses={start:{...config.rest},peak:{...config.peak}};
    if(alternate)poses.other={...config.peak,reach:-100};
    const order=alternate?['left','hold','back','right','hold','back']:Object.keys(names);
    const steps=order.map((phase,i)=>({
      phase,to:alternate?['peak','peak','start','other','other','start'][i]:i<2?'peak':'start',
      seconds:alternate?[1.5,1,1.5][i%3]:[1.5,1,1.5,.5][i],ease:'smooth',
      emphasis:Object.fromEntries(Object.keys(muscles).map(k=>[k,(config.weights[k]||0)*(phase==='rest' ? .2:1)]))
    }));
    return {version:1,exercise:id,poses,steps};
  }
  function validate(score){
    if(score?.exercise!==id)throw Error('请使用当前动作的数据');
    return validateSequence(score,definition);
  }
  function loadScore(){
    try{return validate(JSON.parse(localStorage.getItem(key)));}catch{return defaultScore();}
  }
  return {...definition,key,defaultScore,loadScore,validate,validateCourse:validate,duration,
    initial:alternate ? .25:.45,sample:(score,p)=>sampleSequence(score,p,definition)};
}
