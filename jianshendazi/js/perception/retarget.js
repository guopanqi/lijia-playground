import {Vector3 as V,Quaternion,Matrix4} from '../vendor/three.module.min.js';
import {SQUAT_SPEC} from '../exercises/squat/spec.js';
const rig=SQUAT_SPEC.biomechanics;
const mid=(a,b)=>a.clone().lerp(b,.5);
const unit=(a,b)=>b.clone().sub(a).normalize();
const basis=(x,y)=>{
  const z=x.clone().cross(y).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y.crossVectors(z,x),z));
};
export const links=[[11,12],[11,23],[12,24],[23,24],...[0,1].flatMap(i=>
  [[11,13],[13,15],[15,19],[23,25],[25,27],[27,29],[29,31],[31,27],[7,0]].map(([a,b])=>[a+i,b?b+i:0]))];
export function visible(p) {
  return !!p && p.visibility>=.55 && p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
}
// Image-plane angles and lengths stay independent of the constrained avatar.
export function measure(p,w,h) {
  const point=i=>new V(p[i].x*w,p[i].y*h,0);
  return [0,1].map(i=>{
    const ids=[23+i,25+i,27+i];
    if(!ids.every(k=>visible(p[k]))) return null;
    const [a,b,c]=ids.map(point);
    return {knee:unit(a,b).angleTo(unit(b,c))*180/Math.PI,thigh:a.distanceTo(b)};
  });
}
export function fit(world,points,previous,dt) {
  if(!world || ![11,12,23,24].every(i=>visible(points[i]))) return null;
  const p=world.map(({x,y,z},i)=>{
    const v=new V(x,-y,-z);
    if(!previous) return v;
    const old=previous.p[i];
    const gain=1-Math.exp(-dt/(visible(points[i])?55:220));
    return old.clone().lerp(v,gain);
  });
  const up=unit(mid(p[23],p[24]),mid(p[11],p[12]));
  const shoulder=unit(p[12],p[11]), hip=unit(p[24],p[23]);
  const torso=basis(shoulder,up.clone()), pelvis=basis(hip,up.clone());
  const head=basis(unit(p[8],p[7]),unit(mid(p[11],p[12]),mid(p[7],p[8])));
  const joints={root:new V()};
  const feet=[];
  for(const [i,side] of ['left','right'].entries()){
    const sign=i?-1:1;
    const a=hip.clone().multiplyScalar(sign*rig.pelvis/2);
    const b=up.clone().multiplyScalar(rig.torso).addScaledVector(shoulder,sign*rig.shoulder/2);
    const segment=(start,k,len)=>start.clone().addScaledVector(unit(p[k+i],p[k+i+2]),len);
    const knee=segment(a,23,rig.thigh), ankle=segment(knee,25,rig.shin);
    const elbow=segment(b,11,rig.upperArm),wrist=segment(elbow,13,rig.forearm);
    const toe=unit(p[29+i],p[31+i]);
    feet.push(Math.atan2(toe.x,toe.z));
    joints[side]={hip:a,knee,ankle,shoulder:b,elbow,wrist};
  }
  // Root-relative landmarks have no global ground plane. Ground the lower foot.
  joints.root.y=rig.ankleHeight-Math.min(joints.left.ankle.y,joints.right.ankle.y);
  for(const side of [joints.left,joints.right]) for(const v of Object.values(side)) v.add(joints.root);
  return {p,joints,rotation:{torso,pelvis,head,feet}};
}
