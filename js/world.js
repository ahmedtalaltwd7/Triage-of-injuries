import * as THREE from 'three';
import {
  asphaltTexture,
  tapeTexture,
  crescentTexture,
  smokeTexture,
  flameTexture,
  softDotTexture,
  greenZoneTexture,
  radialFadeTexture,
} from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);

/* ------------------------------------------------------------------ */
/* GPU point particles (smoke, flames, dust)                          */
/* ------------------------------------------------------------------ */
class ParticleField {
  constructor(scene, opts) {
    const { count, texture, color, additive = false, origin } = opts;
    this.count = count;
    this.origin = origin.clone();
    this.age = new Float32Array(count).fill(1);
    this.life = new Float32Array(count).fill(1);
    this.vel = new Float32Array(count * 3);
    this.pos = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count).fill(0);
    this.size0 = opts.size0;
    this.size1 = opts.size1;
    this.alphaMax = opts.alphaMax;
    this.lifeMin = opts.lifeMin;
    this.lifeMax = opts.lifeMax;
    this.spread = opts.spread;
    this.rise = opts.rise;
    this.buoyancy = opts.buoyancy ?? 0.6;
    this.rate = opts.rate ?? 4;
    this.spawnTimer = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: texture },
        uColor: { value: new THREE.Color(color) },
      },
      vertexShader: /* glsl */ `
        attribute float psize;
        attribute float palpha;
        varying float vAlpha;
        void main() {
          vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * (420.0 / max(0.001, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          float a = texture2D(map, gl_PointCoord).a;
          if (a * vAlpha < 0.004) discard;
          gl_FragColor = vec4(uColor, a * vAlpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
    scene.add(this.points);
    this.geo = geo;
  }

  spawn(i, burst = false) {
    const i3 = i * 3;
    this.age[i] = 0;
    this.life[i] = rnd(this.lifeMin, this.lifeMax);
    const sp = this.spread;
    this.pos[i3] = this.origin.x + rnd(-sp, sp) * 0.7;
    this.pos[i3 + 1] = this.origin.y + rnd(-0.4, 0.6) * sp * 0.5;
    this.pos[i3 + 2] = this.origin.z + rnd(-sp, sp) * 0.7;
    const power = burst ? 1 : 0.35;
    this.vel[i3] = rnd(-1.1, 1.1) * power;
    this.vel[i3 + 1] = this.rise * rnd(0.6, 1.2) * power;
    this.vel[i3 + 2] = rnd(-1.1, 1.1) * power;
    this.size[i] = this.size0 * rnd(0.7, 1.3);
    this.alpha[i] = 0;
  }

  burstAll() {
    for (let i = 0; i < this.count; i++) {
      this.spawn(i, true);
      this.age[i] = -Math.random() * 0.25;
    }
  }

  update(dt) {
    this.spawnTimer += dt;
    const interval = 1 / this.rate;
    let budget = 8;
    while (this.spawnTimer > interval && budget-- > 0) {
      this.spawnTimer -= interval;
      for (let i = 0; i < this.count; i++) {
        if (this.age[i] > this.life[i]) {
          this.spawn(i, false);
          break;
        }
      }
    }

    for (let i = 0; i < this.count; i++) {
      if (this.age[i] < 0) {
        this.age[i] += dt;
        continue;
      }
      if (this.age[i] > this.life[i]) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      this.age[i] += dt;
      const t = Math.min(1, this.age[i] / this.life[i]);
      const i3 = i * 3;
      this.vel[i3 + 1] += this.buoyancy * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      this.vel[i3] *= 1 - dt * 0.6;
      this.vel[i3 + 2] *= 1 - dt * 0.6;
      this.size[i] = THREE.MathUtils.lerp(this.size0, this.size1, t);
      this.alpha[i] = this.alphaMax * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) * (1 - t * t);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.psize.needsUpdate = true;
    this.geo.attributes.palpha.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ */
/* World                                                              */
/* ------------------------------------------------------------------ */
export function buildWorld(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const updaters = [];

  const texLoader = new THREE.TextureLoader();
  const concreteTex = texLoader.load('assets/concrete.jpg');
  concreteTex.colorSpace = THREE.SRGBColorSpace;
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.repeat.set(3, 1.6);

  const sandTex = texLoader.load('assets/sand.jpg');
  sandTex.colorSpace = THREE.SRGBColorSpace;
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.repeat.set(9, 9);

  const M = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xd6d2ca, map: concreteTex, roughness: 0.92 }),
    concretePlain: new THREE.MeshStandardMaterial({ color: 0xa9a6a0, roughness: 0.95 }),
    darkConcrete: new THREE.MeshStandardMaterial({ color: 0x6f6c67, roughness: 0.95 }),
    interior: new THREE.MeshStandardMaterial({ color: 0x1e1d1b, roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x40596b,
      roughness: 0.22,
      metalness: 0.35,
      emissive: 0x18262f,
      emissiveIntensity: 1,
    }),
    metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.42, metalness: 0.8 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.55, metalness: 0.6 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0xe9e7df, roughness: 0.95, side: THREE.DoubleSide }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f3f4, roughness: 0.45 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb8211c, roughness: 0.45 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 }),
    charred: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.95 }),
  };

  /* ---------------- sky & atmosphere ---------------- */
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x2d6cb4) },
        mid: { value: new THREE.Color(0xa6c9e4) },
        bottom: { value: new THREE.Color(0xf1f2ec) },
      },
      vertexShader: /* glsl */ `
        varying float vH;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vH = normalize(wp.xyz).y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 top; uniform vec3 mid; uniform vec3 bottom;
        varying float vH;
        void main() {
          float h = clamp(vH, -0.2, 1.0);
          vec3 c = h > 0.18
            ? mix(mid, top, smoothstep(0.18, 0.85, h))
            : mix(bottom, mid, smoothstep(-0.15, 0.18, h));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  scene.add(sky);

  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  for (let i = 0; i < 16; i++) {
    const s = rnd(40, 90);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.55), cloudMat);
    const a = rnd(0, Math.PI * 2);
    const r = rnd(190, 300);
    m.position.set(Math.cos(a) * r, rnd(70, 120), Math.sin(a) * r);
    m.lookAt(0, m.position.y, 0);
    clouds.add(m);
  }
  scene.add(clouds);

  /* ---------------- ground ---------------- */
  const groundMat = new THREE.MeshStandardMaterial({
    map: asphaltTexture(),
    color: 0xffffff,
    roughness: 0.97,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // sandy camp area
  const dirt = new THREE.Mesh(
    new THREE.CircleGeometry(21, 48),
    new THREE.MeshStandardMaterial({
      color: 0xa79c88,
      map: sandTex,
      alphaMap: radialFadeTexture(0.86),
      roughness: 1,
      transparent: true,
    })
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(35, 0.015, 0);
  dirt.receiveShadow = true;
  root.add(dirt);

  // green assembly zone
  const green = new THREE.Mesh(
    new THREE.CircleGeometry(6, 40),
    new THREE.MeshStandardMaterial({
      map: greenZoneTexture(),
      alphaMap: radialFadeTexture(),
      color: 0x9bb28a,
      roughness: 1,
      transparent: true,
    })
  );
  green.rotation.x = -Math.PI / 2;
  green.position.set(11, 0.03, 12);
  green.receiveShadow = true;
  root.add(green);

  // painted ground markings
  const paint = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.9, transparent: true, opacity: 0.55 });
  for (let i = -3; i <= 3; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.22), paint);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(i * 5, 0.02, -6.5);
    root.add(dash);
  }

  /* ---------------- damaged building ---------------- */
  const building = new THREE.Group();
  building.position.set(-28, 0, -16);
  root.add(building);

  const block = (w, h, d, x, y, z, mat = M.concrete) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    building.add(m);
    return m;
  };

  // shell
  block(26, 12, 0.6, 0, 6, -6.6);
  block(0.6, 12, 14, -12.7, 6, 0);
  block(0.6, 9, 14, 12.7, 4.5, 0);

  // front facade with blast opening (x 3..12.4, y 0..5.4)
  block(16, 12, 0.6, -5, 6, 6.6);
  block(9.4, 6.6, 0.6, 7.7, 8.7, 6.6);
  block(0.6, 5.4, 0.6, 12.1, 2.7, 6.6);
  block(2.4, 0.8, 0.65, 4.2, 0.4, 6.6);

  // floors + interior walls
  for (const y of [4, 8]) {
    block(24.5, 0.35, 13, 0, y, 0, M.darkConcrete);
  }
  block(0.3, 4, 9, -4, 6, -3, M.interior);
  block(9, 4, 0.3, 5, 6, -2, M.interior);
  block(8, 4, 8, 4, 2, 0, M.interior);
  // jagged broken edge pieces at hole
  for (let i = 0; i < 6; i++) {
    const s = rnd(0.4, 1.1);
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.concretePlain);
    chunk.position.set(rnd(2.8, 12.2), rnd(4.6, 5.6), rnd(6.3, 6.9));
    chunk.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    chunk.castShadow = true;
    building.add(chunk);
  }

  // windows
  const windowM = M.glass;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const x = -11.4 + i * 2.1;
      const y = 2.1 + row * 3.4;
      if (x > 2.4 && row < 2) continue;
      if (Math.random() < 0.18) continue;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.55), windowM);
      w.position.set(x, y, 6.97);
      building.add(w);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.75, 0.06), M.darkMetal);
      frame.position.set(x, y, 6.88);
      building.add(frame);
      w.renderOrder = 1;
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      const z = -5 + i * 2.4;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), windowM);
      w.position.set(-13.08, 2.1 + row * 3.4, z);
      w.rotation.y = -Math.PI / 2;
      building.add(w);
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) {
      const z = -4.4 + i * 2.6;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), windowM);
      w.position.set(13.08, 2.2 + row * 3.2, z);
      w.rotation.y = Math.PI / 2;
      building.add(w);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 1.4), M.darkMetal);
      frame.position.set(13.02, 2.2 + row * 3.2, z);
      building.add(frame);
    }
  }

  // rebar sticking out of the broken edge
  for (let i = 0; i < 10; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rnd(1.2, 2.6), 6), M.darkMetal);
    bar.position.set(rnd(3, 12), rnd(2.5, 5.4), rnd(6.6, 7.6));
    bar.rotation.set(rnd(-1.2, 1.2), rnd(0, 3), rnd(-1.2, 1.2));
    bar.castShadow = true;
    building.add(bar);
  }

  // smoke / fire origin (world)
  const blastPoint = V(-20, 2.6, -9.2);

  const fireLight = new THREE.PointLight(0xff7a2a, 0, 46, 2);
  fireLight.position.copy(blastPoint);
  scene.add(fireLight);
  const fireLight2 = new THREE.PointLight(0xffb066, 0, 22, 2);
  fireLight2.position.copy(blastPoint).add(V(0, 2, 1));
  scene.add(fireLight2);

  const smoke = new ParticleField(scene, {
    count: 340,
    texture: smokeTexture(),
    color: 0x8b9096,
    origin: blastPoint,
    size0: 2.4,
    size1: 15,
    alphaMax: 0.24,
    lifeMin: 6,
    lifeMax: 12,
    spread: 1.8,
    rise: 1.8,
    buoyancy: 0.5,
    rate: 14,
  });
  const flames = new ParticleField(scene, {
    count: 120,
    texture: flameTexture(),
    color: 0xffb066,
    origin: blastPoint.clone().add(V(0, -1.4, 0.6)),
    size0: 2.6,
    size1: 0.6,
    alphaMax: 0.8,
    lifeMin: 0.35,
    lifeMax: 0.95,
    spread: 1.2,
    rise: 3.4,
    buoyancy: 1.5,
    rate: 70,
    additive: true,
  });
  const sparks = new ParticleField(scene, {
    count: 80,
    texture: softDotTexture(),
    color: 0xffd9a0,
    origin: blastPoint,
    size0: 0.18,
    size1: 0.04,
    alphaMax: 1,
    lifeMin: 0.7,
    lifeMax: 1.8,
    spread: 1.2,
    rise: 5.5,
    buoyancy: -3.5,
    rate: 18,
    additive: true,
  });
  updaters.push((dt) => {
    smoke.update(dt);
    flames.update(dt);
    sparks.update(dt);
    const t = performance.now() * 0.001;
    fireLight.intensity = 16 + Math.sin(t * 9) * 5 + Math.sin(t * 23) * 3;
    fireLight2.intensity = 6 + Math.sin(t * 13 + 1) * 2.5;
  });

  // shockwave ring
  const shock = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  shock.rotation.x = -Math.PI / 2;
  shock.position.copy(blastPoint).setY(0.25);
  scene.add(shock);
  let shockT = 1;

  // scorch mark
  const scorch = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 40),
    new THREE.MeshBasicMaterial({ color: 0x14120f, transparent: true, opacity: 0.32, alphaMap: softDotTexture(), depthWrite: false })
  );
  scorch.rotation.x = -Math.PI / 2;
  scorch.position.set(-20, 0.03, -6);
  root.add(scorch);

  // rubble field
  const rubbleMats = [M.concretePlain, M.concrete, M.charred, M.darkConcrete];
  for (let i = 0; i < 34; i++) {
    const r = rnd(0.15, 0.7);
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      rubbleMats[Math.floor(Math.random() * rubbleMats.length)]
    );
    const a = rnd(0, Math.PI * 2);
    const dist = rnd(2, 15);
    chunk.position.set(-19 + Math.cos(a) * dist, r * 0.45, -8 + Math.abs(Math.sin(a)) * dist * 0.85);
    chunk.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    chunk.scale.y = rnd(0.5, 0.9);
    chunk.castShadow = true;
    chunk.receiveShadow = true;
    root.add(chunk);
  }
  // fine rubble dust patches
  const dustPatchM = new THREE.MeshStandardMaterial({
    color: 0x8d8880,
    roughness: 1,
    transparent: true,
    opacity: 0.4,
  });
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.6, 2.2), 12), dustPatchM);
    d.rotation.x = -Math.PI / 2;
    d.position.set(rnd(-26, -9), 0.032, rnd(-9, -1));
    root.add(d);
  }

  // flying debris on blast
  const debris = [];
  const debrisGeo = new THREE.DodecahedronGeometry(0.35, 0);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(debrisGeo, rubbleMats[i % rubbleMats.length]);
    m.castShadow = true;
    m.visible = false;
    m.userData = { v: new THREE.Vector3(), spin: new THREE.Vector3(), active: false, rest: 0 };
    scene.add(m);
    debris.push(m);
  }

  function launchDebris() {
    for (const m of debris) {
      m.visible = true;
      m.position.copy(blastPoint).add(V(rnd(-1.5, 1.5), rnd(-1, 1.5), rnd(-1, 1.5)));
      m.scale.setScalar(rnd(0.5, 1.6));
      m.userData.v.set(rnd(-7, 7), rnd(4, 12), rnd(0, 9));
      m.userData.spin.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
      m.userData.active = true;
      m.userData.rest = 0;
    }
  }
  const debrisGeoBox = new THREE.BoxGeometry(0.5, 0.5, 0.5);

  updaters.push((dt) => {
    for (const m of debris) {
      if (!m.userData.active) continue;
      const u = m.userData;
      u.v.y -= 18 * dt;
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.spin.x * dt;
      m.rotation.y += u.spin.y * dt;
      m.rotation.z += u.spin.z * dt;
      const floor = 0.25;
      if (m.position.y < floor) {
        m.position.y = floor;
        u.v.y *= -0.32;
        u.v.x *= 0.6;
        u.v.z *= 0.6;
        u.spin.multiplyScalar(0.5);
        if (Math.abs(u.v.y) < 1.2) {
          u.v.set(0, 0, 0);
          u.active = false;
        }
      }
    }
  });

  /* ---------------- distant city ---------------- */
  const cityMat = new THREE.MeshStandardMaterial({ color: 0xa8b4bd, roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const w = rnd(12, 30);
    const h = rnd(10, 34);
    const d = rnd(12, 30);
    const a = rnd(0, Math.PI * 2);
    const r = rnd(130, 215);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cityMat);
    b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r - 20);
    root.add(b);
  }

  /* ---------------- barrier, posts, cones ---------------- */
  const tapeTex = tapeTexture();
  const tapeM = new THREE.MeshStandardMaterial({
    map: tapeTex,
    side: THREE.DoubleSide,
    roughness: 0.85,
    transparent: true,
    alphaTest: 0.1,
  });

  const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.15, 10);
  const baseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.09, 14);
  const posts = [];
  for (let i = 0; i <= 5; i++) {
    const x = -7.5 + i * 2.2;
    const p = new THREE.Mesh(postGeo, M.metal);
    p.position.set(x, 0.575, 9.8);
    p.castShadow = true;
    root.add(p);
    const b = new THREE.Mesh(baseGeo, M.rubber);
    b.position.set(x, 0.045, 9.8);
    b.castShadow = true;
    root.add(b);
    posts.push(x);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const w = posts[i + 1] - posts[i];
    for (const y of [0.72, 1.02]) {
      const band = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.16), tapeM);
      band.position.set((posts[i] + posts[i + 1]) / 2, y, 9.8);
      band.rotation.z = y > 0.9 ? -0.02 : 0.03;
      root.add(band);
    }
  }

  // A-frame barricade
  const barrier = new THREE.Group();
  barrier.position.set(-7.6, 0, 10.9);
  barrier.rotation.y = 0.35;
  const legM = M.white;
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), legM);
    leg.position.set(0, 0.55, s * 0.28);
    leg.rotation.x = s * 0.22;
    barrier.add(leg);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 0.09), tapeM);
  rail.position.y = 0.95;
  barrier.add(rail);
  root.add(barrier);

  // traffic cones
  const coneGeo = new THREE.ConeGeometry(0.24, 0.62, 12);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xdd5a1e, roughness: 0.7 });
  const coneBase = new THREE.BoxGeometry(0.42, 0.05, 0.42);
  for (const [x, z] of [[-9.4, 8.4], [-2.4, 8.2], [4.6, 9.2], [-12, 11.5], [8, 6.5]]) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(x, 0.33, z);
    cone.castShadow = true;
    root.add(cone);
    const b = new THREE.Mesh(coneBase, M.rubber);
    b.position.set(x, 0.025, z);
    root.add(b);
  }

  /* ---------------- tents ---------------- */
  const crescentTex = crescentTexture();
  const crescentM = new THREE.MeshBasicMaterial({ map: crescentTex, transparent: true, side: THREE.DoubleSide });

  function makeTent(x, z, rot, w, d, wallH, ridge, color = 0xe9e7df) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;

    const fabric = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });

    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), fabric);
    walls.position.y = wallH / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    g.add(walls);

    const slope = Math.atan2(ridge, w / 2);
    const len = Math.hypot(w / 2, ridge) + 0.04;
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, d + 0.5), fabric);
      panel.position.set((s * w) / 4, wallH + ridge / 2 + 0.02, 0);
      panel.rotation.z = -s * slope;
      panel.castShadow = true;
      g.add(panel);
    }

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-w / 2, 0);
    gableShape.lineTo(w / 2, 0);
    gableShape.lineTo(0, ridge);
    gableShape.closePath();
    for (const s of [-1, 1]) {
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), fabric);
      gable.position.set(0, wallH, (s * d) / 2);
      gable.rotation.y = s > 0 ? 0 : Math.PI;
      g.add(gable);
    }

    // entrance
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 1 })
    );
    door.position.set(0, 1.0, d / 2 + 0.01);
    g.add(door);

    // red crescent signs
    for (const s of [-1, 1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), crescentM);
      sign.position.set(0, wallH + ridge * 0.55, (s * d) / 2 + s * 0.06);
      if (s < 0) sign.rotation.y = Math.PI;
      g.add(sign);
    }
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), crescentM);
    signFront.position.set(w * 0.34, wallH * 0.72, d / 2 + 0.02);
    g.add(signFront);

    // ridge pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, wallH + ridge + 0.6, 8), M.metal);
    pole.position.set(0, (wallH + ridge) / 2, 0);
    g.add(pole);

    root.add(g);
    return g;
  }

  // four tents in triage colours: red, yellow, green, black
  const tentColors = [0xc22a24, 0xe0b52a, 0x2f8f4e, 0x2a2c30];
  tentColors.forEach((color, i) => {
    makeTent(32.5, -13.5 + i * 6, -Math.PI / 2, 5.2, 5.0, 2.0, 1.5, color);
  });

  /* ---------------- ambulance ---------------- */
  const ambulance = new THREE.Group();
  {
    const bodyM = M.white;
    const redM = M.red;
    const glassM = new THREE.MeshStandardMaterial({
      color: 0x1d2a33,
      roughness: 0.12,
      metalness: 0.5,
      transparent: true,
      opacity: 0.9,
    });

    const box = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 3.6), bodyM);
    box.position.set(0, 1.62, -0.75);
    box.castShadow = true;
    ambulance.add(box);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 1.9), bodyM);
    cab.position.set(0, 1.25, 2.0);
    cab.castShadow = true;
    ambulance.add(cab);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 0.7), bodyM);
    hood.position.set(0, 0.82, 3.1);
    cab.castShadow = true;
    ambulance.add(hood);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 3.4), redM);
    stripe.position.set(0, 1.55, -0.75);
    ambulance.add(stripe);

    const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.16, 1.9), redM);
    stripe2.position.set(0, 0.95, 2.0);
    ambulance.add(stripe2);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.85, 0.08), glassM);
    windshield.position.set(0, 1.72, 2.92);
    windshield.rotation.x = 0.28;
    ambulance.add(windshield);

    for (const s of [-1, 1]) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.0), glassM);
      sideWin.position.set(s * 1.11, 1.68, 2.0);
      ambulance.add(sideWin);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.16), M.darkMetal);
      mirror.position.set(s * 1.24, 1.72, 2.75);
      ambulance.add(mirror);
      const rearLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.08), redM);
      rearLight.position.set(s * 0.85, 1.2, -2.57);
      ambulance.add(rearLight);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.22, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffddaa, emissiveIntensity: 0.6 })
      );
      head.position.set(s * 0.7, 0.95, 3.44);
      ambulance.add(head);
      // crescent on the side
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), crescentM);
      sign.position.set(s * 1.181, 1.75, -0.75);
      sign.rotation.y = s * (Math.PI / 2);
      ambulance.add(sign);
    }

    // light bar
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.34), M.darkMetal);
    barBase.position.set(0, 2.28, 2.55);
    ambulance.add(barBase);
    const lightRedM = new THREE.MeshStandardMaterial({ color: 0xff2a20, emissive: 0xff2a20, emissiveIntensity: 2 });
    const lightBlueM = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x2a6bff, emissiveIntensity: 2 });
    const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.3), lightRedM);
    barRed.position.set(-0.45, 2.4, 2.55);
    ambulance.add(barRed);
    const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.3), lightBlueM);
    barBlue.position.set(0.45, 2.4, 2.55);
    ambulance.add(barBlue);

    // wheels
    const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 18);
    for (const [sx, sz] of [[-1, 1.85], [1, 1.85], [-1, -1.5], [1, -1.5]]) {
      const w = new THREE.Mesh(wheelGeo, M.rubber);
      w.rotation.z = Math.PI / 2;
      w.position.set(sx * 1.06, 0.44, sz);
      w.castShadow = true;
      ambulance.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.32, 12), M.metal);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sx * 1.06, 0.44, sz);
      ambulance.add(hub);
    }

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.18), M.darkMetal);
    bumper.position.set(0, 0.6, 3.45);
    ambulance.add(bumper);

    // rear doors
    const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.3, 0.05), redM);
    rearStripe.position.set(0, 1.55, -2.57);
    ambulance.add(rearStripe);
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.04), M.darkMetal);
    doorSeam.position.set(0, 1.62, -2.56);
    ambulance.add(doorSeam);
    for (const s of [-1, 1]) {
      const rearWin = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.6, 0.05), glassM);
      rearWin.position.set(s * 0.58, 2.1, -2.58);
      ambulance.add(rearWin);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.07), M.metal);
      handle.position.set(s * 0.16, 1.35, -2.6);
      ambulance.add(handle);
    }
    // roof ventilator
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.7), M.white);
    vent.position.set(0, 2.86, -1.2);
    ambulance.add(vent);
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.4), M.darkMetal);
    step.position.set(0, 0.5, -2.85);
    ambulance.add(step);

    ambulance.position.set(15, 0, 22);
    ambulance.rotation.y = -1.9;
    root.add(ambulance);

    let flash = 0;
    updaters.push((dt) => {
      flash += dt;
      const on = Math.sin(flash * 14) > 0;
      lightRedM.emissiveIntensity = on ? 3.2 : 0.35;
      lightBlueM.emissiveIntensity = on ? 0.35 : 3.2;
    });
  }

  /* ---------------- medical area props ---------------- */
  function makeCot(x, z, rot) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 1.95), M.metal);
    frame.position.y = 0.58;
    frame.castShadow = true;
    g.add(frame);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.15, 1.9), M.white);
    sheet.position.y = 0.66;
    g.add(sheet);
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.58, 8), M.metal);
      leg.position.set(sx * 0.31, 0.29, sz * 0.85);
      g.add(leg);
    }
    const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.4), M.white);
    headRest.position.set(0, 0.78, -0.7);
    g.add(headRest);
    root.add(g);
    return g;
  }
  const cots = [
    makeCot(22.8, -3.4, 1.55),
    makeCot(25.4, -3.4, 1.55),
    makeCot(28.0, -3.4, 1.55),
  ];

  // supply crates
  const crateM = new THREE.MeshStandardMaterial({ color: 0xd9d5c9, roughness: 0.85 });
  const crateRed = new THREE.MeshStandardMaterial({ color: 0xb8211c, roughness: 0.7 });
  for (const [x, z, s] of [[20.2, 4.6, 0.8], [21.4, -5.2, 0.6], [26.8, -5.6, 0.9], [19.6, -1.2, 0.7]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.65, s * 0.8), crateM);
    c.position.set(x, s * 0.33, z);
    c.rotation.y = rnd(0, 1);
    c.castShadow = true;
    root.add(c);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, 0.06, s * 0.82), crateRed);
    lid.position.set(c.position.x, s * 0.68, c.position.z);
    lid.rotation.y = c.rotation.y;
    root.add(lid);
  }

  /* ---------------- floating dust ---------------- */
  const dustGeo = new THREE.BufferGeometry();
  const dustN = 500;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dustPos[i * 3] = rnd(-50, 55);
    dustPos[i * 3 + 1] = rnd(0.3, 14);
    dustPos[i * 3 + 2] = rnd(-35, 30);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.06,
      color: 0xf0e6d2,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      map: softDotTexture(),
      alphaTest: 0.02,
    })
  );
  scene.add(dust);
  updaters.push((dt) => {
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) {
      arr[i * 3] += 0.12 * dt;
      arr[i * 3 + 1] += Math.sin(performance.now() * 0.0004 + i) * 0.02 * dt * 10;
      if (arr[i * 3] > 55) arr[i * 3] = -50;
    }
    dustGeo.attributes.position.needsUpdate = true;
  });

  /* ---------------- blast trigger ---------------- */
  let blastTime = 0;
  function blast() {
    blastTime = 0.001;
    shockT = 0;
    smoke.burstAll();
    flames.burstAll();
    sparks.burstAll();
    launchDebris();
  }

  updaters.push((dt) => {
    if (blastTime > 0) {
      blastTime += dt;
      if (blastTime > 0.8) blastTime = 0;
    }
    if (shockT < 1) {
      shockT += dt * 0.55;
      const s = 1 + shockT * 26;
      shock.scale.set(s, s, s);
      shock.material.opacity = Math.max(0, 0.55 * (1 - shockT));
    }
  });

  function update(dt) {
    for (const u of updaters) u(dt);
    clouds.rotation.y += dt * 0.004;
  }

  return { root, update, blast, ambulance, cots, M, blastPoint, smoke };
}
