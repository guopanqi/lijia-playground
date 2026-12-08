import { ZONES } from './config.js';

const M = 96;

function buildSilhouette() {
  const W = 300;
  const H = 600;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const ell = (x, y, rx, ry) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  const lim = (pts, w) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(...pts[0]);
    pts.slice(1).forEach(q => g.lineTo(...q));
    g.stroke();
  };

  ell(150, 55, 26, 32);
  lim([[150, 80], [150, 105]], 26);

  g.beginPath();
  g.moveTo(98, 118);
  g.quadraticCurveTo(150, 100, 202, 118);
  g.lineTo(190, 260);
  g.quadraticCurveTo(150, 285, 110, 260);
  g.closePath();
  g.fill();

  g.beginPath();
  g.moveTo(110, 255);
  g.lineTo(190, 255);
  g.lineTo(196, 310);
  g.lineTo(104, 310);
  g.fill();

  lim([[100, 125], [72, 200], [62, 280]], 22);
  lim([[200, 125], [228, 200], [238, 280]], 22);
  lim([[122, 300], [116, 420], [114, 540]], 32);
  lim([[178, 300], [184, 420], [186, 540]], 32);
  ell(112, 560, 16, 9);
  ell(188, 560, 16, 9);

  return { data: g.getImageData(0, 0, W, H).data, W, H };
}

const GLSL_COMMON = `
float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 nz(vec3 q){return vec3(vn(q)-.5,vn(q+7.3)-.5,vn(q+13.1)-.5)*2.;}
mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}`;

export function createParticleScene({ canvas, tagEls }) {
  const THREE = window.THREE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.z = 6.2;

  const root = new THREE.Group();
  scene.add(root);

  const { data: img, W, H } = buildSilhouette();

  // Five-organ Circular Qi Loop (一气周流):
  // Dantian (肾) -> Left ascent (肝) -> Crown/Chest (心) -> Right descent (肺) -> Middle pivot (脾胃) -> Dantian
  const pathA = Array.from({ length: M }, () => new THREE.Vector3());
  {
    const pts = [
      [0, -0.08, 0.04],
      [-0.25, 0.36, 0.05],
      [-0.17, 0.74, 0.06],
      [0, 1.12, 0.04],
      [0.22, 0.62, 0.06],
      [0.20, 0.24, 0.05],
      [0, -0.08, 0.04],
    ];
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true, 'centripetal');
    const spaced = curve.getSpacedPoints(M);
    for (let i = 0; i < M; i++) pathA[i].copy(spaced[i]);
  }

  const U = {
    uTime: { value: 0 },
    uFlowTime: { value: 0 },
    uPR: { value: 1 },
    uPulse: { value: 0 },
    uZPos: { value: ZONES.map(z => new THREE.Vector3(...z.pos)) },
    uZVal: { value: [0.5, 0.5, 0.5, 0.5, 0.5] }, // [heart, liver, spleen, kidney, lung]
    uPA: { value: pathA },
  };

  const blend = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  // =========================================================================
  // Layer 1: Ambient Human Silhouette Particles (five-organ physics)
  // =========================================================================
  const NA = innerWidth < 700 ? 7500 : 12500;
  const home = new Float32Array(NA * 3);
  const seed = new Float32Array(NA * 2);
  const size = new Float32Array(NA);

  for (let n = 0; n < NA;) {
    const x = (Math.random() * W) | 0;
    const y = (Math.random() * H) | 0;
    if (img[(y * W + x) * 4 + 3] < 128) continue;
    const dx = (x - 150) / 65;
    const dy = (y - 215) / 95;
    const core = Math.exp(-(dx * dx + dy * dy));
    if (Math.random() > 0.26 + core) continue;
    home[n * 3] = ((x - 150) / H) * 3.6;
    home[n * 3 + 1] = ((300 - y) / H) * 3.6;
    home[n * 3 + 2] = (Math.random() - 0.5) * 0.34;
    seed[n * 2] = Math.random();
    seed[n * 2 + 1] = Math.random();
    size[n] = 0.55 + Math.random() * 1.15 + core * 0.7;
    n++;
  }

  const ga = new THREE.BufferGeometry();
  ga.setAttribute('position', new THREE.BufferAttribute(home, 3));
  ga.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
  ga.setAttribute('psize', new THREE.BufferAttribute(size, 1));

  const amb = new THREE.Points(ga, new THREE.ShaderMaterial({
    uniforms: U,
    ...blend,
    vertexShader: `
    attribute vec2 seed; attribute float psize;
    uniform float uTime, uFlowTime, uPR, uPulse;
    uniform vec3 uZPos[5];
    uniform float uZVal[5];
    varying float vA, vHot, vWeak, vWave, vReveal, vHeartRing, vStagnant, vLungCool;
    ${GLSL_COMMON}
    void main() {
      vec3 p = position;
      float heart = uZVal[0], liver = uZVal[1], spleen = uZVal[2], kidney = uZVal[3], lung = uZVal[4];
      float avg = (heart + liver + spleen + kidney + lung) * 0.2;

      float heartHot  = clamp((heart  - 0.6) / 0.4, 0., 1.);
      float heartWeak = clamp((0.4 - heart)  / 0.4, 0., 1.);
      float liverHot  = clamp((liver  - 0.6) / 0.4, 0., 1.);
      float liverWeak = clamp((0.4 - liver)  / 0.4, 0., 1.);
      float spleenHot = clamp((spleen - 0.6) / 0.4, 0., 1.);
      float spleenWeak= clamp((0.4 - spleen) / 0.4, 0., 1.);
      float kidneyHot = clamp((kidney - 0.6) / 0.4, 0., 1.);
      float kidneyWeak= clamp((0.4 - kidney) / 0.4, 0., 1.);
      float lungHot   = clamp((lung   - 0.6) / 0.4, 0., 1.);
      float lungWeak  = clamp((0.4 - lung)   / 0.4, 0., 1.);
      float disconnect = heartHot * kidneyWeak; // 心肾不交

      float dHeart  = distance(position, uZPos[0]);
      float dLiver  = distance(position, uZPos[1]);
      float dSpleen = distance(position, uZPos[2]);
      float dKidney = distance(position, uZPos[3]);
      float dLung   = distance(position, uZPos[4]);

      float wHeart  = exp(-dHeart * dHeart * 9.0);
      float wLiver  = exp(-dLiver * dLiver * 8.5);
      float wSpleen = exp(-dSpleen * dSpleen * 9.5);
      float wKidney = exp(-dKidney * dKidney * 7.0);
      float wLung   = exp(-dLung * dLung * 8.5);

      float hot = max(max(wHeart * heartHot, wLiver * liverHot),
                  max(max(wSpleen * spleenHot, wKidney * kidneyHot), wLung * lungHot));
      float weak = max(max(wHeart * heartWeak, wLiver * liverWeak),
                   max(max(wSpleen * spleenWeak, wKidney * kidneyWeak), wLung * lungWeak));
      weak = max(weak, clamp((0.4 - avg) / 0.4, 0., 1.) * 0.8);

      // 1. Heart: rhythmic pulse ring + upward ember lift
      float beatFreq = mix(1.4, 4.4, heartHot) * (1.0 - heartWeak * 0.45);
      float beatPhase = fract(uTime * beatFreq * 0.35);
      float ringR = beatPhase * 0.95;
      float heartRing = exp(-pow((dHeart - ringR) * 8.5, 2.0)) * (1.0 - beatPhase) * (0.25 + heartHot * 1.1) * (1.0 - heartWeak * 0.7);
      p += normalize(position - uZPos[0] + vec3(0.0001)) * heartRing * (0.018 + heartHot * 0.045);
      p.y += wHeart * heartHot * fract(uTime * 0.55 + seed.x) * 0.28;

      // 2. Lung: chest breathing expansion/contraction + reverse upward surge when lungHot + outer wei-qi thinning when lungWeak
      float chestMask = exp(-pow((position.y - 0.60) * 2.5, 2.0));
      float breathRate = mix(1.1, 2.5, lungHot) * (1.0 - lungWeak * 0.35);
      float breathAmp = (0.022 * (1.0 - lungWeak * 0.65)) * (1.0 + lungHot * 0.4);
      p.x += sign(position.x) * chestMask * sin(uTime * breathRate) * breathAmp;
      p.y += wLung * lungHot * fract(uTime * 0.65 + seed.x) * 0.24; // 肺气上逆

      // 3. Liver: left-side high-turbulence diagonal surge (横逆冲中/上冲头目)
      float lTurb = wLiver * liverHot;
      vec3 lShake = nz(p * 3.8 + vec3(-uTime * 1.8, -uTime * 2.4, seed.x * 6.0));
      p += lShake * lTurb * 0.085;
      p.x += lTurb * (0.09 + spleenWeak * 0.12) * sin(uTime * 3.2 + seed.x * 12.0) * 0.5 + lTurb * 0.06;
      p.y += lTurb * fract(uTime * 0.7 + seed.x) * 0.24;

      // 4. Spleen: hot -> sticky vortex knot; weak -> sagging middle qi
      float sKnot = wSpleen * spleenHot;
      vec2 spRel = p.xy - uZPos[2].xy;
      p.xy = uZPos[2].xy + mix(spRel, rot2(sKnot * (1.8 + sin(uTime * 1.4) * 0.4)) * spRel * (1.0 - sKnot * 0.22), sKnot);
      p.y -= wSpleen * spleenWeak * 0.14;

      // 5. Kidney: weak -> hollow lower body & upward floating center of gravity
      float lowerMask = smoothstep(0.25, -0.75, position.y);
      p.y += kidneyWeak * (1.0 - lowerMask) * 0.05;
      p.y -= wKidney * kidneyHot * 0.06;

      // Base organic drift
      float t = uFlowTime * (1.0 + hot * 0.7);
      vec3 off = nz(p * 1.7 + vec3(0.0, -t * 0.35, 0.0));
      p += off * (0.011 + hot * 0.032) * (1.0 + seed.x * 1.3);

      // Breath wave
      float wy = mix(-1.8, 1.8, fract(uFlowTime * (0.12 - spleenWeak * 0.05)));
      float wave = exp(-pow((position.y - wy) * 2.2, 2.0)) * clamp(avg * 1.4, 0.15, 1.0) * (1.0 - disconnect * 0.65) * (1.0 - lungWeak * 0.35);

      // Scan reveal wave
      float revealY = mix(-1.9, 1.9, 1.0 - uPulse);
      float reveal = uPulse > 0.001 ? exp(-pow((position.y - revealY) * 3.2, 2.0)) * sin(uPulse * 3.14159) : 0.0;
      p.xy += normalize(position.xy + vec2(0.0001)) * reveal * 0.06;

      // Density: waist severance + lower hollow + outer wei-qi thinning when lungWeak
      float waistGap = exp(-pow((position.y - 0.12) * 4.5, 2.0)) * disconnect;
      float lowerFade = lowerMask * kidneyWeak * 0.65;
      float outerEdge = smoothstep(0.18, 0.55, abs(position.x));
      float weiFade = outerEdge * lungWeak * 0.55;
      float densCut = 1.0 - weak * 0.45 - lowerFade - waistGap * 0.65 - weiFade;
      float dens = step(seed.y, clamp(densCut, 0.12, 1.0));

      float tw = 0.62 + 0.38 * sin(uTime * (2.0 + hot * 3.5) + seed.x * 40.0);
      vHot = hot;
      vWeak = max(weak, max(lowerMask * kidneyWeak * 0.75, outerEdge * lungWeak * 0.55));
      vWave = wave;
      vReveal = reveal;
      vHeartRing = heartRing;
      vStagnant = sKnot;
      vLungCool = wLung * (1.0 - lungHot) * (1.0 - lungWeak) * 0.45;

      vA = dens * tw * (0.50 + wave * 0.8 + hot * 1.05 + heartRing * 1.1 + reveal * 1.4) * (1.0 - weak * 0.30 - waistGap * 0.55);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = psize * uPR * (1.0 + wave * 0.75 + hot * 0.95 + sKnot * 0.65 + heartRing * 0.7 + reveal * 1.2) * (5.0 / -mv.z) * 1.6;
      gl_Position = projectionMatrix * mv;
    }`,
    fragmentShader: `
    varying float vA, vHot, vWeak, vWave, vReveal, vHeartRing, vStagnant, vLungCool;
    void main() {
      vec2 c = gl_PointCoord - .5; float r = length(c); if (r > .5) discard;
      float a = smoothstep(.5, 0., r);
      vec3 baseCol = mix(vec3(.78,.88,.96), vec3(.98,.86,.62), .45 + vWave*.4);
      baseCol = mix(baseCol, vec3(.88,.95,.98), vLungCool);
      vec3 col = mix(baseCol, vec3(.48,.66,.86), vWeak*.8);
      col = mix(col, vec3(.98,.62,.18), clamp(vStagnant*1.1, 0., 1.));
      col = mix(col, vec3(1.0,.24,.14), clamp(vHot*1.25 + vHeartRing*0.65, 0., 1.));
      col = mix(col, vec3(1.0,.92,.68), clamp(vReveal, 0., 1.));
      gl_FragColor = vec4(col, a*a*vA);
    }`,
  }));
  root.add(amb);

  // =========================================================================
  // Layer 2: Circular Meridian Flow (一气周流 — 左肝升、上心火、右肺降、下肾水、中脾胃)
  // =========================================================================
  const NF = innerWidth < 700 ? 1800 : 3200;
  {
    const sd = new Float32Array(NF * 3);
    for (let i = 0; i < NF; i++) {
      sd[i * 3] = Math.random();
      sd[i * 3 + 1] = Math.random();
      sd[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NF * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(sd, 3));

    const flow = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U,
      ...blend,
      vertexShader: `
      attribute vec3 seed;
      uniform float uTime, uFlowTime, uPR;
      uniform vec3 uPA[${M}], uZPos[5];
      uniform float uZVal[5];
      varying float vA, vHot, vWeak, vStagnant;
      ${GLSL_COMMON}
      void main() {
        float heart = uZVal[0], liver = uZVal[1], spleen = uZVal[2], kidney = uZVal[3], lung = uZVal[4];
        float avg = (heart + liver + spleen + kidney + lung) * 0.2;

        float heartHot  = clamp((heart  - 0.6) / 0.4, 0., 1.);
        float liverHot  = clamp((liver  - 0.6) / 0.4, 0., 1.);
        float liverWeak = clamp((0.4 - liver)  / 0.4, 0., 1.);
        float spleenHot = clamp((spleen - 0.6) / 0.4, 0., 1.);
        float spleenWeak= clamp((0.4 - spleen) / 0.4, 0., 1.);
        float kidneyWeak= clamp((0.4 - kidney) / 0.4, 0., 1.);
        float lungHot   = clamp((lung   - 0.6) / 0.4, 0., 1.);
        float lungWeak  = clamp((0.4 - lung)   / 0.4, 0., 1.);
        float disconnect = heartHot * kidneyWeak; // 心肾不交

        float baseSpeed = 0.078 * (1.0 - spleenWeak * 0.58) * (1.0 + liverHot * 0.45);
        float rawPh = fract(seed.x + uFlowTime * baseSpeed * (0.82 + seed.y * 0.35));

        // Bottleneck warping around spleen (ph ~ 0.78) when spleenHot
        float jamDist = sin((rawPh - 0.78) * 6.28318);
        float ph = fract(rawPh - spleenHot * 0.055 * jamDist);

        float f = ph * ${M}.;
        int i0 = int(floor(f));
        int i1 = (i0 + 1 >= ${M}) ? 0 : i0 + 1;
        vec3 c = mix(uPA[i0], uPA[i1], fract(f));

        // Loop regions:
        // 0.04..0.44 = left ascent (肝), 0.38..0.60 = crown/heart (心),
        // 0.56..0.76 = upper-right descent (肺), 0.70..0.90 = mid-right/abdomen (脾胃), 0.88..0.12 = bottom (肾)
        float onLeft   = smoothstep(0.02, 0.14, ph) * (1.0 - smoothstep(0.36, 0.48, ph));
        float onTop    = smoothstep(0.34, 0.46, ph) * (1.0 - smoothstep(0.56, 0.66, ph));
        float onLung   = smoothstep(0.52, 0.62, ph) * (1.0 - smoothstep(0.74, 0.84, ph));
        float onSpleen = smoothstep(0.68, 0.78, ph) * (1.0 - smoothstep(0.86, 0.95, ph));
        float onBot    = 1.0 - smoothstep(0.06, 0.18, ph) + smoothstep(0.84, 0.96, ph);

        float w = 0.016 + seed.z * seed.z * (0.065 + clamp((0.4 - avg)/0.4, 0., 1.) * 0.18);
        vec3 turb = nz(vec3(seed.xy * 45.0, uFlowTime * (0.35 + liverHot * 0.8 + lungHot * 0.6) + seed.z * 9.0));
        vec3 p = c + turb * w * (1.0 + onLeft * liverHot * 2.4 + onLung * lungHot * 2.0);

        // Liver fire: left ascent breaks off track, surges diagonally right & up (横逆冲中/上冲)
        float woodAttack = onLeft * liverHot;
        p.x += woodAttack * (0.14 + spleenWeak * 0.22) * (0.4 + seed.z * 0.8);
        p.y += woodAttack * 0.18 * seed.y;

        // Lung heat (肺失肃降 / 肺气上逆): right-side descending particles stall & surge back upward!
        float lungRebel = onLung * lungHot;
        p.y += lungRebel * (0.16 + fract(uTime * 0.7 + seed.x) * 0.30);
        p.x += lungRebel * sin(uTime * 4.0 + seed.x * 18.0) * 0.06;

        // Spleen heat: middle congestion eddy
        float midJam = onSpleen * spleenHot;
        vec2 jRel = p.xy - uZPos[2].xy;
        p.xy = mix(p.xy, uZPos[2].xy + rot2(uTime * 1.6 + seed.x * 6.28) * jRel * 0.75, midJam * 0.65);

        // Spleen weak: ascending flow sags downward
        p.y -= (onLeft + onTop) * spleenWeak * 0.20;

        // Heart fire: upper particles flare upward
        float fireEscape = onTop * heartHot * step(0.45, seed.z);
        p.y += fireEscape * (0.18 + fract(uTime * 0.6 + seed.x) * 0.34);
        p.x += fireEscape * sin(uTime * 3.0 + seed.x * 20.0) * 0.08;

        // Heart-Kidney disconnect: break the loop across the waist
        float waistZone = exp(-pow((p.y - 0.14) * 5.0, 2.0));
        float sever = waistZone * disconnect;

        float hot = 0.0;
        for (int i = 0; i < 5; i++) {
          float d = distance(p, uZPos[i]);
          hot = max(hot, exp(-d * d * 7.5) * clamp((uZVal[i] - 0.6) / 0.4, 0.0, 1.0));
        }

        float legFade = 1.0
          - onLeft * liverWeak * 0.7
          - onLung * lungWeak * 0.72      // lung qi deficiency thins right descent
          - onSpleen * (heartHot * 0.35 + lungHot * 0.45) // failed descent starves lower return
          - onBot * kidneyWeak * 0.72
          - sever * 0.92;

        vHot = max(hot, fireEscape * 0.9 + woodAttack * 0.75 + lungRebel * 0.85);
        vWeak = max(clamp((0.4 - avg) / 0.4, 0.0, 1.0), max(onBot * kidneyWeak * 0.85, onLung * lungWeak * 0.8));
        vStagnant = midJam;

        vA = clamp(legFade, 0.0, 1.0) * (0.45 + 0.55 * seed.y) * (1.0 - vWeak * 0.45) * (0.85 + vHot * 0.65);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (1.15 + seed.y * 2.0 + vHot * 1.1 + midJam * 1.0) * uPR * (5.0 / -mv.z) * 1.48;
        gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader: `
      varying float vA, vHot, vWeak, vStagnant;
      void main() {
        vec2 c = gl_PointCoord - .5; float r = length(c); if (r > .5) discard;
        float a = smoothstep(.5, 0., r);
        vec3 col = mix(vec3(.96,.84,.54), vec3(.52,.78,.98), vWeak*.78);
        col = mix(col, vec3(.98,.64,.20), clamp(vStagnant*0.95, 0., 1.));
        col = mix(col, vec3(1.0,.28,.16), clamp(vHot*1.2, 0., 1.));
        gl_FragColor = vec4(col*1.18, a*vA);
      }`,
    }));
    flow.frustumCulled = false;
    root.add(flow);
  }

  // =========================================================================
  // Layer 3: Signature Organ Accents (Heart Embers / Liver Jets / Lung Reverse / Dantian)
  // =========================================================================
  const NS = innerWidth < 700 ? 440 : 720;
  {
    const sd = new Float32Array(NS * 4);
    for (let i = 0; i < NS; i++) {
      sd[i * 4] = Math.random();
      sd[i * 4 + 1] = Math.random();
      sd[i * 4 + 2] = Math.random();
      sd[i * 4 + 3] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(sd, 4));

    const sparks = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: U,
      ...blend,
      vertexShader: `
      attribute vec4 seed;
      uniform float uTime, uPR;
      uniform vec3 uZPos[5];
      uniform float uZVal[5];
      varying float vA;
      varying vec3 vCol;
      void main() {
        float heart = uZVal[0], liver = uZVal[1], spleen = uZVal[2], kidney = uZVal[3], lung = uZVal[4];
        float heartHot  = clamp((heart - 0.6) / 0.4, 0., 1.);
        float liverHot  = clamp((liver - 0.6) / 0.4, 0., 1.);
        float spleenWeak= clamp((0.4 - spleen) / 0.4, 0., 1.);
        float lungHot   = clamp((lung  - 0.6) / 0.4, 0., 1.);
        float kidneyOk  = clamp((kidney - 0.35) / 0.3, 0., 1.) * (1.0 - clamp((kidney - 0.72) / 0.28, 0., 1.));

        vec3 p = vec3(0.0);
        float alpha = 0.0;
        vec3 col = vec3(1.0, 0.85, 0.5);

        if (seed.y < 0.27) {
          // Heart rising embers (心火浮炎)
          float t = fract(seed.x + uTime * (0.35 + heartHot * 0.45));
          float ang = seed.z * 6.28318;
          float rad = (0.04 + t * 0.22) * (0.6 + seed.w * 0.6);
          p = uZPos[0] + vec3(cos(ang) * rad, t * 0.75, sin(ang) * rad * 0.5);
          alpha = heartHot * sin(t * 3.14159) * 0.95;
          col = mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.22, 0.14), t);
        } else if (seed.y < 0.54) {
          // Liver cross-surge jets (肝火横逆)
          float t = fract(seed.x + uTime * (0.55 + liverHot * 0.65));
          vec3 dir = normalize(vec3(0.75 + spleenWeak * 0.6, 0.65 - spleenWeak * 0.35, (seed.z - 0.5) * 0.3));
          float spread = (seed.z - 0.5) * 0.18;
          p = uZPos[1] + dir * t * (0.48 + liverHot * 0.26) + vec3(0.0, spread, spread * 0.5);
          alpha = liverHot * sin(t * 3.14159) * 0.9;
          col = vec3(1.0, 0.32, 0.18);
        } else if (seed.y < 0.78) {
          // Lung reverse-surge sparks (肺热气逆：从右胸反冲咽喉)
          float t = fract(seed.x + uTime * (0.45 + lungHot * 0.55));
          vec3 dir = normalize(vec3(-0.35, 0.92, (seed.z - 0.5) * 0.25));
          float spread = (seed.z - 0.5) * 0.14;
          p = uZPos[4] + dir * t * (0.42 + lungHot * 0.22) + vec3(spread, 0.0, spread * 0.5);
          alpha = lungHot * sin(t * 3.14159) * 0.9;
          col = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.34, 0.20), t);
        } else {
          // Dantian golden anchor (肾精充沛)
          float ang = seed.x * 6.28318 + uTime * (0.45 + seed.w * 0.3);
          float rad = 0.04 + seed.z * 0.18;
          p = uZPos[3] + vec3(cos(ang) * rad, sin(ang * 1.5) * rad * 0.55, sin(ang) * rad * 0.4);
          alpha = kidneyOk * (0.35 + 0.45 * sin(uTime * 1.6 + seed.x * 12.0));
          col = vec3(0.98, 0.84, 0.52);
        }

        vA = alpha;
        vCol = col;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (1.4 + seed.w * 2.2) * uPR * (5.0 / -mv.z) * 1.4;
        gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader: `
      varying float vA;
      varying vec3 vCol;
      void main() {
        vec2 c = gl_PointCoord - .5; float r = length(c); if (r > .5) discard;
        float a = smoothstep(.5, 0., r);
        gl_FragColor = vec4(vCol, a * a * vA);
      }`,
    }));
    sparks.frustumCulled = false;
    root.add(sparks);
  }

  let vals = [50, 50, 50, 50, 50];
  let targetVals = [50, 50, 50, 50, 50];
  let pulse = 0;

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.z = Math.max(6.2, 6.2 * (0.62 / (w / h)));
    camera.updateProjectionMatrix();
    U.uPR.value = renderer.getPixelRatio() * (h / 900 + 0.4);
  }
  addEventListener('resize', resize);
  resize();

  let drag = false;
  let lx = 0;
  let tr = 0;
  let ry = 0;

  addEventListener('pointerdown', e => {
    if (!e.target.closest('#dock') && !e.target.closest('#tongueSheet') && !e.target.closest('#head')) {
      drag = true;
      lx = e.clientX;
    }
  });
  addEventListener('pointerup', () => { drag = false; });
  addEventListener('pointermove', e => {
    if (drag) {
      tr += (e.clientX - lx) * 0.01;
      lx = e.clientX;
    }
  });

  const clock = new THREE.Clock();
  const lerp = (a, b, k) => a + (b - a) * k;
  const tmp = new THREE.Vector3();

  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const k = 1 - Math.exp(-dt * 4);
    U.uTime.value += dt;

    if (pulse > 0) {
      pulse = Math.max(0, pulse - dt * 0.85);
      U.uPulse.value = pulse;
    }

    let avg = 0;
    for (let i = 0; i < 5; i++) {
      vals[i] = lerp(vals[i], targetVals[i], k);
      U.uZVal.value[i] = vals[i] / 100;
      avg += vals[i];
    }

    const spleenFactor = 0.55 + (vals[2] / 100) * 0.9;
    U.uFlowTime.value += dt * (0.5 + (avg / 500) * 0.55) * spleenFactor;
    ry = lerp(ry, tr + Math.sin(U.uTime.value * 0.35) * 0.22, 0.06);
    root.rotation.y = ry;
    root.updateMatrixWorld();

    const w = innerWidth;
    const h = innerHeight;
    tagEls.forEach(t => {
      if (t.el.dataset.show !== '1') {
        t.el.style.opacity = 0;
        return;
      }
      tmp.copy(t.v);
      root.localToWorld(tmp);
      tmp.project(camera);
      const x = ((tmp.x + 1) / 2) * w;
      const y = ((1 - tmp.y) / 2) * h;
      t.el.style.top = `${y - 10}px`;
      if (t.side === 'r') {
        t.el.style.left = `${x}px`;
        t.el.style.right = '';
      } else {
        t.el.style.right = `${w - x}px`;
        t.el.style.left = '';
      }
      t.el.style.opacity = 1;
    });

    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  loop();

  return {
    setTargets(arr) {
      targetVals = [...arr];
    },
    triggerReveal() {
      pulse = 1.0;
      U.uPulse.value = 1.0;
    },
  };
}
