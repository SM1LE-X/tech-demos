import { THREE_RUNTIME_MARKER } from "./sandbox";

export interface ShowcaseScene {
  id: string;
  key: "1" | "2" | "3" | "4";
  title: string;
  shortTitle: string;
  prompt: string;
  refinementSuggestions: string[];
  primaryHtml: string;
  baselineHtml: string;
}

const NEON_RAIN_ALLEY_PRIMARY = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Neon Rain Alley — Grok 5 Scene Forge</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #05070c; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);
  scene.fog = new THREE.FogExp2(0x060912, 0.044);

  var INIT_POS = new THREE.Vector3(0.35, 2.25, 11.4);
  var INIT_TARGET = new THREE.Vector3(0, 2.35, -6.5);

  var camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.copy(INIT_POS);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INIT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4;
  controls.maxDistance = 24;
  controls.update();

  // Soft radial bloom halo texture generator for additive glow sprites
  function makeGlowTexture(innerHex, midHex) {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    var ctx = c.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0.0, innerHex);
    g.addColorStop(0.35, midHex);
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function addHalo(x, y, z, scaleX, scaleY, innerHex, midHex, opacity) {
    var mat = new THREE.SpriteMaterial({
      map: makeGlowTexture(innerHex, midHex),
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scaleX, scaleY, 1);
    scene.add(sp);
    return sp;
  }

  // Wet reflective asphalt shader with specular neon reflections + raindrop ripple rings
  var roadUniforms = {
    uTime: { value: 0 },
    uAmber: { value: new THREE.Color(0xff9b26) },
    uCyan: { value: new THREE.Color(0x22d3ee) },
    uMagenta: { value: new THREE.Color(0xff4d6d) },
    uFlicker: { value: 1.0 }
  };

  var roadMat = new THREE.ShaderMaterial({
    uniforms: roadUniforms,
    vertexShader: [
      "varying vec2 vUv;",
      "varying vec3 vWorldPos;",
      "void main() {",
      "  vUv = uv;",
      "  vec4 wp = modelMatrix * vec4(position, 1.0);",
      "  vWorldPos = wp.xyz;",
      "  gl_Position = projectionMatrix * viewMatrix * wp;",
      "}"
    ].join("\\n"),
    fragmentShader: [
      "uniform float uTime;",
      "uniform vec3 uAmber;",
      "uniform vec3 uCyan;",
      "uniform vec3 uMagenta;",
      "uniform float uFlicker;",
      "varying vec2 vUv;",
      "varying vec3 vWorldPos;",
      "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }",
      "float noise(vec2 p) {",
      "  vec2 i = floor(p); vec2 f = fract(p);",
      "  f = f * f * (3.0 - 2.0 * f);",
      "  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);",
      "}",
      "float ripple(vec2 p, float t) {",
      "  vec2 cell = floor(p); vec2 f = fract(p) - 0.5;",
      "  float rnd = hash(cell);",
      "  float phase = fract(t * 0.95 + rnd);",
      "  float d = length(f);",
      "  return smoothstep(0.045, 0.0, abs(d - phase * 0.44)) * (1.0 - phase);",
      "}",
      "void main() {",
      "  vec2 p = vWorldPos.xz;",
      "  float grain = noise(p * 14.0) * 0.03;",
      "  float n = noise(p * 0.65) * 0.62 + noise(p * 2.2) * 0.38;",
      "  float puddle = smoothstep(0.40, 0.66, n);",
      "  float rip = ripple(p * 1.45, uTime) + ripple(p * 2.3 + 3.7, uTime * 1.18) * 0.65;",
      "  vec3 base = vec3(0.022, 0.026, 0.038) + grain;",
      "  float amberPool = exp(-length((p - vec2(-2.2, -3.2)) * vec2(0.42, 0.14)));",
      "  float cyanPool = exp(-length((p - vec2(2.3, -7.8)) * vec2(0.36, 0.13)));",
      "  float lampPool1 = exp(-length((p - vec2(-3.2, 1.8)) * vec2(0.48, 0.25)));",
      "  float lampPool2 = exp(-length((p - vec2(3.2, -13.0)) * vec2(0.45, 0.22)));",
      "  float farGlow = exp(-length((p - vec2(0.0, -18.5)) * vec2(0.22, 0.085)));",
      "  vec3 refl = uAmber * (amberPool * (0.9 + 0.35 * uFlicker) + lampPool1 * 0.55)",
      "            + uCyan * (cyanPool * 1.05 + lampPool2 * 0.55)",
      "            + uMagenta * farGlow * 0.72;",
      "  vec3 col = base + refl * (0.26 + puddle * 1.15) + vec3(0.78, 0.88, 1.0) * rip * puddle * 0.20;",
      "  float lane = smoothstep(0.075, 0.0, abs(p.x)) * step(0.46, fract(p.y * 0.35));",
      "  col += vec3(0.16, 0.14, 0.11) * lane * (1.0 - puddle * 0.55);",
      "  float curbEdge = smoothstep(0.18, 0.0, abs(abs(p.x) - 3.15));",
      "  col += vec3(0.12, 0.14, 0.18) * curbEdge * 0.45;",
      "  float fog = 1.0 - exp(-0.0016 * vWorldPos.z * vWorldPos.z);",
      "  col = mix(col, vec3(0.024, 0.035, 0.068), clamp(fog, 0.0, 0.92));",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\\n")
  });

  var road = new THREE.Mesh(new THREE.PlaneGeometry(14, 56), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -12;
  scene.add(road);

  // Sidewalks & curb grates
  var curbMat = new THREE.MeshStandardMaterial({ color: 0x151923, roughness: 0.65, metalness: 0.22 });
  [-4.4, 4.4].forEach(function (x) {
    var walk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 56), curbMat);
    walk.position.set(x, 0.12, -12);
    scene.add(walk);
  });

  // Recessed dark cast-iron manhole grate in foreground for rising steam
  var grate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.015, 20),
    new THREE.MeshStandardMaterial({ color: 0x0e1117, metalness: 0.25, roughness: 0.92 })
  );
  grate.position.set(-1.35, 0.008, 3.2);
  scene.add(grate);

  // Procedural neon kanji sign texture
  function makeNeonTexture(lines, fg, glow) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 512;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#080a10";
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 10;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 28;
    ctx.strokeRect(18, 18, 220, 476);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 68px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach(function (ch, idx) {
      ctx.fillText(ch, 128, 96 + idx * 82);
    });
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Richer alley architecture: recessed storefronts, awnings, AC units, drainpipes, glowing windows
  var bldgMat = new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.82, metalness: 0.25 });
  var trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2331, roughness: 0.55, metalness: 0.55 });
  var awningMat = new THREE.MeshStandardMaterial({ color: 0x1f1418, roughness: 0.7, metalness: 0.2 });
  var acMat = new THREE.MeshStandardMaterial({ color: 0x252c3b, roughness: 0.6, metalness: 0.45 });
  var winAmber = new THREE.MeshBasicMaterial({ color: 0xffb85c });
  var winCool = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  var shopWarm = new THREE.MeshBasicMaterial({ color: 0xffa73b });

  for (var i = 0; i < 8; i++) {
    var z = 6 - i * 5.2;
    [-1, 1].forEach(function (side) {
      var h = 9.5 + ((i * 7 + (side > 0 ? 3 : 1)) % 7);
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.6), bldgMat);
      mesh.position.set(side * 6.8, h / 2, z);
      scene.add(mesh);

      // Recessed ground-floor storefront bay + angled awning
      if (i < 6) {
        var shopGlass = new THREE.Mesh(
          new THREE.PlaneGeometry(2.6, 1.85),
          (i + (side > 0 ? 1 : 0)) % 2 === 0 ? shopWarm : winCool
        );
        shopGlass.position.set(side * 4.68, 1.25, z);
        shopGlass.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        scene.add(shopGlass);

        var awning = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 3.1), awningMat);
        awning.position.set(side * 4.25, 2.38, z);
        awning.rotation.z = side * 0.28;
        scene.add(awning);
      }

      // Vertical drainpipe & AC condenser box
      var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 8), trimMat);
      pipe.position.set(side * 4.62, h / 2, z + 2.15);
      scene.add(pipe);

      if (i % 2 === 0) {
        var ac = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.45, 0.72), acMat);
        ac.position.set(side * 4.44, 3.6 + (i % 3) * 1.4, z - 1.2);
        scene.add(ac);
      }

      // Fire escape ledges & apartment windows
      for (var f = 1; f < Math.floor(h / 2.5); f++) {
        var ledge = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 4.1), trimMat);
        ledge.position.set(side * 4.52, f * 2.5 + 0.4, z);
        scene.add(ledge);

        if ((i + f + (side > 0 ? 1 : 0)) % 3 === 0) {
          var win = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.18), (i + f) % 2 === 0 ? winAmber : winCool);
          win.position.set(side * 4.68, f * 2.5 + 1.05, z + ((f % 2) * 1.1 - 0.55));
          win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          scene.add(win);
        }
      }
    });
  }

  // Twin alley streetlamps with soft volumetric light cones
  function addStreetLamp(x, z, colorHex, glowInner, glowMid) {
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.8, 10), trimMat);
    pole.position.set(x, 2.9, z);
    scene.add(pole);
    var arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.07), trimMat);
    var dir = x < 0 ? 1 : -1;
    arm.position.set(x + dir * 0.5, 5.75, z);
    scene.add(arm);
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), new THREE.MeshBasicMaterial({ color: colorHex }));
    bulb.position.set(x + dir * 0.98, 5.65, z);
    scene.add(bulb);
    addHalo(x + dir * 0.98, 5.65, z, 2.6, 2.6, glowInner, glowMid, 0.72);

    var coneGeo = new THREE.ConeGeometry(2.4, 5.7, 24, 1, true);
    coneGeo.translate(0, -2.85, 0);
    var coneMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.075,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    var cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(x + dir * 0.98, 5.65, z);
    scene.add(cone);
  }
  addStreetLamp(-4.05, 1.8, 0xffb347, "rgba(255,220,150,0.95)", "rgba(255,150,38,0.35)");
  addStreetLamp(4.05, -13.0, 0x38bdf8, "rgba(180,245,255,0.95)", "rgba(34,211,238,0.35)");

  // Hero flickering vertical amber neon sign (left) + multi-layer bloom halo
  var sign1Tex = makeNeonTexture(["夜", "光", "酒", "場", "05"], "#ffbe55", "#ff7a00");
  var sign1Mat = new THREE.MeshBasicMaterial({ map: sign1Tex, side: THREE.DoubleSide });
  var sign1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 1.5), [sign1Mat, sign1Mat, trimMat, trimMat, trimMat, trimMat]);
  sign1.position.set(-3.75, 4.7, -3.5);
  scene.add(sign1);
  var halo1 = addHalo(-3.55, 4.7, -3.5, 4.2, 6.8, "rgba(255,210,120,0.85)", "rgba(255,130,20,0.28)", 0.65);

  // Hero cyan vertical neon sign (right, deeper in alley) + bloom halo
  var sign2Tex = makeNeonTexture(["電", "脳", "工", "房", "X"], "#67e8f9", "#06b6d4");
  var sign2Mat = new THREE.MeshBasicMaterial({ map: sign2Tex, side: THREE.DoubleSide });
  var sign2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 1.35), [sign2Mat, sign2Mat, trimMat, trimMat, trimMat, trimMat]);
  sign2.position.set(3.75, 5.1, -8.2);
  scene.add(sign2);
  addHalo(3.55, 5.1, -8.2, 4.0, 6.4, "rgba(165,243,252,0.85)", "rgba(6,182,212,0.28)", 0.6);

  // Distant crimson-amber neon arch beacon + bloom halo
  var arch = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xff5a6e }));
  arch.position.set(0, 5.6, -18.5);
  scene.add(arch);
  addHalo(0, 5.6, -18.5, 9.5, 3.6, "rgba(255,120,140,0.8)", "rgba(255,60,90,0.24)", 0.58);

  // Overhead catenary cables + glowing hanging alley lanterns
  var cableMat = new THREE.LineBasicMaterial({ color: 0x262e40 });
  var lanternMat = new THREE.MeshBasicMaterial({ color: 0xff8c42 });
  for (var c = 0; c < 6; c++) {
    var cz = 2.5 - c * 4.2;
    var pts = [];
    for (var s = 0; s <= 12; s++) {
      var t = s / 12;
      var x = -4.6 + t * 9.2;
      var sag = Math.sin(t * Math.PI) * (0.65 + (c % 3) * 0.24);
      pts.push(new THREE.Vector3(x, 6.8 + (c % 2) * 0.7 - sag, cz));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
    if (c % 2 === 0) {
      var lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), lanternMat);
      lantern.position.set(0, 6.8 + (c % 2) * 0.7 - (0.65 + (c % 3) * 0.24) - 0.18, cz);
      scene.add(lantern);
      addHalo(lantern.position.x, lantern.position.y, lantern.position.z, 1.5, 1.5, "rgba(255,190,110,0.7)", "rgba(255,110,30,0.18)", 0.45);
    }
  }

  // Rising manhole steam sprites
  var steamTex = makeGlowTexture("rgba(180,205,235,0.26)", "rgba(120,150,190,0.08)");
  var steamParticles = [];
  for (var st = 0; st < 18; st++) {
    var sm = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.35, depthWrite: false });
    var sp = new THREE.Sprite(sm);
    var phase = st / 18;
    sp.position.set(-1.35 + (Math.random() - 0.5) * 0.5, 0.2 + phase * 3.4, 3.2 + (Math.random() - 0.5) * 0.5);
    sp.scale.set(1.2 + phase * 1.8, 1.2 + phase * 1.8, 1);
    scene.add(sp);
    steamParticles.push({ sprite: sp, phase: phase, driftX: (Math.random() - 0.5) * 0.3 });
  }

  // Lighting
  scene.add(new THREE.AmbientLight(0x1b2438, 1.35));
  var amberLight = new THREE.PointLight(0xff9b26, 32, 22, 1.45);
  amberLight.position.set(-2.6, 4.4, -3.5);
  scene.add(amberLight);

  var cyanLight = new THREE.PointLight(0x22d3ee, 28, 24, 1.45);
  cyanLight.position.set(2.6, 4.8, -8.2);
  scene.add(cyanLight);

  var farLight = new THREE.PointLight(0xff4d6d, 22, 28, 1.45);
  farLight.position.set(0, 4.5, -18.5);
  scene.add(farLight);

  // Slanted falling rain streaks
  var rainCount = 1050;
  var rainPos = new Float32Array(rainCount * 6);
  var rainSpeed = new Float32Array(rainCount);
  for (var r = 0; r < rainCount; r++) {
    var rx = (Math.random() - 0.5) * 14;
    var ry = Math.random() * 14;
    var rz = Math.random() * 34 - 22;
    rainSpeed[r] = 15 + Math.random() * 9;
    rainPos[r * 6] = rx; rainPos[r * 6 + 1] = ry; rainPos[r * 6 + 2] = rz;
    rainPos[r * 6 + 3] = rx + 0.08; rainPos[r * 6 + 4] = ry - 0.68; rainPos[r * 6 + 5] = rz;
  }
  var rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  var rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9fc4e6, transparent: true, opacity: 0.36 }));
  scene.add(rainLines);

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer,
    timeScale: 1.0,
    initialCameraPos: INIT_POS.clone(),
    initialTarget: INIT_TARGET.clone(),
    resetCamera: function () {
      camera.position.copy(INIT_POS);
      controls.target.copy(INIT_TARGET);
      controls.update();
    }
  };

  var lastNow = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    var now = performance.now();
    var rawDt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    var ctrlScale = (window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0;
    var dt = rawDt * (window.__GROK_SCENE__.timeScale || 1.0) * ctrlScale;
    roadUniforms.uTime.value += dt;
    var t = roadUniforms.uTime.value;

    // Organic neon sign flicker
    var flick = 0.88 + 0.12 * Math.sin(t * 23.0) * Math.sin(t * 7.3);
    if (Math.sin(t * 3.1) > 0.96) flick *= 0.45;
    roadUniforms.uFlicker.value = flick;
    amberLight.intensity = 26 + flick * 9;
    halo1.material.opacity = 0.48 + flick * 0.22;

    // Update rain streaks
    var pos = rainGeo.attributes.position.array;
    for (var i = 0; i < rainCount; i++) {
      var dy = rainSpeed[i] * dt;
      pos[i * 6 + 1] -= dy;
      pos[i * 6 + 4] -= dy;
      if (pos[i * 6 + 1] < 0) {
        var ny = 13.5 + Math.random() * 2;
        pos[i * 6 + 1] = ny;
        pos[i * 6 + 4] = ny - 0.68;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Rising manhole steam
    steamParticles.forEach(function (item) {
      item.phase = (item.phase + dt * 0.24) % 1.0;
      item.sprite.position.y = 0.15 + item.phase * 3.6;
      item.sprite.position.x = -1.35 + item.driftX * item.phase * 2.2 + Math.sin(t + item.phase * 4.0) * 0.15;
      var sc = 0.9 + item.phase * 2.3;
      item.sprite.scale.set(sc, sc, 1);
      item.sprite.material.opacity = Math.sin(item.phase * Math.PI) * 0.32;
    });

    camera.position.x += Math.sin(t * 0.45) * 0.002 * ctrlScale;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
</script>
</body>
</html>`;

const NEON_RAIN_ALLEY_BASELINE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Neon Rain Alley (Baseline)</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#08090d;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x08090d);
  scene.fog = new THREE.Fog(0x08090d, 6, 32);

  var INIT_POS = new THREE.Vector3(0, 2.5, 11);
  var INIT_TARGET = new THREE.Vector3(0, 2, -5);
  var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(INIT_POS);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INIT_TARGET);

  var ground = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 40),
    new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.45 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -10;
  scene.add(ground);

  var boxMat = new THREE.MeshStandardMaterial({ color: 0x1a1e28 });
  for (var i = 0; i < 6; i++) {
    [-5.5, 5.5].forEach(function (x) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8, 4), boxMat);
      b.position.set(x, 4, 4 - i * 5);
      scene.add(b);
    });
  }
  var signA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 1.1), new THREE.MeshBasicMaterial({ color: 0xffaa33 }));
  signA.position.set(-3.7, 4.2, -3);
  scene.add(signA);
  var signB = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 1.1), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  signB.position.set(3.7, 4.5, -8);
  scene.add(signB);

  scene.add(new THREE.AmbientLight(0x334455, 1.2));
  var l1 = new THREE.PointLight(0xffaa33, 12, 16);
  l1.position.set(-2.5, 4, -3);
  scene.add(l1);
  var l2 = new THREE.PointLight(0x22d3ee, 12, 16);
  l2.position.set(2.5, 4, -8);
  scene.add(l2);

  var pts = [];
  for (var r = 0; r < 220; r++) pts.push((Math.random() - 0.5) * 10, Math.random() * 10, Math.random() * 24 - 16);
  var pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x88aacc, size: 0.08 })));

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0,
    resetCamera: function () { camera.position.copy(INIT_POS); controls.target.copy(INIT_TARGET); controls.update(); }
  };

  function animate() {
    requestAnimationFrame(animate);
    var scale = ((window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0) * (window.__GROK_SCENE__.timeScale || 1.0);
    var arr = pGeo.attributes.position.array;
    for (var i = 1; i < arr.length; i += 3) {
      arr[i] -= 0.18 * scale;
      if (arr[i] < 0) arr[i] = 10;
    }
    pGeo.attributes.position.needsUpdate = true;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
</script>
</body>
</html>`;

const NOIR_ROOFTOP_PRIMARY = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Noir Rooftop Shootout — Grok 5 Scene Forge</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#05060a;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.FogExp2(0x070a14, 0.032);

  var INIT_POS = new THREE.Vector3(7.4, 3.25, 8.6);
  var INIT_TARGET = new THREE.Vector3(0, 1.85, -0.5);

  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 180);
  camera.position.copy(INIT_POS);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INIT_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  function makeGlowTex(c0, c1) {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    var ctx = c.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, c0); g.addColorStop(0.4, c1); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Wet gravel rooftop deck with specular sheen
  var deck = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x11151f, roughness: 0.34, metalness: 0.42 })
  );
  deck.position.y = -0.3;
  scene.add(deck);

  // Parapet walls with metal coping
  var wallMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.78, metalness: 0.18 });
  var copingMat = new THREE.MeshStandardMaterial({ color: 0x333c4d, roughness: 0.4, metalness: 0.7 });
  [
    [0, 0.45, -7.8, 18, 0.9, 0.45],
    [0, 0.45, 7.8, 18, 0.9, 0.45],
    [-8.8, 0.45, 0, 0.45, 0.9, 16],
    [8.8, 0.45, 0, 0.45, 0.9, 16]
  ].forEach(function (w) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w[3], w[4], w[5]), wallMat);
    m.position.set(w[0], w[1], w[2]);
    scene.add(m);
    var cap = new THREE.Mesh(new THREE.BoxGeometry(w[3] + 0.08, 0.08, w[5] + 0.08), copingMat);
    cap.position.set(w[0], 0.94, w[2]);
    scene.add(cap);
  });

  // Detailed Manhattan wooden water tower with iron bands, roof cone, cross-braced stilts
  var towerGroup = new THREE.Group();
  var woodMat = new THREE.MeshStandardMaterial({ color: 0x2f241e, roughness: 0.88 });
  var steelMat = new THREE.MeshStandardMaterial({ color: 0x252c3a, roughness: 0.45, metalness: 0.75 });
  var barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.62, 2.9, 20), woodMat);
  barrel.position.y = 4.6;
  towerGroup.add(barrel);
  [3.6, 4.4, 5.2, 5.8].forEach(function (hy) {
    var hoop = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.035, 8, 28), steelMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    towerGroup.add(hoop);
  });
  var roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.78, 1.15, 20), steelMat);
  roofCone.position.y = 6.6;
  towerGroup.add(roofCone);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 3.3, 8), steelMat);
    leg.position.set(p[0] * 1.12, 1.65, p[1] * 1.12);
    towerGroup.add(leg);
  });
  var platform = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 3.4), steelMat);
  platform.position.y = 3.15;
  towerGroup.add(platform);
  towerGroup.position.set(-5.2, 0, -4.4);
  scene.add(towerGroup);

  // Stairwell bulkhead with warm glowing exit doorway
  var bulkhead = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 2.6), wallMat);
  bulkhead.position.set(5.4, 1.2, -4.4);
  scene.add(bulkhead);
  var exitLamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.12), new THREE.MeshBasicMaterial({ color: 0xff9b26 }));
  exitLamp.position.set(5.4, 2.05, -3.05);
  scene.add(exitLamp);
  var exitHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTex("rgba(255,190,90,0.85)", "rgba(255,120,20,0.22)"),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  exitHalo.position.set(5.4, 2.05, -2.95);
  exitHalo.scale.set(2.2, 2.2, 1);
  scene.add(exitHalo);

  // Moody Manhattan skyline silhouettes with lit windows & blinking red aviation beacons
  var skyMat = new THREE.MeshStandardMaterial({ color: 0x0a0d16, roughness: 0.9 });
  var winMat = new THREE.MeshBasicMaterial({ color: 0xe69f38 });
  var beacons = [];
  for (var s = 0; s < 16; s++) {
    var angle = -Math.PI * 0.95 + (s / 15) * Math.PI * 1.15;
    var dist = 26 + (s % 4) * 7;
    var bh = 16 + (s * 5) % 22;
    var bw = 3.6 + (s % 3) * 1.6;
    var b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), skyMat);
    b.position.set(Math.cos(angle) * dist, bh / 2 - 12, Math.sin(angle) * dist - 8);
    scene.add(b);
    for (var wy = 0; wy < 3; wy++) {
      if ((s + wy) % 2 === 0) {
        var strip = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.52, 0.24), winMat);
        strip.position.set(b.position.x, b.position.y + bh * (0.15 + wy * 0.12), b.position.z + bw * 0.52);
        strip.lookAt(0, strip.position.y, 0);
        scene.add(strip);
      }
    }
    if (s % 3 === 0) {
      var spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 3.2, 6), steelMat);
      spire.position.set(b.position.x, b.position.y + bh / 2 + 1.6, b.position.z);
      scene.add(spire);
      var beacon = new THREE.Sprite(new THREE.SpriteMaterial({
        map: makeGlowTex("rgba(255,80,80,0.95)", "rgba(255,20,40,0.28)"),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      beacon.position.set(b.position.x, b.position.y + bh / 2 + 3.2, b.position.z);
      beacon.scale.set(1.6, 1.6, 1);
      scene.add(beacon);
      beacons.push(beacon);
    }
  }

  // Stylized Noir Trench-Coat Silhouette (mid-dive)
  var noirGroup = new THREE.Group();
  var coatMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.65, metalness: 0.3 });
  var torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.38), coatMat);
  torso.position.set(0, 1.45, 0); torso.rotation.z = -0.52; noirGroup.add(torso);
  var coatTail = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.98, 0.14), coatMat);
  coatTail.position.set(-0.56, 1.05, -0.08); coatTail.rotation.z = -0.84; noirGroup.add(coatTail);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), coatMat);
  head.position.set(0.36, 2.02, 0); noirGroup.add(head);
  var armL = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.16), coatMat);
  armL.position.set(0.78, 1.72, 0.22); armL.rotation.z = 0.08; noirGroup.add(armL);
  var armR = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.16), coatMat);
  armR.position.set(0.78, 1.66, -0.22); armR.rotation.z = 0.04; noirGroup.add(armR);
  noirGroup.position.set(-1.6, 0.15, 0.4);
  scene.add(noirGroup);

  // Muzzle flash additive bloom sprite
  var muzzleHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTex("rgba(255,245,190,1.0)", "rgba(255,155,30,0.4)"),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  muzzleHalo.position.set(-0.25, 1.85, 0.4);
  muzzleHalo.scale.set(2.4, 2.4, 1);
  scene.add(muzzleHalo);

  // Slow-mo golden bullet-tracer arcs + expanding shockwave rings
  var trailMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.88 });
  var ringMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  var bullets = [];
  for (var bIdx = 0; bIdx < 5; bIdx++) {
    var g = new THREE.Group();
    var slug = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    slug.rotation.z = -Math.PI / 2;
    g.add(slug);
    for (var k = 0; k < 5; k++) {
      var ring = new THREE.Mesh(new THREE.RingGeometry(0.06 + k * 0.036, 0.095 + k * 0.039, 22), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = -0.22 - k * 0.34;
      g.add(ring);
    }
    var streak = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.062, 2.7, 8), trailMat);
    streak.rotation.z = Math.PI / 2;
    streak.position.x = -1.4;
    g.add(streak);
    g.position.set(0.5 + bIdx * 1.15, 1.55 + (bIdx % 3) * 0.28 - 0.18, 0.4 + (bIdx - 2) * 0.42);
    scene.add(g);
    bullets.push({ mesh: g, baseX: -0.2, speed: 1.35 + (bIdx % 2) * 0.35, offset: bIdx * 1.3, baseY: g.position.y });
  }

  // Dynamic golden spark bursts radiating from muzzle & ricochet
  var sparkCount = 90;
  var sparkPos = new Float32Array(sparkCount * 3);
  var sparkVel = [];
  for (var spIdx = 0; spIdx < sparkCount; spIdx++) {
    sparkPos[spIdx * 3] = -0.25;
    sparkPos[spIdx * 3 + 1] = 1.85;
    sparkPos[spIdx * 3 + 2] = 0.4;
    sparkVel.push({
      x: 1.8 + Math.random() * 5.2,
      y: (Math.random() - 0.4) * 3.0,
      z: (Math.random() - 0.5) * 3.0,
      life: Math.random()
    });
  }
  var sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  var sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    color: 0xffcf5c, size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending
  }));
  scene.add(sparks);

  // Brass shell casings tumbling in slow motion
  var casingGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 8);
  var casingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 });
  var casings = [];
  for (var cIdx = 0; cIdx < 18; cIdx++) {
    var cm = new THREE.Mesh(casingGeo, casingMat);
    cm.position.set(-0.9 + (Math.random() - 0.5) * 1.8, 1.3 + Math.random() * 1.2, 0.4 + (Math.random() - 0.5) * 1.2);
    cm.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    scene.add(cm);
    casings.push(cm);
  }

  // Sweeping multi-layer helicopter volumetric searchlight
  var coneGeo = new THREE.ConeGeometry(4.4, 16, 32, 1, true);
  coneGeo.translate(0, -8, 0);
  var searchCone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
    color: 0x93c5fd, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  searchCone.position.set(0, 12.5, -5);
  scene.add(searchCone);

  var spot = new THREE.SpotLight(0x93c5fd, 95, 36, Math.PI * 0.22, 0.65, 1.3);
  spot.position.set(0, 12.5, -5);
  scene.add(spot, spot.target);

  var muzzleLight = new THREE.PointLight(0xffb020, 48, 18, 1.4);
  muzzleLight.position.set(-0.2, 1.85, 0.4);
  scene.add(muzzleLight);

  // Intermittent storm lightning light
  var lightningLight = new THREE.DirectionalLight(0xc7dfff, 0);
  lightningLight.position.set(-10, 18, -14);
  scene.add(lightningLight);
  scene.add(new THREE.AmbientLight(0x162033, 1.4));

  // Storm rain streaks
  var rainCount = 850;
  var rPos = new Float32Array(rainCount * 6);
  for (var i = 0; i < rainCount; i++) {
    var rx = (Math.random() - 0.5) * 20, ry = Math.random() * 13, rz = (Math.random() - 0.5) * 18;
    rPos[i * 6] = rx; rPos[i * 6 + 1] = ry; rPos[i * 6 + 2] = rz;
    rPos[i * 6 + 3] = rx - 0.14; rPos[i * 6 + 4] = ry - 0.58; rPos[i * 6 + 5] = rz;
  }
  var rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
  scene.add(new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0x93b8dc, transparent: true, opacity: 0.3 })));

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer,
    timeScale: 1.0,
    initialCameraPos: INIT_POS.clone(),
    initialTarget: INIT_TARGET.clone(),
    resetCamera: function () {
      camera.position.copy(INIT_POS);
      controls.target.copy(INIT_TARGET);
      controls.update();
    }
  };

  var lastNow = performance.now();
  var elapsed = 0;
  function animate() {
    requestAnimationFrame(animate);
    var now = performance.now();
    var rawDt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    var ctrlScale = (window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0;
    var dt = rawDt * (window.__GROK_SCENE__.timeScale || 1.0) * ctrlScale;
    elapsed += dt;
    var slowDt = dt * 0.32;

    // Sweep helicopter searchlight
    var sx = Math.sin(elapsed * 0.55) * 5.8;
    var sz = Math.cos(elapsed * 0.38) * 3.8;
    spot.target.position.set(sx, 0, sz);
    searchCone.lookAt(sx, 0, sz);
    searchCone.rotateX(-Math.PI / 2);

    // Intermittent dramatic storm lightning flash
    var bolt = Math.pow(Math.max(0, Math.sin(elapsed * 0.95) * Math.sin(elapsed * 7.4)), 14);
    lightningLight.intensity = bolt * 6.5;

    // Blink skyline aviation beacons
    var blink = Math.sin(elapsed * 2.5) > 0 ? 0.9 : 0.15;
    beacons.forEach(function (bc) { bc.material.opacity = blink; });

    // Move bullet-time tracers along subtle ballistic arc
    bullets.forEach(function (b) {
      var x = ((elapsed * b.speed * 0.34 + b.offset) % 7.5);
      b.mesh.position.x = b.baseX + x;
      b.mesh.position.y = b.baseY + Math.sin(x * 0.42) * 0.12;
      b.mesh.rotation.x += slowDt * 3.2;
    });

    // Update golden sparks
    var sArr = sparkGeo.attributes.position.array;
    for (var sp = 0; sp < sparkCount; sp++) {
      var v = sparkVel[sp];
      v.life += slowDt * 1.4;
      if (v.life > 1.0) {
        v.life = 0;
        sArr[sp * 3] = -0.25; sArr[sp * 3 + 1] = 1.85; sArr[sp * 3 + 2] = 0.4;
      } else {
        sArr[sp * 3] += v.x * slowDt;
        sArr[sp * 3 + 1] += (v.y - v.life * 2.2) * slowDt;
        sArr[sp * 3 + 2] += v.z * slowDt;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;

    casings.forEach(function (cm, idx) {
      cm.rotation.x += slowDt * (2.2 + (idx % 3));
      cm.rotation.y += slowDt * 1.8;
    });

    var flashWave = Math.pow(Math.max(0, Math.sin(elapsed * 2.8)), 10);
    muzzleLight.intensity = 20 + flashWave * 60;
    muzzleHalo.scale.setScalar(1.4 + flashWave * 2.2);
    muzzleHalo.material.opacity = 0.35 + flashWave * 0.65;

    var arr = rGeo.attributes.position.array;
    for (var i = 0; i < rainCount; i++) {
      var fall = 9.5 * slowDt;
      arr[i * 6 + 1] -= fall; arr[i * 6 + 4] -= fall;
      if (arr[i * 6 + 1] < 0) {
        var ny = 12.5 + Math.random() * 2;
        arr[i * 6 + 1] = ny; arr[i * 6 + 4] = ny - 0.58;
      }
    }
    rGeo.attributes.position.needsUpdate = true;

    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
</script>
</body>
</html>`;

const NOIR_ROOFTOP_BASELINE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Noir Rooftop (Baseline)</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#090b10;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090b10);
  var INIT_POS = new THREE.Vector3(8, 4, 9);
  var camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(INIT_POS);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);

  var floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0x20242d }));
  floor.position.y = -0.25;
  scene.add(floor);
  var tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.2, 12), new THREE.MeshStandardMaterial({ color: 0x3b302a }));
  tower.position.set(-4.5, 2.2, -3.5);
  scene.add(tower);
  var bullets = [];
  for (var i = 0; i < 3; i++) {
    var b = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    b.rotation.z = -Math.PI / 2;
    b.position.set(i * 1.5 - 1, 1.6 + i * 0.2, 0);
    scene.add(b);
    bullets.push(b);
  }
  scene.add(new THREE.AmbientLight(0x445566, 1.5));
  var d = new THREE.DirectionalLight(0x99bbff, 1.2);
  d.position.set(4, 10, 4);
  scene.add(d);
  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0,
    resetCamera: function () { camera.position.copy(INIT_POS); controls.target.set(0,0,0); controls.update(); }
  };
  function animate() {
    requestAnimationFrame(animate);
    var scale = ((window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0) * (window.__GROK_SCENE__.timeScale || 1.0);
    bullets.forEach(function (b) { b.position.x += 0.03 * scale; if (b.position.x > 5) b.position.x = -2; });
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
</script>
</body>
</html>`;

const ORBITAL_MONOLITH_PRIMARY = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Brutalist Orbital Monolith — Grok 5 Scene Forge</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#040508;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040508);

  var INIT_POS = new THREE.Vector3(0.4, 2.2, 10.6);
  var INIT_TARGET = new THREE.Vector3(0, 0, 0);

  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.copy(INIT_POS);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 5;
  controls.maxDistance = 22;

  function makeGlowTex(c0, c1) {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    var ctx = c.getContext("2d");
    var g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, c0); g.addColorStop(0.38, c1); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Obsidian Monolith with custom Fresnel & glowing amber core seam shader
  var monoUniforms = { uTime: { value: 0 } };
  var monoMat = new THREE.ShaderMaterial({
    uniforms: monoUniforms,
    vertexShader: [
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "varying vec3 vLocal;",
      "void main() {",
      "  vLocal = position;",
      "  vNormal = normalize(normalMatrix * normal);",
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
      "  vViewPos = -mv.xyz;",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\\n"),
    fragmentShader: [
      "uniform float uTime;",
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "varying vec3 vLocal;",
      "void main() {",
      "  vec3 N = normalize(vNormal);",
      "  vec3 V = normalize(vViewPos);",
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);",
      "  float seam = smoothstep(0.065, 0.0, abs(vLocal.x)) * (0.72 + 0.28 * sin(uTime * 2.4 + vLocal.y * 2.2));",
      "  float strata = smoothstep(0.025, 0.0, abs(fract(vLocal.y * 1.4) - 0.5)) * 0.08;",
      "  float pulse = smoothstep(0.04, 0.0, abs(fract(vLocal.y * 0.65 - uTime * 0.14) - 0.5)) * 0.22;",
      "  vec3 obsidian = vec3(0.032, 0.038, 0.052) + strata;",
      "  vec3 rim = vec3(0.72, 0.84, 1.0) * fresnel * 0.85;",
      "  vec3 amber = vec3(1.0, 0.64, 0.14) * (seam * 1.65 + pulse);",
      "  gl_FragColor = vec4(obsidian + rim + amber, 1.0);",
      "}"
    ].join("\\n")
  });

  var monolith = new THREE.Mesh(new THREE.BoxGeometry(1.48, 4.45, 0.54), monoMat);
  scene.add(monolith);

  // Subtle atmospheric energy halo behind monolith
  var coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTex("rgba(255,180,70,0.42)", "rgba(245,158,11,0.12)"),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  coreHalo.scale.set(5.5, 8.2, 1);
  coreHalo.position.set(0, 0, -0.5);
  scene.add(coreHalo);

  // Three notched brutalist gyroscopic rings
  var ringMetal = new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.88, roughness: 0.24 });
  var brassAccent = new THREE.MeshStandardMaterial({ color: 0xe0912f, metalness: 0.85, roughness: 0.26 });
  var beaconMat = new THREE.MeshBasicMaterial({ color: 0xffc65c });
  var beaconGlowTex = makeGlowTex("rgba(255,220,130,0.9)", "rgba(245,158,11,0.22)");

  function makeNotchedRing(radius, tube, mat, notchCount) {
    var grp = new THREE.Group();
    grp.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 16, 128), mat));
    for (var n = 0; n < notchCount; n++) {
      var a = (n / notchCount) * Math.PI * 2;
      var notch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.14), mat);
      notch.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      notch.rotation.z = a;
      grp.add(notch);
    }
    for (var k = 0; k < 4; k++) {
      var ba = (k / 4) * Math.PI * 2 + 0.35;
      var node = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), beaconMat);
      node.position.set(Math.cos(ba) * radius, Math.sin(ba) * radius, 0);
      grp.add(node);
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: beaconGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.position.copy(node.position);
      sp.scale.set(0.85, 0.85, 1);
      grp.add(sp);
    }
    return grp;
  }

  var ring1 = makeNotchedRing(3.05, 0.055, ringMetal, 16);
  var ring2 = makeNotchedRing(3.92, 0.038, brassAccent, 24);
  var ring3 = makeNotchedRing(4.8, 0.048, ringMetal, 20);
  ring1.rotation.x = 0.7;
  ring2.rotation.y = 0.9;
  ring3.rotation.x = -0.45;
  scene.add(ring1, ring2, ring3);

  // Curved planetary horizon with atmospheric scattering limb
  var planetMat = new THREE.ShaderMaterial({
    vertexShader: [
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  vNormal = normalize(normalMatrix * normal);",
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
      "  vViewPos = -mv.xyz;",
      "  gl_Position = projectionMatrix * mv;",
      "}"
    ].join("\\n"),
    fragmentShader: [
      "varying vec3 vNormal;",
      "varying vec3 vViewPos;",
      "void main() {",
      "  float ndv = max(dot(normalize(vNormal), normalize(vViewPos)), 0.0);",
      "  float limb = pow(1.0 - ndv, 3.8);",
      "  vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.98, 0.62, 0.2), limb * 0.92);",
      "  col += vec3(0.24, 0.52, 0.95) * pow(1.0 - ndv, 5.5) * 1.05;",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\\n")
  });
  var planet = new THREE.Mesh(new THREE.SphereGeometry(18, 64, 48), planetMat);
  planet.position.set(0, -21.1, -5);
  scene.add(planet);

  // Starfield + orbital dust
  var starCount = 1400;
  var sPos = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    var r = 32 + Math.random() * 60;
    var theta = Math.random() * Math.PI * 2;
    var phi = Math.acos(2 * Math.random() - 1);
    sPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    sPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    sPos[i * 3 + 2] = r * Math.cos(phi);
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.15, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  scene.add(new THREE.AmbientLight(0x283548, 1.7));
  var keyLight = new THREE.DirectionalLight(0xffcf87, 3.4);
  keyLight.position.set(6, 5, 8);
  scene.add(keyLight);
  var rimLight = new THREE.DirectionalLight(0x60a5fa, 2.2);
  rimLight.position.set(-7, -3, -6);
  scene.add(rimLight);

  var pointer = { x: 0, y: 0 };
  window.addEventListener("pointermove", function (e) {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  });

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer,
    timeScale: 1.0,
    initialCameraPos: INIT_POS.clone(),
    initialTarget: INIT_TARGET.clone(),
    resetCamera: function () {
      camera.position.copy(INIT_POS);
      controls.target.copy(INIT_TARGET);
      controls.update();
    }
  };

  var lastNow = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    var now = performance.now();
    var rawDt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    var ctrlScale = (window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0;
    var dt = rawDt * (window.__GROK_SCENE__.timeScale || 1.0) * ctrlScale;
    monoUniforms.uTime.value += dt;
    var t = monoUniforms.uTime.value;

    monolith.position.y = Math.sin(t * 0.9) * 0.22;
    monolith.rotation.y = Math.sin(t * 0.35) * 0.28 + pointer.x * 0.14;
    ring1.rotation.z += dt * 0.35; ring1.rotation.x += dt * 0.14;
    ring2.rotation.y -= dt * 0.28; ring2.rotation.z += dt * 0.18;
    ring3.rotation.x -= dt * 0.12; ring3.rotation.y += dt * 0.2;
    stars.rotation.y += dt * 0.015;

    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
</script>
</body>
</html>`;

const ORBITAL_MONOLITH_BASELINE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Orbital Monolith (Baseline)</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#050608;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  var INIT_POS = new THREE.Vector3(0, 2, 10);
  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(INIT_POS);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);

  var box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 0.5), new THREE.MeshStandardMaterial({ color: 0x1a1e26, metalness: 0.5 }));
  scene.add(box);
  var r1 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.06, 10, 64), new THREE.MeshStandardMaterial({ color: 0x6b7280 }));
  var r2 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.05, 10, 64), new THREE.MeshStandardMaterial({ color: 0x9ca3af }));
  scene.add(r1, r2);
  scene.add(new THREE.AmbientLight(0x445566, 1.4));
  var l = new THREE.DirectionalLight(0xffffff, 1.5);
  l.position.set(5, 5, 5);
  scene.add(l);
  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0,
    resetCamera: function () { camera.position.copy(INIT_POS); controls.target.set(0,0,0); controls.update(); }
  };
  function animate() {
    requestAnimationFrame(animate);
    var scale = ((window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0) * (window.__GROK_SCENE__.timeScale || 1.0);
    r1.rotation.x += 0.008 * scale;
    r2.rotation.y += 0.006 * scale;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
</script>
</body>
</html>`;

const LIQUID_CHROME_PRIMARY = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Liquid Chrome Shader Field — Grok 5 Scene Forge</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#050608;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);

  var INIT_POS = new THREE.Vector3(0, 5.1, 7.1);
  var INIT_TARGET = new THREE.Vector3(0, 0, 0);

  var camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(INIT_POS);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;

  var uniforms = {
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uAccent: { value: new THREE.Color(0xf59e0b) }
  };

  var mat = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: [
      "uniform float uTime;",
      "uniform vec2 uPointer;",
      "varying vec3 vNormal;",
      "varying vec3 vWorldPos;",
      "varying float vElev;",
      "float wave(vec2 p, float t) {",
      "  float w = sin(p.x * 0.95 + t * 1.15) * cos(p.y * 0.85 - t * 0.9) * 0.44;",
      "  w += sin(length(p) * 1.5 - t * 1.68) * 0.26;",
      "  w += cos((p.x - p.y) * 1.9 + t * 1.25) * 0.13;",
      "  float pd = length(p - uPointer * 4.5);",
      "  w += sin(pd * 4.0 - t * 4.6) * exp(-pd * 0.42) * 0.38;",
      "  return w;",
      "}",
      "void main() {",
      "  vec3 pos = position;",
      "  float e = wave(pos.xz, uTime);",
      "  float eps = 0.05;",
      "  float ex = wave(pos.xz + vec2(eps, 0.0), uTime);",
      "  float ez = wave(pos.xz + vec2(0.0, eps), uTime);",
      "  pos.y += e;",
      "  vec3 n = normalize(vec3(e - ex, eps, e - ez));",
      "  vNormal = normalize(mat3(modelMatrix) * n);",
      "  vec4 wp = modelMatrix * vec4(pos, 1.0);",
      "  vWorldPos = wp.xyz;",
      "  vElev = e;",
      "  gl_Position = projectionMatrix * viewMatrix * wp;",
      "}"
    ].join("\\n"),
    fragmentShader: [
      "uniform float uTime;",
      "uniform vec3 uAccent;",
      "varying vec3 vNormal;",
      "varying vec3 vWorldPos;",
      "varying float vElev;",
      "void main() {",
      "  vec3 N = normalize(vNormal);",
      "  vec3 V = normalize(cameraPosition - vWorldPos);",
      "  vec3 R = reflect(-V, N);",
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);",
      "  float softbox1 = smoothstep(0.42, 0.94, sin(R.y * 5.2 + R.x * 2.4) * 0.5 + 0.5);",
      "  float softbox2 = smoothstep(0.62, 0.98, cos(R.z * 6.4 - R.x * 3.1) * 0.5 + 0.5);",
      "  float spec = pow(max(dot(R, normalize(vec3(0.4, 0.85, 0.35))), 0.0), 28.0);",
      "  vec3 irid = 0.5 + 0.5 * cos(6.28318 * (fresnel * 0.65 + vec3(0.0, 0.12, 0.28)));",
      "  vec3 chrome = vec3(0.035, 0.045, 0.065);",
      "  chrome += vec3(0.82, 0.88, 0.96) * softbox1 * 0.56;",
      "  chrome += mix(vec3(0.32, 0.54, 0.84), irid, 0.32) * softbox2 * 0.42;",
      "  chrome += uAccent * (fresnel * 0.98 + smoothstep(0.28, 0.78, vElev) * 0.28);",
      "  chrome += vec3(1.0, 0.95, 0.88) * spec * 0.85;",
      "  float edgeFade = 1.0 - smoothstep(4.2, 6.6, length(vWorldPos.xz));",
      "  gl_FragColor = vec4(chrome * edgeFade, 1.0);",
      "}"
    ].join("\\n")
  });

  var geo = new THREE.PlaneGeometry(13, 13, 160, 160);
  geo.rotateX(-Math.PI / 2);
  scene.add(new THREE.Mesh(geo, mat));

  window.addEventListener("pointermove", function (e) {
    uniforms.uPointer.value.x = (e.clientX / window.innerWidth) * 2 - 1;
    uniforms.uPointer.value.y = -((e.clientY / window.innerHeight) * 2 - 1);
  });

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer,
    timeScale: 1.0,
    initialCameraPos: INIT_POS.clone(),
    initialTarget: INIT_TARGET.clone(),
    resetCamera: function () {
      camera.position.copy(INIT_POS);
      controls.target.copy(INIT_TARGET);
      controls.update();
    }
  };

  var lastNow = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    var now = performance.now();
    var rawDt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    var ctrlScale = (window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0;
    uniforms.uTime.value += rawDt * (window.__GROK_SCENE__.timeScale || 1.0) * ctrlScale;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
</script>
</body>
</html>`;

const LIQUID_CHROME_BASELINE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Liquid Chrome (Baseline)</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#06080b;}canvas{display:block;}</style>
  ${THREE_RUNTIME_MARKER}
</head>
<body>
<script>
(function () {
  var THREE = window.THREE;
  var OrbitControls = window.OrbitControls;
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06080b);
  var INIT_POS = new THREE.Vector3(0, 5, 7.5);
  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(INIT_POS);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);

  var geo = new THREE.PlaneGeometry(11, 11, 32, 32);
  geo.rotateX(-Math.PI / 2);
  scene.add(new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: 0x6b7280, shininess: 90, wireframe: true })));
  scene.add(new THREE.AmbientLight(0x556677, 1.5));
  var l = new THREE.DirectionalLight(0xffffff, 1.5);
  l.position.set(4, 6, 4);
  scene.add(l);

  window.__GROK_SCENE__ = {
    scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0,
    resetCamera: function () { camera.position.copy(INIT_POS); controls.target.set(0,0,0); controls.update(); }
  };

  var t = 0;
  function animate() {
    requestAnimationFrame(animate);
    var scale = ((window.__GROK_CTRL__ && window.__GROK_CTRL__.timeScale) || 1.0) * (window.__GROK_SCENE__.timeScale || 1.0);
    t += 0.03 * scale;
    var p = geo.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), z = p.getZ(i);
      p.setY(i, Math.sin(x * 0.8 + t) * Math.cos(z * 0.8 - t) * 0.45);
    }
    p.needsUpdate = true;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
</script>
</body>
</html>`;

export const SHOWCASE_SCENES: ShowcaseScene[] = [
  {
    id: "neon-rain-alley",
    key: "1",
    title: "Neon Rain Alley",
    shortTitle: "Neon Alley",
    prompt:
      "Cyberpunk wet asphalt alley at night with recessed storefronts, volumetric streetlamp cones, multi-layer neon kanji bloom halos, rising manhole steam, and animated GLSL raindrop ripples.",
    refinementSuggestions: [
      "Switch to crimson fog and bullet-time rain",
      "Boost neon bloom and heavier storm rain",
      "Enable wireframe telemetry overlay",
    ],
    primaryHtml: NEON_RAIN_ALLEY_PRIMARY,
    baselineHtml: NEON_RAIN_ALLEY_BASELINE,
  },
  {
    id: "noir-rooftop-shootout",
    key: "2",
    title: "Noir Rooftop Shootout",
    shortTitle: "Noir Rooftop",
    prompt:
      "Max Payne-inspired rainy midnight Manhattan rooftop with skyline beacons, wooden water tower, sweeping volumetric searchlight, lightning flashes, golden bullet-tracer arcs, and spark bursts.",
    refinementSuggestions: [
      "Bullet time with ice blue noir lighting",
      "Boost exposure and zoom tight on bullet trails",
      "Heavy fog and crimson emergency glow",
    ],
    primaryHtml: NOIR_ROOFTOP_PRIMARY,
    baselineHtml: NOIR_ROOFTOP_BASELINE,
  },
  {
    id: "brutalist-orbital-monolith",
    key: "3",
    title: "Brutalist Orbital Monolith",
    shortTitle: "Orbital Monolith",
    prompt:
      "Obsidian monolith with custom GLSL Fresnel rim and glowing amber fracture seam hovering over a planetary limb with notched brutalist gyroscopic rings, telemetry halos, and starfield.",
    refinementSuggestions: [
      "Faster orbit with ice-cyan atmosphere",
      "Boost bloom and pull camera closer",
      "Toggle wireframe blueprint inspection",
    ],
    primaryHtml: ORBITAL_MONOLITH_PRIMARY,
    baselineHtml: ORBITAL_MONOLITH_BASELINE,
  },
  {
    id: "liquid-chrome-shader",
    key: "4",
    title: "Liquid Chrome Shader Field",
    shortTitle: "Liquid Chrome",
    prompt:
      "Interactive pointer-reactive custom GLSL liquid chrome displacement field with iridescent studio softbox reflections, warm amber Fresnel rim highlights, and harmonic ripple waves.",
    refinementSuggestions: [
      "Slow motion meditative drift with cyberpunk tint",
      "Inspect mesh topology in wireframe",
      "Boost specular bloom and zoom closer",
    ],
    primaryHtml: LIQUID_CHROME_PRIMARY,
    baselineHtml: LIQUID_CHROME_BASELINE,
  },
];

export function matchShowcaseScene(prompt: string, fallbackId?: string): ShowcaseScene {
  const lower = prompt.toLowerCase();
  if (lower.includes("rooftop") || lower.includes("max payne") || lower.includes("bullet") || lower.includes("noir") || lower.includes("shoot")) {
    return SHOWCASE_SCENES[1];
  }
  if (lower.includes("monolith") || lower.includes("orbit") || lower.includes("planet") || lower.includes("ring") || lower.includes("brutalist")) {
    return SHOWCASE_SCENES[2];
  }
  if (lower.includes("chrome") || lower.includes("liquid") || lower.includes("shader") || lower.includes("mercury") || lower.includes("wave")) {
    return SHOWCASE_SCENES[3];
  }
  if (lower.includes("alley") || lower.includes("neon") || lower.includes("rain") || lower.includes("cyberpunk")) {
    return SHOWCASE_SCENES[0];
  }
  if (fallbackId) {
    const found = SHOWCASE_SCENES.find((s) => s.id === fallbackId);
    if (found) return found;
  }
  return SHOWCASE_SCENES[0];
}

/**
 * Deterministic local scene refinement for Showcase Mode (when XAI_API_KEY is unset).
 */
export function applyShowcaseRefinement(currentHtml: string, instruction: string): string {
  const lower = instruction.toLowerCase();
  const ops: string[] = [];

  if (lower.includes("wireframe") || lower.includes("topology") || lower.includes("blueprint")) {
    ops.push(`g.scene.traverse(function(o){ if(o.isMesh && o.material && "wireframe" in o.material) { o.material.wireframe = true; } });`);
  } else if (lower.includes("solid") || lower.includes("no wireframe")) {
    ops.push(`g.scene.traverse(function(o){ if(o.isMesh && o.material && "wireframe" in o.material) { o.material.wireframe = false; } });`);
  }

  if (lower.includes("bullet time") || lower.includes("bullet-time") || lower.includes("slow") || lower.includes("meditative")) {
    ops.push(`g.timeScale = 0.25;`);
  } else if (lower.includes("fast") || lower.includes("accelerat") || lower.includes("2x") || lower.includes("speed")) {
    ops.push(`g.timeScale = 2.1;`);
  }

  if (lower.includes("crimson") || lower.includes("red")) {
    ops.push(`g.scene.background = new THREE.Color(0x160509); g.scene.fog = new THREE.FogExp2(0x22080e, 0.052); var rl = new THREE.PointLight(0xff2a4b, 38, 36); rl.position.set(0, 5, 2); g.scene.add(rl);`);
  } else if (lower.includes("cyberpunk") || lower.includes("magenta")) {
    ops.push(`g.scene.background = new THREE.Color(0x0b0514); g.scene.fog = new THREE.FogExp2(0x140822, 0.048); var pl = new THREE.PointLight(0xff3b9a, 34, 34); pl.position.set(-2, 5, 0); g.scene.add(pl); var cl = new THREE.PointLight(0x22d3ee, 32, 34); cl.position.set(2, 4, -4); g.scene.add(cl);`);
  } else if (lower.includes("ice") || lower.includes("cyan") || lower.includes("blue")) {
    ops.push(`g.scene.background = new THREE.Color(0x040b16); g.scene.fog = new THREE.FogExp2(0x061526, 0.046); var il = new THREE.PointLight(0x38bdf8, 36, 36); il.position.set(0, 5, 2); g.scene.add(il);`);
  } else if (lower.includes("amber") || lower.includes("gold")) {
    ops.push(`g.scene.background = new THREE.Color(0x120b04); g.scene.fog = new THREE.FogExp2(0x1d1206, 0.046); var al = new THREE.PointLight(0xf59e0b, 38, 36); al.position.set(0, 5, 2); g.scene.add(al);`);
  } else if (lower.includes("emerald") || lower.includes("green")) {
    ops.push(`g.scene.background = new THREE.Color(0x04120d); g.scene.fog = new THREE.FogExp2(0x061c14, 0.045); var el = new THREE.PointLight(0x10b981, 32, 34); el.position.set(0, 5, 2); g.scene.add(el);`);
  }

  if (lower.includes("heavy fog") || lower.includes("more fog")) {
    ops.push(`g.scene.fog = new THREE.FogExp2(g.scene.background || 0x070a12, 0.085);`);
  } else if (lower.includes("clear") && lower.includes("fog")) {
    ops.push(`g.scene.fog = null;`);
  }

  if (lower.includes("more rain") || lower.includes("heavier") || lower.includes("storm")) {
    ops.push(`var extra = []; for (var i = 0; i < 600; i++) extra.push((Math.random()-0.5)*16, Math.random()*13, (Math.random()-0.5)*26); var eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(extra, 3)); g.scene.add(new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xb8d8f8, size: 0.07, transparent: true, opacity: 0.55 })));`);
  }

  if (lower.includes("bloom") || lower.includes("glow") || lower.includes("bright") || lower.includes("exposure")) {
    ops.push(`if (g.renderer) g.renderer.toneMappingExposure = 1.62; var gl = new THREE.PointLight(0xffb84d, 30, 30); gl.position.set(0, 4.5, 3); g.scene.add(gl);`);
  }

  if (lower.includes("closer") || lower.includes("zoom") || lower.includes("tight")) {
    ops.push(`g.camera.position.multiplyScalar(0.75); if (g.controls) g.controls.update();`);
  } else if (lower.includes("wider") || lower.includes("pull back") || lower.includes("far")) {
    ops.push(`g.camera.position.multiplyScalar(1.3); if (g.controls) g.controls.update();`);
  }

  if (ops.length === 0) {
    ops.push(`var accentLight = new THREE.PointLight(0xf59e0b, 26, 30); accentLight.position.set(2.5, 4.5, 3.5); g.scene.add(accentLight); g.camera.position.x += 0.9; if (g.controls) g.controls.update();`);
  }

  const patchScript = `<script data-grok-refine="true">
(function(){
  var g = window.__GROK_SCENE__;
  var THREE = window.THREE;
  if (!g || !THREE) return;
  ${ops.join("\n  ")}
})();
</script>`;

  if (currentHtml.includes("</body>")) {
    return currentHtml.replace("</body>", `${patchScript}\n</body>`);
  }
  return `${currentHtml}\n${patchScript}`;
}

/**
 * Showcase Mode auto-repair when the user clicks "Fix with Grok" after a runtime/syntax error.
 */
export function repairShowcaseHtml(
  currentHtml: string,
  sceneId: string,
  variant: "primary" | "baseline" = "primary"
): string {
  // First attempt: strip any injected refine patches if present and HTML structure looks intact
  const stripped = currentHtml.replace(/<script data-grok-refine="true">[\s\S]*?<\/script>/g, "").trim();
  const scene = SHOWCASE_SCENES.find((s) => s.id === sceneId) ?? SHOWCASE_SCENES[0];
  const cleanBase = variant === "baseline" ? scene.baselineHtml : scene.primaryHtml;

  // If the user introduced a syntax error in the main script, restore the verified clean scene
  if (!stripped || stripped === currentHtml.trim()) {
    return cleanBase;
  }
  return stripped;
}
