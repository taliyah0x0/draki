// Bunny Focus — 3D plush bunny (Three.js, fur-shell shading)
// createBunny(canvas, three) returns a small API the app uses to drive moods and animations.

const FUR_VS = /* glsl */ `
attribute float aLayer;
uniform float uLen;
uniform float uTime;
varying vec2 vUv;
varying float vL;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vL = aLayer;
  vec3 p = position + normal * uLen * aLayer;
  p.y -= uLen * 0.45 * aLayer * aLayer;                       // a little gravity on the tips
  p.x += sin(uTime * 1.7 + position.y * 4.0) * uLen * 0.06 * aLayer * aLayer;  // soft sway
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FUR_FS = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uTip;
uniform vec2 uDensity;
uniform float uScary;
uniform float uFade;
varying vec2 vUv;
varying float vL;
varying vec3 vN;
varying vec3 vV;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec2 g = vUv * uDensity;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = h21(id), h2 = h21(id + 17.31);
  f -= (vec2(h, h2) - 0.5) * 0.45;
  if (vL > 0.001) {
    float len = mix(0.55, 1.0, h);
    if (vL > len) discard;
    float r = 0.62 * (1.0 - pow(vL / len, 1.3)) + 0.06;
    if (length(f) > r) discard;
  }
  vec3 n = normalize(vN), v = normalize(vV);
  vec3 l = normalize(vec3(0.35, 0.85, 0.55));
  float diff = 0.8 + 0.25 * max(dot(n, l), 0.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.2);
  float ao = mix(0.78, 1.06, pow(vL, 0.7));
  float varr = 0.95 + 0.1 * h2;
  vec3 base = mix(uColor, uTip, vL * 0.6);
  base = mix(base, vec3(0.05, 0.002, 0.012), uScary * 0.95);
  vec3 col = base * diff * ao * varr;
  col += rim * vL * mix(vec3(1.0, 0.92, 1.0) * 0.22, vec3(0.9, 0.02, 0.05) * 0.35, uScary);
  col *= uFade;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createBunny(canvas, T) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture;
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 60);

  scene.add(new T.HemisphereLight(0xffffff, 0xffbaff, 0.7));
  const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(3, 6, 7); scene.add(key);
  const redLight = new T.PointLight(0xff1030, 0, 12); redLight.position.set(0, 2.2, 3.2); scene.add(redLight);

  const shared = { uScary: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 } };
  const SHELLS = 26;

  function furMat(color, tip, du, dv, len) {
    return new T.ShaderMaterial({
      uniforms: {
        uColor: { value: new T.Color(color) }, uTip: { value: new T.Color(tip) },
        uDensity: { value: new T.Vector2(du, dv) }, uLen: { value: len },
        uScary: shared.uScary, uTime: shared.uTime, uFade: shared.uFade,
      },
      vertexShader: FUR_VS, fragmentShader: FUR_FS,
    });
  }
  function fur(color, tip, { du = 150, dv = 75, len = 0.08, seg = 40 } = {}) {
    const geo = new T.SphereGeometry(1, seg, Math.round(seg * 0.75));
    const layers = new Float32Array(SHELLS);
    for (let i = 0; i < SHELLS; i++) layers[i] = i / (SHELLS - 1);
    geo.setAttribute("aLayer", new T.InstancedBufferAttribute(layers, 1));
    const m = new T.InstancedMesh(geo, furMat(color, tip, du, dv, len), SHELLS);
    const I = new T.Matrix4();
    for (let i = 0; i < SHELLS; i++) m.setMatrixAt(i, I);
    m.frustumCulled = false;
    return m;
  }

  const PINK = 0xffbaff, PINK_TIP = 0xffd2f6, PAD = 0xc463b8, PAD_TIP = 0xd781cc, BLUE = 0x4a38ff, BLUE_TIP = 0x8578ff;
  const gloss = (c, rough = 0.12) => new T.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
  const black = gloss(0x0b0610);
  const eyeMat = gloss(0x0b0610, 0.08); eyeMat.emissive = new T.Color(0xff0018); eyeMat.emissiveIntensity = 0;
  const ringMat = gloss(0x4b3df5, 0.2); ringMat.emissive = new T.Color(0xff2040); ringMat.emissiveIntensity = 0;
  const red = gloss(0xe41b2a, 0.18);

  /* ---------- build ---------- */
  const root = new T.Group(); scene.add(root);
  const bunny = new T.Group(); root.add(bunny);

  // soft floor shadow
  {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, "rgba(120,20,110,0.35)"); gr.addColorStop(1, "rgba(120,20,110,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const sh = new T.Mesh(new T.PlaneGeometry(3.6, 2.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.01, 0.25); root.add(sh);
  }

  const body = fur(PINK, PINK_TIP, { du: 300, dv: 150, len: 0.075 });
  body.scale.set(0.92, 0.88, 0.85); body.position.set(0, 1.0, 0); bunny.add(body);
  const tail = fur(PINK, PINK_TIP, { du: 60, dv: 30, len: 0.12, seg: 24 });
  tail.scale.setScalar(0.28); tail.position.set(0, 0.65, -0.9); bunny.add(tail);

  // feet with pads and claws
  function foot(side) {
    const g = new T.Group(); g.position.set(0.6 * side, 0.36, 0.55); g.rotation.y = -0.18 * side;
    const f = fur(PINK, PINK_TIP, { du: 170, dv: 85, len: 0.08 }); f.scale.set(0.42, 0.36, 0.5); g.add(f);
    const big = fur(PAD, PAD_TIP, { du: 50, dv: 25, len: 0.03, seg: 24 }); big.scale.set(0.2, 0.16, 0.05); big.position.set(0, -0.06, 0.52); g.add(big);
    [[-0.17, 0.13], [0, 0.18], [0.17, 0.13]].forEach(([x, y]) => {
      const t = fur(PAD, PAD_TIP, { du: 26, dv: 13, len: 0.03, seg: 16 }); t.scale.set(0.075, 0.075, 0.035); t.position.set(x, y, 0.47); g.add(t);
    });
    [[-0.17, 0.3, 0.33], [0, 0.35, 0.3], [0.17, 0.3, 0.33]].forEach(([x, y, z]) => {
      const c = new T.Mesh(new T.CapsuleGeometry(0.035, 0.07, 4, 10), black); c.position.set(x, y, z); c.rotation.x = -0.5; g.add(c);
    });
    bunny.add(g); return g;
  }
  foot(-1); foot(1);

  // arms (pivot at shoulder). side -1 = viewer's left
  function arm(side, padsFront) {
    const pv = new T.Group(); pv.position.set(0.74 * side, 1.5, 0.18);
    const a = fur(PINK, PINK_TIP, { du: 160, dv: 80, len: 0.075 }); a.scale.set(0.3, 0.5, 0.3); a.position.y = -0.42; pv.add(a);
    if (padsFront) {
      const big = fur(PAD, PAD_TIP, { du: 44, dv: 22, len: 0.03, seg: 24 }); big.scale.set(0.15, 0.13, 0.04); big.position.set(0, -0.62, 0.27); pv.add(big);
      [[-0.12, -0.8], [0, -0.85], [0.12, -0.8]].forEach(([x, y]) => {
        const t = fur(PAD, PAD_TIP, { du: 22, dv: 11, len: 0.025, seg: 16 }); t.scale.set(0.06, 0.06, 0.03); t.position.set(x, y, 0.23); pv.add(t);
      });
    }
    [[-0.12, -0.9], [0, -0.95], [0.12, -0.9]].forEach(([x, y]) => {
      const c = new T.Mesh(new T.CapsuleGeometry(0.03, 0.06, 4, 10), black); c.position.set(x, y, 0.1); c.rotation.x = 0.5; pv.add(c);
    });
    bunny.add(pv); return pv;
  }
  const armWave = arm(-1, true); armWave.rotation.z = -2.55;
  const armRest = arm(1, false); armRest.rotation.z = 0.45;

  // head
  const head = new T.Group(); head.position.set(0, 2.18, 0.08); bunny.add(head);
  const HR = [0.92, 0.84, 0.82];
  const headFur = fur(PINK, PINK_TIP, { du: 290, dv: 145, len: 0.06 }); headFur.scale.set(...HR); head.add(headFur);
  const zOn = (x, y) => HR[2] * Math.sqrt(Math.max(0, 1 - (x / HR[0]) ** 2 - (y / HR[1]) ** 2));

  function ear(side) {
    const pv = new T.Group(); pv.position.set(0.36 * side, 0.64, -0.08);
    const e = fur(PINK, PINK_TIP, { du: 110, dv: 110, len: 0.065 }); e.scale.set(0.25, 0.68, 0.13); e.position.y = 0.6; pv.add(e);
    const inner = fur(BLUE, BLUE_TIP, { du: 80, dv: 110, len: 0.035 }); inner.scale.set(0.14, 0.5, 0.05); inner.position.set(0, 0.62, 0.1); pv.add(inner);
    head.add(pv); return pv;
  }
  const earUp = ear(-1), earFlop = ear(1);
  const EAR_UP = { x: -0.08, z: 0.16 }, EAR_FLOP = { x: 0.5, z: -2.05 };

  // eyes
  const eyes = [];
  [-1, 1].forEach((s) => {
    const x = 0.3 * s, y = 0.1, z = zOn(x, y) + 0.045;
    const g = new T.Group(); g.position.set(x, y, z);
    const ring = new T.Mesh(new T.TorusGeometry(0.088, 0.026, 12, 32), ringMat); ring.position.z = -0.012; g.add(ring);
    const ball = new T.Mesh(new T.SphereGeometry(0.078, 24, 16), eyeMat); g.add(ball);
    g.lookAt(x * 2.2, y * 1.5, 3); head.add(g); eyes.push(g);
  });
  const nose = new T.Mesh(new T.SphereGeometry(1, 24, 16), black); nose.scale.set(0.12, 0.085, 0.075);
  nose.position.set(0, -0.04, zOn(0, -0.04) + 0.05); head.add(nose);

  // mouths (stitched)
  function mouth(kind) {
    const g = new T.Group(); const pts = []; const N = 11;
    const shape = {
      smile: (u) => [u * 0.3, -0.2 - 0.11 * (1 - u * u)],
      frown: (u) => [u * 0.22, -0.34 + 0.08 * (1 - u * u)],
      scary: (u) => [u * 0.42, -0.15 - 0.22 * (1 - u * u)],
      flat: (u) => [u * 0.18, -0.27],
    }[kind];
    for (let i = 0; i < N; i++) { const [x, y] = shape(i / (N - 1) * 2 - 1); pts.push(new T.Vector3(x, y, zOn(x, y) + 0.055)); }
    const curve = new T.CatmullRomCurve3(pts);
    g.add(new T.Mesh(new T.TubeGeometry(curve, 48, kind === "scary" ? 0.055 : 0.042, 12), red));
    const stitchAt = kind === "scary" ? [0.06, 0.2, 0.35, 0.5, 0.65, 0.8, 0.94] : kind === "smile" ? [0.08, 0.36, 0.64, 0.92] : [0.15, 0.5, 0.85];
    stitchAt.forEach((t, i) => {
      const p = curve.getPoint(t);
      const c = new T.Mesh(new T.CapsuleGeometry(kind === "scary" ? 0.028 : 0.024, kind === "scary" ? 0.15 : 0.11, 4, 8), black);
      c.position.set(p.x, p.y, p.z + 0.02); c.rotation.z = (i % 2 ? 0.25 : -0.2); c.rotation.x = -0.3; g.add(c);
    });
    g.visible = false; head.add(g); return g;
  }
  const mouths = { smile: mouth("smile"), frown: mouth("frown"), scary: mouth("scary"), flat: mouth("flat") };
  // open "O" for eating / surprise
  mouths.open = new T.Group();
  { const o = new T.Mesh(new T.TorusGeometry(0.075, 0.032, 10, 28), red); o.scale.y = 1.2; o.position.set(0, -0.25, zOn(0, -0.25) + 0.05); mouths.open.add(o);
    const inner = new T.Mesh(new T.CircleGeometry(0.06, 20), new T.MeshBasicMaterial({ color: 0x2a0410 })); inner.scale.y = 1.2; inner.position.copy(o.position); inner.position.z -= 0.01; mouths.open.add(inner);
    mouths.open.visible = false; head.add(mouths.open); }

  // accessories
  const glasses = new T.Group();
  { const frame = gloss(0x3a1240, 0.25);
    [-1, 1].forEach((s) => { const r = new T.Mesh(new T.TorusGeometry(0.15, 0.022, 10, 36), frame); r.position.set(0.3 * s, 0.1, zOn(0.3, 0.1) + 0.11); glasses.add(r); });
    const br = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.3, 8), frame); br.rotation.z = Math.PI / 2; br.position.set(0, 0.14, zOn(0, 0.14) + 0.1); glasses.add(br);
    glasses.visible = false; head.add(glasses); }
  const bow = new T.Group();
  { const m = gloss(0x4b3df5, 0.3);
    [-1, 1].forEach((s) => { const c = new T.Mesh(new T.ConeGeometry(0.13, 0.26, 18), m); c.rotation.z = s * Math.PI / 2; c.position.x = 0.13 * s; bow.add(c); });
    bow.add(new T.Mesh(new T.SphereGeometry(0.07, 16, 12), m));
    bow.position.set(-0.42, 0.62, 0.32); bow.rotation.z = 0.3; bow.visible = false; head.add(bow); }
  const cap = new T.Group();
  { const m = gloss(0x1a0a20, 0.35);
    const top = new T.Mesh(new T.BoxGeometry(0.95, 0.05, 0.95), m); top.position.y = 0.16; cap.add(top);
    const band = new T.Mesh(new T.CylinderGeometry(0.36, 0.4, 0.2, 24), m); cap.add(band);
    const tas = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.32, 6), gloss(0xffd23f, 0.3)); tas.position.set(0.42, 0.02, 0.2); cap.add(tas);
    cap.position.set(0.05, 0.78, -0.02); cap.rotation.set(-0.12, 0.3, -0.12); cap.visible = false; head.add(cap); }

  // carrot for feeding
  const carrot = new T.Group();
  { const c = new T.Mesh(new T.ConeGeometry(0.11, 0.5, 18), gloss(0xff8a2a, 0.35)); c.rotation.z = Math.PI; carrot.add(c);
    const lm = gloss(0x4fb34a, 0.4);
    [-0.35, 0, 0.35].forEach((r) => { const l = new T.Mesh(new T.ConeGeometry(0.04, 0.22, 8), lm); l.position.y = 0.33; l.rotation.z = r; carrot.add(l); });
    carrot.visible = false; scene.add(carrot); }

  /* ---------- state + animation ---------- */
  const st = {
    mood: "smile", scary: 0, scaryTarget: 0, sleeping: false, studying: false, sad: 0, sadTarget: 0,
    hopT: -1, waveT: 0, blinkT: 2, blink: 0, yaw: 0, yawTarget: 0, eatT: -1, onEaten: null,
    stageScale: 1, shake: 0, tickle: 0, wiggleT: 0,
  };
  function setMouth(k) { for (const m in mouths) mouths[m].visible = m === k; }
  setMouth("smile");

  let W = 1, H = 1;
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    placeCamera();
  }
  // Two framings: the whole bunny, and "face mode" (study time) where its face fills the phone.
  const camFace = { v: 0, target: 0 };
  function placeCamera() {
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    const halfH0 = Math.max(2.15, 1.75 / camera.aspect) * 1.06;
    const full = { y: 1.95, look: 1.9, z: halfH0 / tanH };
    const s = st.stageScale, hy = 2.18 * s;
    // face plane sits around the eyes; frame ~eye-to-chin with cheeks reaching the edges
    const halfW = (camera.aspect < 1 ? 0.58 : 0.9) * s, halfH = Math.max(halfW / camera.aspect, 0.6 * s);
    const face = { y: hy - 0.05 * s, look: hy - 0.05 * s, z: 0.08 * s + 0.72 * s + halfH / tanH };
    const k = camFace.v * camFace.v * (3 - 2 * camFace.v); // smoothstep
    const y = full.y + (face.y - full.y) * k, look = full.look + (face.look - full.look) * k, z = full.z + (face.z - full.z) * k;
    camera.position.set(0, y, z); camera.lookAt(0, look, 0);
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  const clock = T.Timer ? null : new T.Clock(); const timer = T.Timer ? new T.Timer() : null; let elapsed = 0;
  let running = true, lowPower = false, acc = 0;
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    let dt; if (timer) { timer.update(); dt = Math.min(timer.getDelta(), 0.05); } else dt = Math.min(clock.getDelta(), 0.05); elapsed += dt; const t = elapsed;
    if (lowPower) { acc += dt; if (acc < 1 / 24) return; dt = acc; acc = 0; } else acc = 0;
    shared.uTime.value = t;
    st.scary += (st.scaryTarget - st.scary) * Math.min(1, dt * 6);
    st.sad += (st.sadTarget - st.sad) * Math.min(1, dt * 3);
    shared.uScary.value = st.scary;
    eyeMat.emissiveIntensity = st.scary * 2.2; eyeMat.color.setHex(st.scary > 0.5 ? 0x8a0010 : 0x0b0610); ringMat.emissiveIntensity = st.scary * 1.2; ringMat.color.setHex(st.scary > 0.5 ? 0x300006 : 0x4b3df5);
    redLight.intensity = st.scary * 14;
    renderer.toneMappingExposure = 1.0 - st.scary * 0.25;

    // breathing + idle
    const br = st.sleeping ? 0.025 : 0.014, sp = st.sleeping ? 1.2 : 2.1;
    body.scale.set(1.0 + Math.sin(t * sp) * br * 0.5, 0.95 + Math.sin(t * sp) * br, 0.9);
    head.rotation.z = Math.sin(t * 0.8) * 0.05 * (1 - st.scary) + (st.sleeping ? 0.18 : 0) + Math.sin(t * 9) * st.tickle * 0.08;
    head.rotation.x = (st.studying ? 0.12 : 0) + st.sad * 0.18 + (st.sleeping ? 0.15 : 0) - st.scary * 0.1;
    head.position.y = 2.18 + Math.sin(t * sp) * 0.012;

    // ears
    const tw = Math.max(0, Math.sin(t * 0.7) - 0.93) * 6;
    earUp.rotation.z = EAR_UP.z + st.sad * 0.9 + tw * 0.15 - st.scary * 0.4 + Math.sin(t * 10) * st.tickle * 0.1;
    earUp.rotation.x = EAR_UP.x + st.sad * 0.6 + (st.sleeping ? 0.5 : 0) - st.scary * 0.3;
    earFlop.rotation.z = EAR_FLOP.z + Math.sin(t * 1.3) * 0.06 - st.sad * 0.25 + st.scary * 1.6;
    earFlop.rotation.x = EAR_FLOP.x + st.scary * -0.3;

    // arms: wave / scary claws up / tickle flail
    st.waveT = Math.max(0, st.waveT - dt);
    const wave = st.waveT > 0 ? Math.sin(t * 12) * 0.35 : Math.sin(t * 1.4) * 0.06;
    armWave.rotation.z = (st.sleeping ? -0.5 : -2.55 + wave) * (1 - st.scary) + -2.9 * st.scary;
    armRest.rotation.z = (st.studying ? 0.9 : 0.45) * (1 - st.scary) + 2.9 * st.scary + Math.sin(t * 11) * st.tickle * 0.4;
    armWave.rotation.x = st.scary * -0.4; armRest.rotation.x = st.scary * -0.4;
    // face mode: paws down out of the frame (scary claws still come up)
    if (camFace.v > 0) { const f = camFace.v * (1 - st.scary); armWave.rotation.z += (-0.3 - armWave.rotation.z) * f; armRest.rotation.z += (0.3 - armRest.rotation.z) * f; }

    // blink
    st.blinkT -= dt;
    if (st.blinkT <= 0) { st.blink = 0.14; st.blinkT = 2.5 + Math.random() * 3.5; }
    st.blink = Math.max(0, st.blink - dt);
    const closed = st.sleeping || st.blink > 0 || st.mood === "happyEyes";
    eyes.forEach((e) => { e.scale.y = closed ? 0.12 : 1 + st.scary * 0.25; e.scale.x = 1 + st.scary * 0.15; });

    // hop
    let hopY = 0;
    if (st.hopT >= 0) { st.hopT += dt; const p = st.hopT / 0.55; hopY = p < 1 ? Math.sin(p * Math.PI) * 0.45 : 0; if (p >= 1) st.hopT = -1; }
    st.wiggleT = Math.max(0, st.wiggleT - dt);
    bunny.position.y = hopY;
    // yaw (drag) and shakes
    st.yaw += (st.yawTarget - st.yaw) * Math.min(1, dt * 8);
    bunny.rotation.y = st.yaw + Math.sin(t * 0.5) * 0.08 + Math.sin(t * 20) * st.wiggleT * 0.15;
    const shake = st.scary * 0.05 + st.shake;
    st.shake = Math.max(0, st.shake - dt * 0.2);
    root.position.x = (Math.random() - 0.5) * shake; root.position.z = (Math.random() - 0.5) * shake;
    root.scale.setScalar(st.stageScale * (1 + st.scary * 0.08));

    // eating
    if (st.eatT >= 0) {
      st.eatT += dt; const p = Math.min(1, st.eatT / 1.1);
      const target = new T.Vector3(); mouths.smile.getWorldPosition(target); head.localToWorld(target.set(0, -0.25, 0.85));
      const start = new T.Vector3(2.4, 3.4, 1.5);
      carrot.visible = true; carrot.position.lerpVectors(start, target, Math.min(1, p * 1.25));
      carrot.rotation.set(0, 0, 1.2 - p * 0.6); carrot.scale.setScalar(p < 0.8 ? st.stageScale : st.stageScale * Math.max(0.01, (1 - p) * 5));
      setMouth(p > 0.55 && p < 0.98 ? (Math.floor(t * 10) % 2 ? "open" : "flat") : st.mood === "happyEyes" ? "smile" : moodMouth());
      if (st.eatT > 1.3) { st.eatT = -1; carrot.visible = false; setMouth(moodMouth()); st.hopT = 0; st.onEaten && st.onEaten(); }
    }
    if (camFace.v !== camFace.target) {
      camFace.v += Math.sign(camFace.target - camFace.v) * Math.min(Math.abs(camFace.target - camFace.v), dt * 1.6);
    }
    placeCamera();
    renderer.render(scene, camera);
  }
  function moodMouth() { return st.scary > 0.5 || st.scaryTarget ? "scary" : st.sleeping ? "flat" : st.mood === "sad" || st.mood === "hungry" ? "frown" : st.mood === "sleepy" ? "flat" : "smile"; }
  requestAnimationFrame(frame);

  // tap / drag
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function hitBunny(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hp = new T.Vector3(); head.getWorldPosition(hp);
    const bp = new T.Vector3(); body.getWorldPosition(bp);
    const s = st.stageScale;
    if (ray.ray.intersectsSphere(new T.Sphere(hp, 0.95 * s))) return "head";
    if (ray.ray.intersectsSphere(new T.Sphere(bp, 1.05 * s))) return "body";
    return null;
  }

  return {
    hitBunny,
    setMood(m) { st.mood = m; st.sadTarget = m === "sad" || m === "hungry" ? 1 : 0; if (st.eatT < 0) setMouth(moodMouth()); },
    setScary(on) { st.scaryTarget = on ? 1 : 0; setMouth(moodMouth()); if (on) st.shake = 0.08; setTimeout(() => setMouth(moodMouth()), 50); },
    setSleeping(b) { st.sleeping = b; setMouth(moodMouth()); },
    setFace(b) {
      camFace.target = b ? 1 : 0;
      // the face covers the whole screen in fur, so draw it at a slightly lower resolution
      renderer.setPixelRatio(b ? Math.min(window.devicePixelRatio || 1, 1.3) : Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(W, H, false);
    },
    setStudying(b) { st.studying = b; glasses.visible = b; },
    setStage(level) {
      st.stageScale = level >= 5 ? 1 : level >= 3 ? 0.93 : 0.85;
      bow.visible = level >= 3; cap.visible = level >= 8;
    },
    hop() { st.hopT = 0; },
    wave() { st.waveT = 1.6; },
    wiggle() { st.wiggleT = 0.6; },
    feed(cb) { st.eatT = 0; st.onEaten = cb; },
    setTickle(v) { st.tickle = v; },
    drag(dx) { st.yawTarget = Math.max(-1.3, Math.min(1.3, dx * 0.012)); },
    release() { st.yawTarget = 0; },
    setLowPower(b) { lowPower = !!b; },
    pause(b) { if (b) { running = false; } else if (!running) { running = true; if (timer) timer.update(); else clock.getDelta(); requestAnimationFrame(frame); } },
    headScreenPos() {
      const p = new T.Vector3(); head.getWorldPosition(p); p.y += 0.9 * st.stageScale; p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H };
    },
  };
}
