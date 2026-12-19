import * as THREE from '../vendor/three.module.min.js';
import { store } from '../core/store.js';

// 首页和通话栏共用一只小教练。离开首页后只更新头像大小的画布。
export function mountCompanion(button, mini) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const canvas = renderer.domElement;
  const icon = document.createElement('canvas');
  icon.width = icon.height = 112;
  const preview = icon.getContext('2d');
  button.append(canvas);
  mini.append(icon);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 15);
  camera.position.z = 5.4;
  const head = new THREE.Group();
  scene.add(head);
  const sphere = new THREE.SphereGeometry(1, 64, 48);
  const material = (color, roughness = .46) => new THREE.MeshStandardMaterial({color, roughness});
  const mint = material('#00d7ad', .29);
  const white = material('#fbfffe');
  const ink = material('#092b35', .26);
  const accent = material('#008d79');
  const glint = new THREE.MeshBasicMaterial({color: 0xffffff});
  const ball = (parent, mat, x,y,z, w,h,d) => {
    const mesh = new THREE.Mesh(sphere, mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  };
  ball(head,mint,0,0,0,1,1,1);

  // 略微倾斜的运动发带，沿球面包裹。
  const band = new THREE.Group();
  band.rotation.z = -.085;
  head.add(band);
  function stripe(lo, hi, radius, mat) {
    const start = Math.acos(hi);
    const geo = new THREE.SphereGeometry(radius, 96, 16, 0, Math.PI*2, start, Math.acos(lo)-start);
    band.add(new THREE.Mesh(geo, mat));
  }
  stripe(.395,.64,1.025,white);
  stripe(.449,.475,1.029,accent);
  stripe(.509,.534,1.029,mint);
  const sprout = new THREE.Group();
  const flower = new THREE.Group();
  const ears = new THREE.Group();
  head.add(sprout, flower, ears);
  sprout.position.set(0,.97,0);
  const stem = material('#429632');
  ball(sprout, stem, 0,.09,0,.026,.14,.026);
  ball(sprout, material('#99df38'), .124,.217,0,.18,.079,.07).rotation.z = .51;
  ball(sprout, material('#6bcc47'), -.115,.186,0,.159,.071,.071).rotation.z = -.42;
  flower.position.set(.59,.625,.542);
  flower.rotation.set(-.39,.36,0);
  for (let i=0; i<8; i++) {
    const a = i*Math.PI/4;
    ball(flower,white,.127*Math.sin(a),.127*Math.cos(a),0,.069,.118,.052).rotation.z = -a;
  }
  ball(flower,material('#ffc132'),0,0,.05,.1,.1,.066);
  const cups = material('#fbfffe');
  const pads = material('#008d79');
  const eyes = [];
  for (const side of [-1,1]) {
    const eye = new THREE.Group();
    eye.position.set(side*.321,.014,.939);
    eye.rotation.y = side*.31;
    head.add(eye);
    ball(eye,ink,0,0,0,.104,.197,.054);
    ball(eye,glint,-.025,.084,.047,.031,.039,.01);
    eyes.push(eye);
    const cheek = ball(head,material('#8bffe2'),side*.518,-.181,.838,.093,.036,.018);
    cheek.rotation.y = side*.55;
    const ear = ball(ears,pads,side*.968,.045,.015,.151,.236,.221);
    ear.rotation.z = side*.06;
    ball(ears,cups,side*1.035,.045,.055,.126,.185,.178);
  }
  const hats = { band, flower, sprout, none: null };
  const colors = {
    white: ['#fbfffe','#008d79'], sky: ['#86cbff','#327ac1'],
    rose: ['#ffb5d6','#c95c9c'], none: null,
  };
  const key = 'jsdz.companion';
  const defaults = { hat: 'band', ears: 'white' };
  const look = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Object.hasOwn(hats, saved?.hat)) look.hat = saved.hat;
    if (Object.hasOwn(colors, saved?.ears)) look.ears = saved.ears;
  } catch { /* 存储受限时仍可在当前页面装扮 */ }

  const panel = document.getElementById('wardrobe');
  const dress = document.getElementById('dress');
  function applyLook() {
    for (const [name, mesh] of Object.entries(hats)) {
      if (mesh) mesh.visible = name === look.hat;
    }
    const palette = colors[look.ears];
    ears.visible = !!palette;
    if (palette) {
      cups.color.set(palette[0]);
      pads.color.set(palette[1]);
    }
    panel.querySelectorAll('[data-hat],[data-ears]').forEach(option => {
      const selected = option.dataset.hat === look.hat || option.dataset.ears === look.ears;
      option.setAttribute('aria-pressed', String(selected));
    });
  }
  applyLook();
  panel.onclick = event => {
    const option = event.target.closest('button');
    if (!option) return;
    if (option.id === 'restoreLook') Object.assign(look, defaults);
    else if (option.dataset.hat) look.hat = option.dataset.hat;
    else if (option.dataset.ears) look.ears = option.dataset.ears;
    applyLook();
    try { localStorage.setItem(key, JSON.stringify(look)); } catch {}
  };
  function edit(open) {
    panel.hidden = !open;
    dress.setAttribute('aria-expanded', String(open));
    dress.querySelector('span').textContent = open ? '完成' : '装扮';
    // 试戴时避免误拨；通话中仍可轻触挂断。
    button.disabled = open && ['idle','error'].includes(store.get().coach.status);
    if (open) pointerX = pointerY = 0;
  }
  dress.onclick = () => edit(panel.hidden);
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { edit(false); dress.focus(); }
  });

  const smile = new THREE.Group();
  head.add(smile);
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-.112,0,0),new THREE.Vector3(0,-.119,0),new THREE.Vector3(.112,0,0));
  smile.add(new THREE.Mesh(new THREE.TubeGeometry(curve,28,.021,10,false),ink));
  for (const x of [-.112,.112]) ball(smile,ink,x,0,0,.021,.021,.021);
  smile.position.set(0,-.219,.973);
  const mouth = ball(head,ink,0,-.26,.967,.091,.07,.025);
  scene.add(new THREE.HemisphereLight('#fcfffa','#a8e0da',1.66));
  for (const [color,intensity,x,y,z] of [
    ['#fffdea',2.15,-3,5,4], ['#afffff',2.35,4,3,-2], ['#d7fff9',1.25,-4,1,-3],
  ]) {
    const light = new THREE.DirectionalLight(color,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }

  let pointerX=0, pointerY=0, last=0, size=0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  button.addEventListener('pointermove', event => {
    const rect = button.getBoundingClientRect();
    pointerX = (event.clientX-rect.left)/rect.width-.5;
    pointerY = (event.clientY-rect.top)/rect.height-.5;
  });
  button.addEventListener('pointerleave', () => { pointerX=pointerY=0; });

  function frame(now) {
    requestAnimationFrame(frame);
    const state = store.get();
    const home = state.scene === 'home';
    if (!panel.hidden && (!home || (!button.disabled && ['idle','error'].includes(state.coach.status)))) edit(false);
    if (now-last < (home ? 24 : 80)) return;
    const dt = Math.min(.1, (now-last)/1000);
    last = now;
    const width = home ? Math.min(720, Math.ceil(button.clientWidth * Math.max(devicePixelRatio,2))) : 112;
    if (size !== width) { size=width; renderer.setSize(width,width,false); }
    const t = reduce.matches ? 0 : now/1000;
    const speaking = state.coach.status === 'speaking' || !!state.instruction;
    const listening = state.userSpeech.interim;
    const waiting = state.coach.status === 'connecting';
    const blend = 1-Math.exp(-dt*6);
    const blink = Math.min(1,Math.abs(t%4.35-3.68)*10,Math.abs(t%9.1-4)*11);
    eyes.forEach((eye,i) => {
      const wink = i === 1 && !speaking && !listening ? Math.min(1,Math.abs(t%12-7)*6) : 1;
      eye.scale.y = Math.max(.09,Math.min(blink,wink));
    });
    mouth.visible = speaking;
    smile.visible = !speaking;
    mouth.scale.y = .04 + .064*Math.abs(Math.sin(t*14));
    head.rotation.x += ((listening ? -.06 : .046) + .34*pointerY + (speaking ? .045*Math.sin(8*t) : .033*Math.sin(t*1.8))-head.rotation.x)*blend;
    head.rotation.y += (.49*pointerX + (waiting ? .38*Math.sin(t*4) : .15*Math.sin(t*1.25))-head.rotation.y)*blend;
    head.rotation.z += ((listening ? -.19 : .052*Math.sin(t*1.8))-head.rotation.z)*blend;
    head.position.y = .065*Math.sin(t*2) + (speaking ? .02*Math.sin(t*9) : 0);
    head.position.z += ((listening ? .36 : 0)-head.position.z)*blend;
    sprout.rotation.z = .12*Math.sin(t*2.7);
    head.scale.setScalar(sprout.visible ? .91 : 1);
    renderer.render(scene,camera);
    preview.clearRect(0,0,112,112);
    preview.drawImage(canvas,0,0,112,112);
  }
  requestAnimationFrame(frame);
}
