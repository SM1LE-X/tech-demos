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
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.FogExp2(0x060911, 0.048);

  var camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(0.4, 2.35, 11.2);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2.2, -5.5);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4;
  controls.maxDistance = 24;
  controls.update();

  // Wet reflective asphalt shader with animated rain ripples and neon reflections
  var roadUniforms = {
    uTime: { value: 0 },
    uAmber: { value: new THREE.Color(0xff9b26) },
    uCyan: { value: new THREE.Color(0x22d3ee) },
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
      "  float phase = fract(t * 0.9 + rnd);",
      "  float d = length(f);",
      "  float ring = smoothstep(0.05, 0.0, abs(d - phase * 0.45)) * (1.0 - phase);",
      "  return ring;",
      "}",
      "void main() {",
      "  vec2 p = vWorldPos.xz;",
      "  float n = noise(p * 0.7) * 0.6 + noise(p * 2.4) * 0.4;",
      "  float puddle = smoothstep(0.42, 0.68, n);",
      "  float rip = ripple(p * 1.4, uTime) + ripple(p * 2.1 + 3.7, uTime * 1.15) * 0.6;",
      "  vec3 base = vec3(0.025, 0.03, 0.042);",
      "  float amberPool = exp(-length((p - vec2(-2.2, -3.5)) * vec2(0.42, 0.16)));",
      "  float cyanPool = exp(-length((p - vec2(2.4, -7.8)) * vec2(0.38, 0.14)));",
      "  float farGlow = exp(-length((p - vec2(0.0, -18.0)) * vec2(0.22, 0.09)));",
      "  vec3 refl = uAmber * amberPool * (0.85 + 0.35 * uFlicker) + uCyan * cyanPool * 0.95 + vec3(0.95, 0.42, 0.18) * farGlow * 0.55;",
      "  vec3 col = base + refl * (0.28 + puddle * 0.95) + vec3(0.75, 0.85, 1.0) * rip * puddle * 0.16;",
      "  float lane = smoothstep(0.08, 0.0, abs(p.x)) * step(0.45, fract(p.y * 0.35));",
      "  col += vec3(0.14, 0.13, 0.11) * lane * (1.0 - puddle * 0.6);",
      "  float fog = 1.0 - exp(-0.0018 * vWorldPos.z * vWorldPos.z);",
      "  col = mix(col, vec3(0.024, 0.035, 0.065), clamp(fog, 0.0, 0.92));",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\\n")
  });

  var road = new THREE.Mesh(new THREE.PlaneGeometry(14, 56), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -12;
  scene.add(road);

  // Curbs & sidewalks
  var curbMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.72, metalness: 0.15 });
  [-4.4, 4.4].forEach(function (x) {
    var walk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 56), curbMat);
    walk.position.set(x, 0.12, -12);
    scene.add(walk);
  });

  // Procedural neon sign canvas texture helper
  function makeNeonTexture(lines, fg, glow) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 512;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#090b10";
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 8;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 24;
    ctx.strokeRect(16, 16, 224, 480);
    ctx.fillStyle = fg;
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

  // Alley buildings with glowing apartment windows & architectural details
  var bldgMat = new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.85, metalness: 0.22 });
  var trimMat = new THREE.MeshStandardMaterial({ color: 0x1c212e, roughness: 0.6, metalness: 0.5 });
  var winAmber = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  var winCool = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

  for (var i = 0; i < 8; i++) {
    var z = 6 - i * 5.2;
    [-1, 1].forEach(function (side) {
      var h = 9 + ((i * 7 + (side > 0 ? 3 : 1)) % 7);
      var w = 4.2;
      var d = 4.6;
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
      mesh.position.set(side * 6.8, h / 2, z);
      scene.add(mesh);

      // Fire escape ledges
      for (var f = 1; f < Math.floor(h / 2.6); f++) {
        var ledge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, d * 0.88), trimMat);
        ledge.position.set(side * 4.52, f * 2.5, z);
        scene.add(ledge);

        if ((i + f + (side > 0 ? 1 : 0)) % 3 === 0) {
          var win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.15), (i + f) % 2 === 0 ? winAmber : winCool);
          win.position.set(side * 4.68, f * 2.5 + 0.65, z + ((f % 2) * 1.1 - 0.55));
          win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          scene.add(win);
        }
      }
    });
  }

  // Hero flickering vertical amber neon sign (left)
  var sign1Tex = makeNeonTexture(["夜", "光", "酒", "場", "05"], "#ffbe55", "#ff7a00");
  var sign1Mat = new THREE.MeshBasicMaterial({ map: sign1Tex, side: THREE.DoubleSide });
  var sign1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 1.5), [
    sign1Mat, sign1Mat, trimMat, trimMat, trimMat, trimMat
  ]);
  sign1.position.set(-3.75, 4.7, -3.5);
  scene.add(sign1);

  // Hero cyan vertical neon sign (right, deeper in alley)
  var sign2Tex = makeNeonTexture(["電", "脳", "工", "房", "X"], "#67e8f9", "#06b6d4");
  var sign2Mat = new THREE.MeshBasicMaterial({ map: sign2Tex, side: THREE.DoubleSide });
  var sign2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 1.35), [
    sign2Mat, sign2Mat, trimMat, trimMat, trimMat, trimMat
  ]);
  sign2.position.set(3.75, 5.1, -8.2);
  scene.add(sign2);

  // Distant neon arch beacon
  var archMat = new THREE.MeshBasicMaterial({ color: 0xff6b35 });
  var arch = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.14, 0.14), archMat);
  arch.position.set(0, 5.6, -18.5);
  scene.add(arch);

  // Overhead catenary cables
  var cableMat = new THREE.LineBasicMaterial({ color: 0x222938 });
  for (var c = 0; c < 6; c++) {
    var cz = 2 - c * 4.2;
    var pts = [];
    for (var s = 0; s <= 12; s++) {
      var t = s / 12;
      var x = -4.6 + t * 9.2;
      var sag = Math.sin(t * Math.PI) * (0.65 + (c % 3) * 0.25);
      pts.push(new THREE.Vector3(x, 6.8 + (c % 2) * 0.8 - sag, cz));
    }
    var cableGeo = new THREE.BufferGeometry().setFromPoints(pts);
    scene.add(new THREE.Line(cableGeo, cableMat));
  }

  // Lighting
  scene.add(new THREE.AmbientLight(0x1b2438, 1.3));
  var amberLight = new THREE.PointLight(0xff9b26, 26, 20, 1.5);
  amberLight.position.set(-2.6, 4.4, -3.5);
  scene.add(amberLight);

  var cyanLight = new THREE.PointLight(0x22d3ee, 24, 22, 1.5);
  cyanLight.position.set(2.6, 4.8, -8.2);
  scene.add(cyanLight);

  var farLight = new THREE.PointLight(0xff5a2c, 18, 26, 1.5);
  farLight.position.set(0, 4.5, -18.5);
  scene.add(farLight);

  // Slanted falling rain streaks
  var rainCount = 950;
  var rainPos = new Float32Array(rainCount * 6);
  var rainSpeed = new Float32Array(rainCount);
  for (var r = 0; r < rainCount; r++) {
    var rx = (Math.random() - 0.5) * 14;
    var ry = Math.random() * 14;
    var rz = Math.random() * 34 - 22;
    rainSpeed[r] = 14 + Math.random() * 9;
    rainPos[r * 6] = rx;
    rainPos[r * 6 + 1] = ry;
    rainPos[r * 6 + 2] = rz;
    rainPos[r * 6 + 3] = rx + 0.08;
    rainPos[r * 6 + 4] = ry - 0.65;
    rainPos[r * 6 + 5] = rz;
  }
  var rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  var rainMat = new THREE.LineBasicMaterial({ color: 0x94b8d8, transparent: true, opacity: 0.34 });
  var rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  // Expose live modifier handle for iterative refinement
  window.__GROK_SCENE__ = { scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0 };

  var clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05) * (window.__GROK_SCENE__.timeScale || 1.0);
    roadUniforms.uTime.value += dt;
    var t = roadUniforms.uTime.value;

    // Subtle organic neon flicker
    var flick = 0.88 + 0.12 * Math.sin(t * 23.0) * Math.sin(t * 7.3);
    if (Math.sin(t * 3.1) > 0.96) flick *= 0.45;
    roadUniforms.uFlicker.value = flick;
    amberLight.intensity = 22 + flick * 8;

    // Update rain streaks
    var pos = rainGeo.attributes.position.array;
    for (var i = 0; i < rainCount; i++) {
      var dy = rainSpeed[i] * dt;
      pos[i * 6 + 1] -= dy;
      pos[i * 6 + 4] -= dy;
      if (pos[i * 6 + 1] < 0) {
        var ny = 13.5 + Math.random() * 2;
        pos[i * 6 + 1] = ny;
        pos[i * 6 + 4] = ny - 0.65;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Subtle breathing camera sway when idle
    camera.position.x += Math.sin(t * 0.45) * 0.0022;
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

  var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 2.5, 11);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2, -5);

  var ground = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 40),
    new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.4 })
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
  var rain = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0x88aacc, size: 0.08 }));
  scene.add(rain);

  function animate() {
    requestAnimationFrame(animate);
    var arr = pGeo.attributes.position.array;
    for (var i = 1; i < arr.length; i += 3) {
      arr[i] -= 0.18;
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
  scene.background = new THREE.Color(0x05060a);
  scene.fog = new THREE.FogExp2(0x070a12, 0.036);

  var camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(7.6, 3.3, 8.8);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.8, -0.5);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  // Wet gravel roof deck
  var deckMat = new THREE.MeshStandardMaterial({ color: 0x11141c, roughness: 0.42, metalness: 0.35 });
  var deck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 16), deckMat);
  deck.position.y = -0.3;
  scene.add(deck);

  // Parapet walls
  var wallMat = new THREE.MeshStandardMaterial({ color: 0x1a1f2b, roughness: 0.78, metalness: 0.15 });
  [
    [0, 0.45, -7.8, 18, 0.9, 0.45],
    [0, 0.45, 7.8, 18, 0.9, 0.45],
    [-8.8, 0.45, 0, 0.45, 0.9, 16],
    [8.8, 0.45, 0, 0.45, 0.9, 16]
  ].forEach(function (w) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w[3], w[4], w[5]), wallMat);
    m.position.set(w[0], w[1], w[2]);
    scene.add(m);
  });

  // Iconic Manhattan rooftop water tower on steel stilts
  var towerGroup = new THREE.Group();
  var woodMat = new THREE.MeshStandardMaterial({ color: 0x2a211c, roughness: 0.9 });
  var steelMat = new THREE.MeshStandardMaterial({ color: 0x232936, roughness: 0.5, metalness: 0.7 });
  var barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.62, 2.8, 18), woodMat);
  barrel.position.y = 4.5;
  towerGroup.add(barrel);
  var roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.1, 18), steelMat);
  roofCone.position.y = 6.45;
  towerGroup.add(roofCone);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), steelMat);
    leg.position.set(p[0] * 1.1, 1.6, p[1] * 1.1);
    towerGroup.add(leg);
  });
  towerGroup.position.set(-5.2, 0, -4.4);
  scene.add(towerGroup);

  // HVAC duct units
  var hvac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.0), steelMat);
  hvac.position.set(5.4, 0.7, -4.2);
  scene.add(hvac);

  // Distant noir skyline silhouette
  var skyMat = new THREE.MeshBasicMaterial({ color: 0x090c14 });
  var winMat = new THREE.MeshBasicMaterial({ color: 0xd97706 });
  for (var s = 0; s < 14; s++) {
    var angle = -Math.PI * 0.92 + (s / 13) * Math.PI * 1.1;
    var dist = 28 + (s % 3) * 8;
    var bh = 14 + (s * 5) % 18;
    var bw = 3.5 + (s % 3) * 1.5;
    var b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), skyMat);
    b.position.set(Math.cos(angle) * dist, bh / 2 - 12, Math.sin(angle) * dist - 8);
    scene.add(b);
    if (s % 2 === 0) {
      var strip = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.55, 0.25), winMat);
      strip.position.set(b.position.x, b.position.y + bh * 0.3, b.position.z + bw * 0.52);
      strip.lookAt(0, strip.position.y, 0);
      scene.add(strip);
    }
  }

  // Stylized Noir Action Silhouette (mid-dive trench coat pose)
  var noirGroup = new THREE.Group();
  var coatMat = new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 0.7, metalness: 0.25 });
  var torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 0.38), coatMat);
  torso.position.set(0, 1.45, 0);
  torso.rotation.z = -0.52;
  noirGroup.add(torso);
  var coatTail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.14), coatMat);
  coatTail.position.set(-0.55, 1.05, -0.08);
  coatTail.rotation.z = -0.82;
  noirGroup.add(coatTail);
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), coatMat);
  head.position.set(0.36, 2.02, 0);
  noirGroup.add(head);
  var armL = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.16), coatMat);
  armL.position.set(0.78, 1.72, 0.22);
  armL.rotation.z = 0.08;
  noirGroup.add(armL);
  var armR = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.16), coatMat);
  armR.position.set(0.78, 1.66, -0.22);
  armR.rotation.z = 0.04;
  noirGroup.add(armR);
  noirGroup.position.set(-1.6, 0.15, 0.4);
  scene.add(noirGroup);

  // Bullet-time golden helical shockwave trails & brass tracers
  var bulletGroup = new THREE.Group();
  var trailMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.82 });
  var ringMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  var bullets = [];
  for (var bIdx = 0; bIdx < 5; bIdx++) {
    var g = new THREE.Group();
    var slug = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 10), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
    slug.rotation.z = -Math.PI / 2;
    g.add(slug);

    // Shockwave rings behind slug
    for (var k = 0; k < 5; k++) {
      var ring = new THREE.Mesh(new THREE.RingGeometry(0.06 + k * 0.035, 0.095 + k * 0.038, 20), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = -0.22 - k * 0.32;
      g.add(ring);
    }
    var streak = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.06, 2.6, 8), trailMat);
    streak.rotation.z = Math.PI / 2;
    streak.position.x = -1.35;
    g.add(streak);

    var yOff = 1.55 + (bIdx % 3) * 0.28 - 0.18;
    var zOff = 0.4 + (bIdx - 2) * 0.42;
    g.position.set(0.5 + bIdx * 1.15, yOff, zOff);
    bulletGroup.add(g);
    bullets.push({ mesh: g, baseX: -0.2, speed: 1.35 + (bIdx % 2) * 0.35, offset: bIdx * 1.3 });
  }
  scene.add(bulletGroup);

  // Brass shell casings tumbling in slow motion
  var casingGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 8);
  var casingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 });
  var casings = [];
  for (var cIdx = 0; cIdx < 16; cIdx++) {
    var cm = new THREE.Mesh(casingGeo, casingMat);
    cm.position.set(-0.9 + (Math.random() - 0.5) * 1.8, 1.3 + Math.random() * 1.2, 0.4 + (Math.random() - 0.5) * 1.2);
    cm.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    scene.add(cm);
    casings.push(cm);
  }

  // Sweeping helicopter volumetric searchlight cone
  var coneGeo = new THREE.ConeGeometry(4.2, 16, 28, 1, true);
  coneGeo.translate(0, -8, 0);
  var coneMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.085,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  var searchCone = new THREE.Mesh(coneGeo, coneMat);
  searchCone.position.set(0, 12.5, -5);
  scene.add(searchCone);

  var spot = new THREE.SpotLight(0x93c5fd, 85, 34, Math.PI * 0.22, 0.65, 1.3);
  spot.position.set(0, 12.5, -5);
  scene.add(spot);
  scene.add(spot.target);

  // Muzzle flash light
  var muzzleLight = new THREE.PointLight(0xffb020, 42, 16, 1.5);
  muzzleLight.position.set(-0.2, 1.85, 0.4);
  scene.add(muzzleLight);
  scene.add(new THREE.AmbientLight(0x162033, 1.4));

  // Storm rain streaks
  var rainCount = 750;
  var rPos = new Float32Array(rainCount * 6);
  for (var i = 0; i < rainCount; i++) {
    var rx = (Math.random() - 0.5) * 20;
    var ry = Math.random() * 13;
    var rz = (Math.random() - 0.5) * 18;
    rPos[i * 6] = rx; rPos[i * 6 + 1] = ry; rPos[i * 6 + 2] = rz;
    rPos[i * 6 + 3] = rx - 0.14; rPos[i * 6 + 4] = ry - 0.55; rPos[i * 6 + 5] = rz;
  }
  var rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
  scene.add(new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0x8fb4d9, transparent: true, opacity: 0.28 })));

  var bulletTimeScale = 0.28;
  window.addEventListener("pointerdown", function () {
    bulletTimeScale = bulletTimeScale < 0.5 ? 1.0 : 0.24;
  });

  window.__GROK_SCENE__ = { scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0 };

  var clock = new THREE.Clock();
  var elapsed = 0;
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05) * (window.__GROK_SCENE__.timeScale || 1.0);
    elapsed += dt;
    var slowDt = dt * bulletTimeScale;

    // Sweep helicopter spotlight
    var sx = Math.sin(elapsed * 0.55) * 5.8;
    var sz = Math.cos(elapsed * 0.38) * 3.8;
    spot.target.position.set(sx, 0, sz);
    searchCone.lookAt(sx, 0, sz);
    searchCone.rotateX(-Math.PI / 2);

    // Move bullet-time tracers in slow motion
    bullets.forEach(function (b) {
      var x = ((elapsed * b.speed * bulletTimeScale + b.offset) % 7.5);
      b.mesh.position.x = b.baseX + x;
      b.mesh.rotation.x += slowDt * 3.0;
    });

    // Tumble casings
    casings.forEach(function (cm, idx) {
      cm.rotation.x += slowDt * (2.2 + (idx % 3));
      cm.rotation.y += slowDt * 1.8;
    });

    // Dramatic periodic muzzle flash
    var flashWave = Math.pow(Math.max(0, Math.sin(elapsed * 2.8)), 10);
    muzzleLight.intensity = 18 + flashWave * 55;

    // Rain in slow motion
    var arr = rGeo.attributes.position.array;
    for (var i = 0; i < rainCount; i++) {
      var fall = 9.5 * slowDt;
      arr[i * 6 + 1] -= fall;
      arr[i * 6 + 4] -= fall;
      if (arr[i * 6 + 1] < 0) {
        var ny = 12.5 + Math.random() * 2;
        arr[i * 6 + 1] = ny;
        arr[i * 6 + 4] = ny - 0.55;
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
  var camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(8, 4, 9);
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
  function animate() {
    requestAnimationFrame(animate);
    bullets.forEach(function (b) { b.position.x += 0.03; if (b.position.x > 5) b.position.x = -2; });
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

  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0.4, 2.2, 10.6);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.minDistance = 5;
  controls.maxDistance = 22;

  // Obsidian Monolith with custom Fresnel & glowing amber seam shader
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
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);",
      "  float seam = smoothstep(0.06, 0.0, abs(vLocal.x)) * (0.65 + 0.35 * sin(uTime * 2.4 + vLocal.y * 2.2));",
      "  float band = smoothstep(0.035, 0.0, abs(fract(vLocal.y * 0.7 - uTime * 0.12) - 0.5)) * 0.18;",
      "  vec3 obsidian = vec3(0.035, 0.04, 0.055);",
      "  vec3 rim = vec3(0.68, 0.78, 0.95) * fresnel * 0.65;",
      "  vec3 amber = vec3(1.0, 0.62, 0.12) * (seam * 1.45 + band);",
      "  gl_FragColor = vec4(obsidian + rim + amber, 1.0);",
      "}"
    ].join("\\n")
  });

  var monolith = new THREE.Mesh(new THREE.BoxGeometry(1.45, 4.4, 0.52), monoMat);
  scene.add(monolith);

  // Three counter-rotating gyroscopic rings
  var ringMetal = new THREE.MeshStandardMaterial({ color: 0x262b36, metalness: 0.85, roughness: 0.25 });
  var brassAccent = new THREE.MeshStandardMaterial({ color: 0xd98a2b, metalness: 0.8, roughness: 0.3 });

  var ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.055, 16, 120), ringMetal);
  var ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.035, 16, 140), brassAccent);
  var ring3 = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.045, 16, 160), ringMetal);
  ring1.rotation.x = 0.7;
  ring2.rotation.y = 0.9;
  ring3.rotation.x = -0.45;
  scene.add(ring1, ring2, ring3);

  // Orbiting telemetry beacons on rings
  var beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  [ring1, ring2, ring3].forEach(function (r, idx) {
    var radius = [3.0, 3.85, 4.7][idx];
    for (var k = 0; k < 4; k++) {
      var a = (k / 4) * Math.PI * 2;
      var node = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), beaconMat);
      node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      r.add(node);
    }
  });

  // Curved planetary horizon below with atmospheric scattering limb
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
      "  float limb = pow(1.0 - ndv, 4.0);",
      "  vec3 col = mix(vec3(0.015, 0.02, 0.032), vec3(0.95, 0.58, 0.18), limb * 0.85);",
      "  col += vec3(0.22, 0.45, 0.85) * pow(1.0 - ndv, 6.0) * 0.9;",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\\n")
  });
  var planet = new THREE.Mesh(new THREE.SphereGeometry(18, 64, 48), planetMat);
  planet.position.set(0, -21.2, -5);
  scene.add(planet);

  // Starfield
  var starCount = 1200;
  var sPos = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    var r = 35 + Math.random() * 55;
    var theta = Math.random() * Math.PI * 2;
    var phi = Math.acos(2 * Math.random() - 1);
    sPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    sPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    sPos[i * 3 + 2] = r * Math.cos(phi);
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.14, transparent: true, opacity: 0.75 })));

  scene.add(new THREE.AmbientLight(0x283548, 1.6));
  var keyLight = new THREE.DirectionalLight(0xffcf87, 3.2);
  keyLight.position.set(6, 5, 8);
  scene.add(keyLight);
  var rimLight = new THREE.DirectionalLight(0x60a5fa, 2.0);
  rimLight.position.set(-7, -3, -6);
  scene.add(rimLight);

  window.__GROK_SCENE__ = { scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0 };

  var clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05) * (window.__GROK_SCENE__.timeScale || 1.0);
    monoUniforms.uTime.value += dt;
    var t = monoUniforms.uTime.value;

    monolith.position.y = Math.sin(t * 0.9) * 0.22;
    monolith.rotation.y = Math.sin(t * 0.35) * 0.28;
    ring1.rotation.z += dt * 0.35;
    ring1.rotation.x += dt * 0.14;
    ring2.rotation.y -= dt * 0.28;
    ring2.rotation.z += dt * 0.18;
    ring3.rotation.x -= dt * 0.12;
    ring3.rotation.y += dt * 0.2;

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
  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 2, 10);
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
  function animate() {
    requestAnimationFrame(animate);
    r1.rotation.x += 0.008;
    r2.rotation.y += 0.006;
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

  var camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 5.2, 7.2);

  var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
      "  float w = sin(p.x * 0.95 + t * 1.15) * cos(p.y * 0.85 - t * 0.9) * 0.42;",
      "  w += sin(length(p) * 1.45 - t * 1.65) * 0.24;",
      "  w += cos((p.x - p.y) * 1.8 + t * 1.2) * 0.12;",
      "  float pd = length(p - uPointer * 4.5);",
      "  w += sin(pd * 3.8 - t * 4.5) * exp(-pd * 0.45) * 0.35;",
      "  return w;",
      "}",
      "void main() {",
      "  vec3 pos = position;",
      "  float e = wave(pos.xz, uTime);",
      "  float eps = 0.06;",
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
      "  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);",
      "  float studioBand1 = smoothstep(0.35, 0.92, sin(R.y * 5.0 + R.x * 2.2) * 0.5 + 0.5);",
      "  float studioBand2 = smoothstep(0.6, 0.98, cos(R.z * 6.0 - R.x * 3.0) * 0.5 + 0.5);",
      "  vec3 chrome = vec3(0.04, 0.05, 0.07);",
      "  chrome += vec3(0.76, 0.82, 0.92) * studioBand1 * 0.52;",
      "  chrome += vec3(0.32, 0.52, 0.78) * studioBand2 * 0.35;",
      "  chrome += uAccent * (fresnel * 0.95 + smoothstep(0.28, 0.75, vElev) * 0.25);",
      "  float edgeFade = 1.0 - smoothstep(4.2, 6.6, length(vWorldPos.xz));",
      "  gl_FragColor = vec4(chrome * edgeFade, 1.0);",
      "}"
    ].join("\\n")
  });

  var geo = new THREE.PlaneGeometry(13, 13, 140, 140);
  geo.rotateX(-Math.PI / 2);
  var mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  window.addEventListener("pointermove", function (e) {
    uniforms.uPointer.value.x = (e.clientX / window.innerWidth) * 2 - 1;
    uniforms.uPointer.value.y = -((e.clientY / window.innerHeight) * 2 - 1);
  });

  window.__GROK_SCENE__ = { scene: scene, camera: camera, controls: controls, renderer: renderer, timeScale: 1.0 };

  var clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05) * (window.__GROK_SCENE__.timeScale || 1.0);
    uniforms.uTime.value += dt;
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
  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 5, 7.5);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  var controls = new OrbitControls(camera, renderer.domElement);

  var geo = new THREE.PlaneGeometry(11, 11, 32, 32);
  geo.rotateX(-Math.PI / 2);
  var mat = new THREE.MeshPhongMaterial({ color: 0x6b7280, shininess: 90, wireframe: true });
  var mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  scene.add(new THREE.AmbientLight(0x556677, 1.5));
  var l = new THREE.DirectionalLight(0xffffff, 1.5);
  l.position.set(4, 6, 4);
  scene.add(l);

  var t = 0;
  function animate() {
    requestAnimationFrame(animate);
    t += 0.03;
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
      "Cyberpunk wet asphalt alley at night with animated GLSL rain ripples, flickering vertical neon kanji signs, overhead cables, drifting fog, and smooth orbit camera.",
    refinementSuggestions: [
      "Switch to crimson fog and slower bullet-time rain",
      "Enable wireframe telemetry overlay",
      "Pull camera closer with higher contrast lighting",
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
      "Max Payne-inspired rainy midnight Manhattan rooftop with wooden water tower, sweeping helicopter volumetric searchlight, slow-motion bullet-time golden shockwave trails, and muzzle flashes.",
    refinementSuggestions: [
      "Slow motion even further with emerald noir tint",
      "Zoom in tight on the bullet-time trails",
      "Clear the fog and boost rooftop moonlight",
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
      "Obsidian monolith with custom GLSL Fresnel rim and glowing amber fracture seam hovering over a curved planetary horizon with counter-rotating gyroscopic brass rings and starfield.",
    refinementSuggestions: [
      "Accelerate orbital ring rotation 2x",
      "Switch lighting to icy cyan atmosphere",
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
      "Interactive pointer-reactive custom GLSL liquid chrome displacement field with studio reflection bands, warm amber Fresnel rim highlights, and smooth harmonic waves.",
    refinementSuggestions: [
      "Slow down wave harmonics to meditative drift",
      "Inspect mesh topology in wireframe",
      "Shift camera to a tighter low-angle horizon",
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
 * Injects a clean post-init Three.js modifier script that visibly applies lighting,
 * fog, speed, wireframe, and camera adjustments to the current scene HTML.
 */
export function applyShowcaseRefinement(currentHtml: string, instruction: string): string {
  const lower = instruction.toLowerCase();
  const ops: string[] = [];

  if (lower.includes("wireframe") || lower.includes("topology") || lower.includes("blueprint")) {
    ops.push(`g.scene.traverse(function(o){ if(o.isMesh && o.material && "wireframe" in o.material) { o.material.wireframe = true; } });`);
  }
  if (lower.includes("solid") || lower.includes("no wireframe")) {
    ops.push(`g.scene.traverse(function(o){ if(o.isMesh && o.material && "wireframe" in o.material) { o.material.wireframe = false; } });`);
  }
  if (lower.includes("slow") || lower.includes("bullet time") || lower.includes("meditative") || lower.includes("freeze")) {
    ops.push(`g.timeScale = 0.25;`);
  } else if (lower.includes("fast") || lower.includes("accelerat") || lower.includes("2x") || lower.includes("speed")) {
    ops.push(`g.timeScale = 2.1;`);
  }
  if (lower.includes("crimson") || lower.includes("red")) {
    ops.push(`g.scene.background = new THREE.Color(0x140508); g.scene.fog = new THREE.FogExp2(0x1f070c, 0.05); var rl = new THREE.PointLight(0xff2a4b, 30, 32); rl.position.set(0, 5, 2); g.scene.add(rl);`);
  } else if (lower.includes("emerald") || lower.includes("green")) {
    ops.push(`g.scene.background = new THREE.Color(0x04120d); g.scene.fog = new THREE.FogExp2(0x061c14, 0.045); var el = new THREE.PointLight(0x10b981, 28, 32); el.position.set(0, 5, 2); g.scene.add(el);`);
  } else if (lower.includes("cyan") || lower.includes("icy") || lower.includes("blue")) {
    ops.push(`g.scene.background = new THREE.Color(0x040b14); g.scene.fog = new THREE.FogExp2(0x061322, 0.045); var cl = new THREE.PointLight(0x38bdf8, 30, 32); cl.position.set(0, 5, 2); g.scene.add(cl);`);
  } else if (lower.includes("clear") && lower.includes("fog")) {
    ops.push(`g.scene.fog = null;`);
  }
  if (lower.includes("closer") || lower.includes("zoom") || lower.includes("tight")) {
    ops.push(`g.camera.position.multiplyScalar(0.74); g.controls.update();`);
  } else if (lower.includes("wider") || lower.includes("pull back") || lower.includes("far")) {
    ops.push(`g.camera.position.multiplyScalar(1.3); g.controls.update();`);
  }
  if (lower.includes("bright") || lower.includes("contrast") || lower.includes("moonlight")) {
    ops.push(`if (g.renderer) g.renderer.toneMappingExposure = 1.45; var ml = new THREE.DirectionalLight(0xe2e8f0, 1.8); ml.position.set(-4, 10, 6); g.scene.add(ml);`);
  }

  // Fallback subtle visual accent shift so any custom refinement visibly updates the scene
  if (ops.length === 0) {
    ops.push(`var accentLight = new THREE.PointLight(0xf59e0b, 22, 28); accentLight.position.set(2.5, 4.5, 3.5); g.scene.add(accentLight); g.camera.position.x += 0.9; g.controls.update();`);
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
