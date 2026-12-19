import * as THREE from '../../vendor/three.module.min.js';
import { SQUAT_SPEC } from './spec.js';
import * as squat from './motion.js';
import { buildBody } from './body.js';

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createSquatScene(container, options = {}) {
  const {loadScore,duration,sample,validate}=options.motion||squat;
  const floorPose=!!options.motion;
  const onRepComplete = options.onRepComplete || (() => {});
  const onPhaseChange = options.onPhaseChange || (() => {});

  // 1. 场景、相机与渲染器
  const scene = new THREE.Scene();
  const course = !!options.course;
  scene.background = new THREE.Color('#f3f3eb');
  scene.fog = new THREE.Fog(scene.background, 5, 10);

  const width = container.clientWidth || 720;
  const height = container.clientHeight || 640;
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // 2. 工作室三点布光 + 暖色轮廓光
  scene.add(new THREE.HemisphereLight('#e6f0ff', '#b7b2a9', 1.38));

  const keyLight = new THREE.DirectionalLight('#fff2e4', 2.2);
  keyLight.position.set(-3.8, 5, 2.1);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -2;
  keyLight.shadow.camera.right = 2;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -0.5;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#e4fbff', 1.0);
  fillLight.position.set(2.8, 2.2, 1.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#fff6e5', 1.8);
  rimLight.position.set(-1.2, 2.8, -3.0);
  scene.add(rimLight);

  keyLight.shadow.normalBias=.009;
  // 一间漫射日光训练室，浅木地板和低对比度墙面。
  const floor = new THREE.Mesh(new THREE.CircleGeometry(10,80),
    new THREE.MeshStandardMaterial({color:'#ded1bb',roughness:.95}));
  floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;
  scene.add(floor);
  for (let i=0;i<24;i++) {
    const bay=new THREE.Group();
    bay.rotation.y=i*Math.PI/12;
    const panel=(w,h,x,y,z,color)=>{
      const obj=new THREE.Mesh(new THREE.BoxGeometry(w,h,.05),new THREE.MeshBasicMaterial({color,toneMapped:false}));
      obj.position.set(x,y,z);
      bay.add(obj);
    };
    panel(1.33,6,0,3,-5,i%8<4?'#fcfdf8':'#e5e1d8');
    panel(.055,6,-.65,3,-4.93,i%8<4?'#d1d9d2':'#ded7c9');
    panel(1.33,.12,0,.06,-4.91,'#d3c6b3');
    scene.add(bay);
  }
  const mat = new THREE.Mesh(new THREE.CircleGeometry(.88,100),
    new THREE.MeshStandardMaterial({color:'#abcac0',roughness:1}));
  mat.rotation.x=-Math.PI/2; mat.position.y=.001; mat.receiveShadow=true;
  scene.add(mat);
  const rim=new THREE.Mesh(new THREE.RingGeometry(.845,.851,96),new THREE.MeshBasicMaterial({color:'#f9fff8'}));
  rim.rotation.x=-Math.PI/2;rim.position.y=.002;scene.add(rim);
  const body=buildBody(scene);
  function guide(color){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),
      new THREE.LineDashedMaterial({color,dashSize:.035,gapSize:.016,depthTest:false,transparent:true,opacity:.8}));
    line.frustumCulled=false; line.renderOrder=4; scene.add(line);
    return (visible,x,y,z,x2,y2,z2)=>{
      line.visible=visible;
      if (!visible) return;
      const pos=line.geometry.attributes.position;
      pos.setXYZ(0,x,y,z); pos.setXYZ(1,x2,y2,z2);pos.needsUpdate=true;
      line.computeLineDistances();
    };
  }
  const footLine=guide('#128575'), kneeLine=guide('#d98c25');
  let mode='idle', phase='idle', playing=false, tempoKey='normal';
  let score=loadScore(tempoKey), speedScale=1, cycleTime=0, repCount=0;
  let overlay={comLine:false,parallelLine:false,muscleGlow:false,focus:null,side:'both'};
  let frame;
  let yaw=35*DEG, targetYaw=yaw, pitch=5*DEG, distance=3.85;
  if(floorPose){pitch=options.motion.pitch??.21;distance=options.motion.metrics?3.35:3.05;}
  let guided=course, orbitTime=0;
  const lookTarget=new THREE.Vector3(0,.932,.055);
  const totalCycleDuration=()=>duration(score)/speedScale;

  const skeleton = new THREE.Group();
  scene.add(skeleton);
  const chains = ['left','right'].map(side=>{
    const dots=['ankle','knee','hip','shoulder','elbow','wrist'].map(name=>{
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.014,16,12),
        new THREE.MeshBasicMaterial({color:'#ffac42',transparent:true,depthTest:false}));
      dot.renderOrder=8;
      skeleton.add(dot);
      return {dot,name};
    });
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(dots.map(({dot})=>dot.position)),
      new THREE.LineBasicMaterial({color:'#fffdee',transparent:true,depthTest:false}));
    line.frustumCulled=false; line.renderOrder=7;
    skeleton.add(line);
    return joints=>{
      const pos=line.geometry.attributes.position;
      dots.forEach(({name,dot},i)=>{
        const v=joints[side][name];
        dot.position.copy(v);
        pos.setXYZ(i,v.x,v.y,v.z);
      });
      pos.needsUpdate=true;
    };
  });

  function draw(progress,override) {
    frame=sample(score,progress);
    if (override) {
      frame.phase=override;
      frame.activation=SQUAT_SPEC.muscles.activationByPhase[override];
    }
    const {left}=frame.joints;
    body.pose(frame);
    skeleton.visible=!!overlay.points;
    if(skeleton.visible) chains.forEach(update=>update(frame.joints));
    body.tint(overlay.muscleGlow ? frame.activation : {}, overlay.focus,overlay.side);
    if(floorPose)footLine(overlay.comLine,left.ankle.x,left.ankle.y,left.ankle.z,left.shoulder.x,left.shoulder.y,left.shoulder.z);
    else footLine(overlay.comLine,0,.01,.055,0,1.8,.055);
    kneeLine(overlay.parallelLine,-.56,left.knee.y,left.knee.z,.56,left.knee.y,left.knee.z);
    if (phase!==frame.phase) {
      phase=frame.phase;
      onPhaseChange(phase,{depth:frame.depth,angles:frame.angles,repCount});
    }
  }
  function setCycleProgress(p) {
    cycleTime=clamp(p,0,1)*totalCycleDuration();
    draw(cycleTime/totalCycleDuration());
  }
  function setMode(next) {
    mode=next;
    playing=next==='squat';
    if (!playing) {cycleTime=0;draw(0,next);}
  }
  setMode('idle');

  // 9. 拖拽旋转与缩放
  let dragging = false, lastX = 0, lastY = 0;
  const onDown = (e) => { options.onDrag?.(); guided = false; dragging = true; lastX = e.clientX; lastY = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    if (!dragging) return;
    targetYaw -= (e.clientX - lastX) * 0.01;
    pitch = clamp(pitch + (e.clientY - lastY) * 0.006, -0.15, 1.45);
    lastX = e.clientX; lastY = e.clientY;
  };
  const onUp = () => { dragging = false; };
  const onWheel = (e) => { e.preventDefault(); distance = clamp(distance + e.deltaY * 0.002, 2.2, 5.5); };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointercancel', onUp);
  if (!course) renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  const observer = new ResizeObserver(() => {
    const w = container.clientWidth || 720, h = container.clientHeight || 640;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  observer.observe(container);

  // 10. 主循环
  let disposed = false;
  let lastNow = performance.now();
  let raf = 0;

  function animate(now) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.15, (now - lastNow) / 1000);
    lastNow = now;

    if (course && !playing && !container.closest('.scene')?.classList.contains('on')) return;

    if (playing) {
      const dur = totalCycleDuration();
      cycleTime += dt;
      if (cycleTime >= dur) {
        cycleTime -= dur;
        repCount++;
        onRepComplete(repCount);
        if (!playing) return;
      }
      draw(cycleTime / dur);
    }

    if (guided && (playing || mode === 'ready') && !options.isPaused?.()) {
      orbitTime += dt;
      targetYaw = (40 - 34 * Math.cos(orbitTime * Math.PI / 15)) * DEG;
    }
    yaw += (targetYaw - yaw) * (1 - Math.exp(-dt * (guided ? 2 : 4)));
    if (course) distance = Math.max(3.88, 2.75 / camera.aspect);
    const viewDistance = course ? distance : Math.max(distance, (options.motion?.metrics?4.65:floorPose?3.92:2.85) / camera.aspect);
    if (!course) lookTarget.y = floorPose ? .335:.924 - frame.depth*.168;
    const cy = Math.cos(pitch) * viewDistance;
    camera.position.set(Math.sin(yaw) * cy, lookTarget.y + Math.sin(pitch) * viewDistance, Math.cos(yaw) * cy);
    camera.lookAt(lookTarget);

    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(animate);

  return {
    play() { mode = 'squat'; playing = true; },
    pause() { playing = false; },
    resume() { if (mode === 'squat') playing = true; else { mode = 'squat'; playing = true; } },
    setTempo(key) {
      if (!Object.hasOwn(SQUAT_SPEC.tempoPresets,key)) return;
      const prevDur = totalCycleDuration();
      const frac = prevDur > 0 ? cycleTime / prevDur : 0;
      tempoKey = key;
      score=loadScore(key);
      cycleTime = frac * totalCycleDuration();
    },
    setSpeedScale(v) {
      const prevDur = totalCycleDuration();
      const frac = prevDur > 0 ? cycleTime / prevDur : 0;
      speedScale = clamp(+v || 1, course ? 0.5 : 0.25, 2.0);
      cycleTime = frac * totalCycleDuration();
    },
    setProgress(v) { playing = false; mode = 'squat'; setCycleProgress(v); },
    setMode,
    setGuided(on) { guided = on; orbitTime = 0; },
    setAngle(deg) { guided = false; targetYaw = (+deg || 0) * DEG; },
    setOverlay(next) { overlay = { ...overlay, ...next }; draw(cycleTime/totalCycleDuration(),mode==='squat'?null:mode); },
    setScore(next) {
      const fraction=cycleTime/totalCycleDuration();
      score=structuredClone(validate(next));
      mode='squat';
      setCycleProgress(fraction);
    },
    getState() {
      const dur = totalCycleDuration();
      return {
        ...frame, phase, playing, tempoKey, speedScale, repCount,
        progress: dur > 0 ? clamp(cycleTime / dur, 0, 1) : 0,
        duration: dur,
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.bumpMap?.dispose();o.material?.dispose();});
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}
