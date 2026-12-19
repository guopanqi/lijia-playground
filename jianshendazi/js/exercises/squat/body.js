// 用人体截面沿骨架构造衣物。每条肢体共享肘/膝处的顶点环，没有外露球形关节。
import * as T from '../../vendor/three.module.min.js';
import { SQUAT_SPEC } from './spec.js';

const V = T.Vector3, rad = Math.PI / 180;
const sides = 40;
const rig = SQUAT_SPEC.biomechanics;

function knit() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  c.fillStyle = '#999'; c.fillRect(0,0,128,128);
  for (let i=0;i<128;i+=8) for (let j=-8;j<128;j+=12) {
    c.lineWidth = 2.6;
    c.strokeStyle = '#ededed';
    c.beginPath(); c.moveTo(i,j); c.lineTo(i+3,j+7); c.lineTo(i+6,j); c.stroke();
  }
  // Tile across the seam.
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(5,4);
  tex.anisotropy = 4;
  return tex;
}

export function buildBody(scene) {
  const bump = knit();
  const fabric = color => new T.MeshStandardMaterial({
    color,roughness:.88,bumpMap:bump,bumpScale:.0025,vertexColors:true,
  });
  const jersey = fabric('#e8dfc8'), tights = fabric('#406460');
  const weave=bump.clone();
  weave.repeat.set(5,4);
  jersey.map=weave;
  jersey.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb *= .84 + .21 * texture2D(map, vMapUv).r;');
  };
  const solid = color => new T.MeshStandardMaterial({color,roughness:.64});
  const cream = solid('#efe8d7'), mint = solid('#159781'), sole = solid('#fcfbef');
  const slate = solid('#39545a');
  const light = new T.MeshBasicMaterial({color:'#fffedb',toneMapped:false});
  const sphere = new T.SphereGeometry(1,36,24);
  function mesh(parent,geometry,mat,x=0,y=0,z=0) {
    const m = new T.Mesh(geometry,mat);
    m.position.set(x,y,z); m.castShadow = true;
    parent.add(m);
    return m;
  }
  function oval(parent,mat,x,y,z,w,h,d) {
    const m = mesh(parent,sphere,mat,x,y,z);
    m.scale.set(w,h,d);
    return m;
  }
  function group(parent,x=0,y=0,z=0) {
    const g = new T.Group();
    g.position.set(x,y,z); parent.add(g);
    return g;
  }

  // 环从上往下。每圈重复首顶点，保证纹理接缝平滑。
  function surface(parent,mat,count) {
    const g = new T.BufferGeometry(), idx = [], uv = [];
    for (let i=0;i<count;i++) for (let j=0;j<=sides;j++) {
      uv.push(j/sides,1-i/(count-1));
      const a = i*(sides+1)+j;
      if (i && j<sides) idx.push(a-sides-1,a-sides,a,a-sides,a+1,a);
    }
    g.setIndex(idx);
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    for (const k of ['position','color']) g.setAttribute(k,new T.BufferAttribute(new Float32Array(count*(sides+1)*3).fill(1),3));
    const obj = mesh(parent,g,mat);
    obj.frustumCulled = false;
    function refresh() {
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
      const normal = g.attributes.normal, n = new V(), end = new V();
      for(let i=0;i<count;i++){
        const a=i*(sides+1), b=a+sides;
        n.fromBufferAttribute(normal,a).add(end.fromBufferAttribute(normal,b)).normalize();
        normal.setXYZ(a,n.x,n.y,n.z); normal.setXYZ(b,n.x,n.y,n.z);
      }
    }
    return {obj,refresh,...g.attributes};
  }
  const accents = [];
  // 服装分区使用局部截面坐标，随几何变形，不依赖场景里的绝对高度。
  function highlight(surface,region,side) {
    const {color,obj} = surface;
    const masks = Array.from({length:color.count},(_,i) =>
      region(Math.floor(i/(sides+1)),Math.sin(i%(sides+1)*2*Math.PI/sides)));
    const target = new T.Color('#41e6b5');
    const lit = obj.material.clone();
    lit.onBeforeCompile=obj.material.onBeforeCompile;
    lit.emissive.set('#00634d');
    lit.emissiveIntensity=0;
    obj.material = lit;
    const base = lit.color.clone();
    lit.color.set(0xffffff);
    const tint = new T.Color();
    accents.push((weights,focus,which) => {
      for(let i=0;i<color.count;i++){
        const [muscle,strength] = masks[i];
        const visible = !which || which==='both' || which===side;
        const value = focus ? Number(focus===muscle) : (weights[muscle] || 0)*.55;
        tint.copy(base).lerp(target,visible ? strength*value : 0);
        color.setXYZ(i,tint.r,tint.g,tint.b);
      }
      color.needsUpdate=true;
    });
  }

  // [高度, 半宽, 前后半径, 前后偏移]，通过样条平滑织物的外轮廓。
  function shape(parent,mat,profile) {
    const curve = new T.CatmullRomCurve3(profile.map(([y,x,z])=>new V(x,y,z)));
    const samples = 4*(profile.length-1);
    const s = surface(parent,mat,samples+1);
    for(let i=0;i<=samples;i++){
      const {x,y,z} = curve.getPoint(i/samples);
      const k = Math.min(profile.length-2,Math.floor(i/4));
      const shift = T.MathUtils.lerp(profile[k][3]||0,profile[k+1][3]||0,i/4-k);
      for(let j=0;j<=sides;j++){
        const t = j*2*Math.PI/sides;
        s.position.setXYZ(i*(sides+1)+j, x*Math.cos(t), y, z*Math.sin(t)+shift);
      }
    }
    s.refresh();
    return s;
  }
  const torso = group(scene), pelvis = group(scene);
  const shirt = shape(torso,jersey,[
    [.573,.058,.057],[.552,.083,.074],[.531,.163,.085],[.498,.209,.103],
    [.445,.195,.122,.006],[.38,.179,.12,.008],[.29,.152,.105],
    [.205,.137,.096],[.128,.142,.102],[.092,.152,.106],[.075,.148,.106],
    [.068,.15,.108],[.038,.15,.107],[.035,.105,.085],[.034,0,0],
  ]);
  highlight(shirt,(i,z)=>i<17?(z>0?['chest',z]:['back',-z]):['core',Math.max(0,Math.min(1,(i-22)/5,(42-i)/5))]);
  shape(torso,jersey,[[.64,.06,.065],[.625,.068,.069],[.586,.07,.068],[.554,.081,.079],[.537,.1,.077]]);
  shape(torso,mint,[[.61,.069,.07],[.603,.069,.07]]);
  shape(torso,mint,[[.061,.155,.113],[.052,.155,.113]]);
  shape(torso,jersey,[[.053,.155,.113],[.034,.154,.112],[.023,.151,.111],[.023,.123,.09]]);
  // 左胸两道短织带
  for (let i=0;i<2;i++) {
    const tape = oval(torso,mint,.082+i*.013,.451,.115-i*.004,.004,.017,.003);
    tape.rotation.z=-.42;
  }
  const seat = shape(pelvis,tights,[
    [.147,0,0],[.131,.127,.088],[.102,.142,.103],
    [.045,.158,.121,-.005],[-.018,.171,.132,-.013],
    [-.062,.164,.114,-.018],[-.1,.11,.064,-.024],[-.105,0,0],
  ]);
  highlight(seat,(i,z)=>['glutes',Math.max(0,-z)*Math.min(1,i/10)]);
  const head = group(scene);
  oval(head,cream,0,0,0,.122,.149,.127);
  const face = oval(head,solid('#6c7774'),0,-.006,.052,.113,.13,.092);
  face.rotation.x=.08;
  for (const side of [-1,1]) {
    oval(head,solid('#243738'),side*.039,.006,.138,.007,.016,.005);
    oval(head,cream,side*.105,-.003,-.009,.024,.079,.072);
    const ring = mesh(head,new T.TorusGeometry(.061,.0038,10,64),light,side*.125,-.003,-.006);
    ring.rotation.y=Math.PI/2;
    ring.scale.y=1.13;
  }

  // 长度沿两段骨骼变化的局部截面系。关节前后分别插入过渡环。
  function limb(mat,profile,region,side) {
    const tube = surface(scene,mat,profile.length);
    if(region) highlight(tube,region,side);
    const axis = new V(), across = new V(), front = new V(), center = new V();
    return (a,b,c) => {
      const ab = b.clone().sub(a).normalize(), bc = c.clone().sub(b).normalize();
      for (let i=0;i<profile.length;i++) {
        const [t,w,h,offset=0] = profile[i];
        if (t<1) center.lerpVectors(a,b,t);
        else center.lerpVectors(b,c,t-1);
        axis.lerpVectors(ab,bc,T.MathUtils.smoothstep(t,.8,1.2)).normalize();
        // 沿屈曲外侧圆弧取样，避免膝、肘处出现尖角。
        const bend = 1-ab.dot(bc);
        if (Math.abs(t-1)<.16) {
          const smoothCenter=a.clone().lerp(b,.81).lerp(c.clone().lerp(b,.81),(t-.81)/.38);
          center.lerp(smoothCenter, .29*bend*(1-Math.abs(1-t)/.16)**2);
        }
        across.set(1,0,0).addScaledVector(axis,-axis.x);
        if(across.lengthSq()<.0001) across.set(0,0,1).addScaledVector(axis,-axis.z);
        across.normalize();
        front.crossVectors(axis,across);
        for(let j=0;j<=sides;j++){
          const angle=j*2*Math.PI/sides;
          const x=w*Math.cos(angle), z=h*Math.sin(angle)+offset;
          tube.position.setXYZ(i*(sides+1)+j,
            center.x+across.x*x+front.x*z,
            center.y+across.y*x+front.y*z,
            center.z+across.z*x+front.z*z);
        }
      }
      tube.refresh();
    };
  }
  const limbs=[];
  for(const [side,sign] of [['left',1],['right',-1]]) {
    const leg=limb(tights,[
      [-.17,0,0],[-.12,.062,.07],[-.04,.084,.088],[.06,.09,.103],
      [.17,.094,.105],[.32,.09,.099],[.48,.082,.089],[.63,.073,.08],
      [.75,.064,.07],[.84,.059,.06],[.92,.058,.058],[.96,.056,.058],
      [1,.056,.058],[1.04,.055,.057],[1.08,.054,.055],[1.17,.053,.055],
      [1.27,.058,.062,-.007],[1.4,.057,.063,-.009],[1.52,.051,.053,-.007],
      [1.66,.04,.044],[1.81,.034,.036],[1.86,.035,.037],[1.89,.034,.036],
      [1.98,.031,.03],[2.03,0,0],
    ],(i,z)=>{
      if(i<3) return ['glutes',Math.max(0,-z)];
      if(i<12) return [z>0?'quads':'hamstrings',Math.min(1,(12-i)/4)*Math.abs(z)**.55];
      return ['calves',Math.max(0,-z)*Math.max(0,1-Math.abs(17-i)/4)];
    },side);
    const sleeve=limb(jersey,[
      [-.19,0,0],[-.16,.039,.037],[-.11,.056,.055],[0,.068,.071],
      [.16,.066,.067],[.32,.058,.061],[.48,.054,.058],[.65,.053,.057],
      [.82,.046,.048],[.92,.045,.046],[1,.045,.047],[1.09,.044,.047],
      [1.22,.047,.049],[1.36,.044,.045],[1.5,.039,.041],[1.73,.033,.034],
      [1.82,.034,.035],[1.84,.032,.033],[1.98,.031,.032],[2,0,0],
    ],i=>['arms',i<8?1:0],side);
    const cuff=group(scene);
    shape(cuff,mint,[[.036,.035,.036],[.026,.035,.036]]);
    const hand=group(scene);
    oval(hand,cream,0,-.048,0,.027,.068,.042);
    for(let i=0;i<4;i++) oval(hand,cream,0,-.112, .026-i*.017,.013,.048-(i-1)**2*.003,.01);
    oval(hand,cream,-sign*.02,-.058,.036,.016,.04,.017).rotation.x=-.5;
    const shoe=group(scene);
    shoe.rotation.y=sign*rig.toeOutDeg*rad;
    shape(shoe,sole,[[.042,.057,.131,.056],[.032,.064,.141,.057],[.009,.063,.14,.057],[0,.058,.135,.057],[0,0,0,.057]]);
    shape(shoe,cream,[[.13,.035,.043],[.112,.047,.063,.005],[.085,.052,.084,.014],[.066,.057,.122,.047],[.046,.06,.135,.055],[.029,.06,.136,.056]]);
    shape(shoe,mint,[[.036,.063,.14,.057],[.03,.064,.141,.057]]);
    for(let i=0;i<3;i++) oval(shoe,sole,0,.094-i*.008,.057+i*.018,.037,.004,.006);
    oval(shoe,mint,0,.076,-.063,.023,.023,.006);
    limbs.push((joints,rotation)=>{
      const {hip,knee,ankle,shoulder,elbow,wrist}=joints[side];
      leg(hip,knee,ankle); sleeve(shoulder,elbow,wrist);
      hand.position.copy(wrist);
      hand.quaternion.setFromUnitVectors(new V(0,-1,0),wrist.clone().sub(elbow).normalize());
      cuff.position.copy(wrist);cuff.quaternion.copy(hand.quaternion);
      if(rotation?.shoes){
        if(rotation.palms[side])hand.quaternion.copy(rotation.palms[side]);
        shoe.quaternion.copy(rotation.shoes[side]);
        shoe.position.set(0,-rig.ankleHeight,0).applyQuaternion(shoe.quaternion).add(ankle);
        return;
      }
      if(rotation?.floor){
        hand.quaternion.setFromAxisAngle(new V(1,0,0),-Math.PI/2)
          .multiply(new T.Quaternion().setFromAxisAngle(new V(0,1,0),Math.PI/2));
        shoe.rotation.set(Math.PI/2,0,0);
        shoe.position.copy(ankle).add(new V(0,0,-rig.ankleHeight));
        return;
      }
      shoe.rotation.x=0;
      shoe.position.copy(ankle).setY(rotation ? ankle.y-rig.ankleHeight : 0);
      shoe.rotation.y=rotation ? rotation.feet[sign>0?0:1] : sign*rig.toeOutDeg*rad;
    });
  }
  return {
    pose({joints,pose,rotation}) {
      torso.position.copy(joints.root);
      if(rotation) torso.quaternion.copy(rotation.torso); else torso.rotation.set(pose.lean*rad,0,0);
      pelvis.position.copy(joints.root);
      if(rotation) pelvis.quaternion.copy(rotation.pelvis); else pelvis.rotation.set(torso.rotation.x*.48,0,0);
      if(rotation?.headAt)head.position.copy(rotation.headAt);
      else head.position.set(0,.736,.022).applyQuaternion(torso.quaternion).add(joints.root);
      if(rotation) head.quaternion.copy(rotation.head); else head.rotation.set(torso.rotation.x*.35,0,0);
      for (const update of limbs) update(joints,rotation);
    },
    tint(weights,focus,side) {
      for (const update of accents) update(weights,focus,side);
    },
  };
}
