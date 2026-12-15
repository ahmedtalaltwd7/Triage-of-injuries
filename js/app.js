import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world.js';
import { createHuman, animateHuman, lerpAngle, standUp, layDown } from './characters.js';

/* ------------------------------------------------------------------ */
/* Renderer / scene                                                   */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc9dbe8, 60, 235);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 800);
camera.position.set(4, 30, 58);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(2, 3, 2);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4;
controls.maxDistance = 110;
controls.maxPolarAngle = Math.PI * 0.492;
controls.enablePan = false;
controls.update();

/* lights */
const hemi = new THREE.HemisphereLight(0xc9e2f7, 0x6b6355, 1.35);
scene.add(hemi);
const amb = new THREE.AmbientLight(0xdfeaf4, 0.35);
scene.add(amb);

const sun = new THREE.DirectionalLight(0xfff2e0, 3.4);
sun.position.set(46, 62, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 220;
sun.shadow.camera.left = -62;
sun.shadow.camera.right = 62;
sun.shadow.camera.top = 50;
sun.shadow.camera.bottom = -42;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.035;
scene.add(sun);
scene.add(sun.target);
sun.target.position.set(-4, 0, 2);

const fill = new THREE.DirectionalLight(0xbfd9f0, 0.45);
fill.position.set(-40, 30, -30);
scene.add(fill);

const world = buildWorld(scene);

/* ------------------------------------------------------------------ */
/* People                                                             */
/* ------------------------------------------------------------------ */
const cast = [];
const actors = {};

function person(name, opts, x, z, yaw) {
  const root = new THREE.Group();
  const human = createHuman(opts);
  root.add(human);
  root.rotation.order = 'YXZ';
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  scene.add(root);
  const p = {
    name,
    root,
    human,
    home: { x, z, yaw },
    speed: opts.walkSpeed ?? 1.25,
    target: null,
    path: null,
    onArrive: null,
    faceYaw: yaw,
    lying: false,
    litter: null,
  };
  cast.push(p);
  actors[name] = p;
  return p;
}

const police = {
  skin: 0xc08a5e,
  shirt: 0x1f3350,
  pants: 0x16202c,
  cap: 0x16253a,
  vest: 0x33527a,
  belt: false,
};
const police2 = { ...police, skin: 0x8d5a34, shirt: 0x20354f, vest: 0x31507a, cap: 0x18263a };
const medic = { skin: 0xd0a077, shirt: 0xe4e6e6, pants: 0x2a3644, vest: 0xc0231c, cross: true, helmet: 0xf2f2ee };

person('guard1', { ...police, skin: 0xb87f52 }, -14, -1.5, Math.PI);
person('supervisor', { ...police2, vest: 0x2b4a70 }, -8, 3, Math.PI * 0.85);
person('guard2', { ...police, skin: 0x9a6539 }, -1, 13, Math.PI);

person('crowd1', { shirt: 0x2a6f6b, pants: 0x30343c, skin: 0xc08a5e }, -8, 16.5, 0);
person('crowd2', { shirt: 0xb2783a, pants: 0x252a33, skin: 0xd0a077 }, -5.5, 18, 0);
person('crowd3', { shirt: 0x6b4a72, pants: 0x2b2f38, skin: 0x9a6539 }, -3, 16.8, 0.2);

person('k1', { shirt: 0x8e3b34, pants: 0x2f333c, skin: 0xc08a5e, bandage: 'leg' }, 1.0, 1.0, 0);
person('k2', { shirt: 0x30506e, pants: 0x272b33, skin: 0xd0a077, bandage: 'head' }, 3.2, -0.4, 0);
person('k3', { shirt: 0x4c6142, pants: 0x2c3138, skin: 0x9a6539, bandage: 'arm', walkSpeed: 2.3 }, 4.6, 1.2, 0);
person('k4', { shirt: 0x5a5560, pants: 0x262a31, skin: 0xb87f52, bandage: 'leg' }, 0.8, -1.25, 0);

person('medic1', { ...medic, walkSpeed: 2.1 }, 13, 8, Math.PI);
person('medic2', { ...medic, skin: 0xc08a5e, walkSpeed: 2.1 }, 15, 10.5, Math.PI);

person('b1', { ...police, skin: 0xb87f52 }, 17, 4, Math.PI);
person('b2', { ...police2 }, 18.5, 5.5, Math.PI);
person('b3', { ...police, skin: 0x9a6539 }, 19.5, 7, Math.PI);
person('b4', { ...police2, skin: 0xc08a5e }, 21, 8.5, Math.PI);

person('t1', { ...medic, pose: 'kneel' }, 22.8, -1.9, Math.PI);
person('t2', { ...medic, skin: 0x9a6539 }, 25.4, -1.9, Math.PI);
person('t3', { ...police2, vest: 0x33527a }, 28.0, -1.9, Math.PI);

for (const name of ['t1', 't2', 't3']) {
  actors[name].human.userData.pose = 'treat';
}
layDown(actors.k1.root, 1.0, 1.0, 1, 0.1);
layDown(actors.k2.root, 3.2, -0.4, 1, -0.15);
layDown(actors.k3.root, 4.6, 1.2, 1, 0.2);
layDown(actors.k4.root, 0.8, -1.25, 1, -0.25);
for (const n of ['k1', 'k2', 'k3', 'k4']) {
  actors[n].lying = true;
  actors[n].human.userData.pose = 'lying';
}

/* triage tags */
const tagColors = [0xd8322a, 0xe0b52a, 0x3aaa5c, 0x1c1e23];
const tags = [];
const tagBase = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.8 });
const tagBaseLight = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.75 });
[
  ['k1', 1.0, 2.1],
  ['k2', 3.9, -0.9],
  ['k3', 5.3, 1.6],
  ['tag4', 0.6, -1.9],
].forEach(([name, x, z], i) => {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.035, 0.5),
    new THREE.MeshStandardMaterial({ color: tagColors[i], roughness: 0.5, emissive: tagColors[i], emissiveIntensity: i === 3 ? 0.05 : 0.25 })
  );
  plate.position.y = 0.02;
  g.add(plate);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.56), i === 3 ? tagBaseLight : tagBase);
  base.position.y = 0.005;
  g.add(base);
  g.position.set(x, 0.04, z);
  g.rotation.y = i * 0.4;
  g.scale.setScalar(0.001);
  scene.add(g);
  tags.push(g);
});

/* stretchers */
function makeLitter() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: 0.35, metalness: 0.75 });
  const canvasM = new THREE.MeshStandardMaterial({ color: 0x2c3c4c, roughness: 0.95 });
  for (const s of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), metal);
    pole.rotation.x = Math.PI / 2;
    pole.position.set(s * 0.29, 0.1, 0);
    g.add(pole);
  }
  for (const sz of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.6, 8), metal);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.1, sz * 1.22);
    g.add(bar);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), metal);
    leg.position.set(0, -0.02, sz * 1.22);
    g.add(leg);
  }
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 2.3), canvasM);
  bed.position.y = 0.14;
  bed.castShadow = true;
  g.add(bed);
  g.visible = false;
  scene.add(g);
  return g;
}
const litter1 = makeLitter();
const litter2 = makeLitter();

/* ------------------------------------------------------------------ */
/* Movement                                                           */
/* ------------------------------------------------------------------ */
function walkTo(p, x, z, onArrive = null) {
  p.path = [[x, z]];
  p.onArrive = onArrive;
}
function walkPath(p, pts, onArrive = null) {
  p.path = pts.slice();
  p.onArrive = onArrive;
}

function updatePerson(p, dt) {
  if (p.lying) {
    p.human.userData.speed = 0;
    return;
  }
  const root = p.root;
  let moving = false;

  if (p.path && p.path.length) {
    const [tx, tz] = p.path[0];
    const dx = tx - root.position.x;
    const dz = tz - root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.08) {
      const step = Math.min(dist, p.speed * dt);
      root.position.x += (dx / dist) * step;
      root.position.z += (dz / dist) * step;
      const yaw = Math.atan2(dx, dz);
      p.faceYaw = yaw;
      root.rotation.y = lerpAngle(root.rotation.y, yaw, 1 - Math.exp(-9 * dt));
      p.human.userData.speed = p.speed;
      moving = true;
    } else {
      p.path.shift();
      if (!p.path.length) {
        const f = p.onArrive;
        p.onArrive = null;
        p.path = null;
        if (f) f(p);
      }
    }
  }

  if (!moving) {
    p.human.userData.speed = 0;
    if (p.faceYaw != null && !p.path) {
      root.rotation.y = lerpAngle(root.rotation.y, p.faceYaw, 1 - Math.exp(-3.5 * dt));
    }
  }
}

/* ------------------------------------------------------------------ */
/* Carry teams                                                        */
/* ------------------------------------------------------------------ */
const carries = [
  {
    litter: litter1,
    victim: 'k1',
    bearers: ['b1', 'b2'],
    path: [[7, 2.6], [13, 2.4], [18, 3.0], [20.6, 3.4]],
    point: new THREE.Vector3(1, 0, 1),
    yaw: Math.PI / 2,
    speed: 1.9,
    done: false,
  },
  {
    litter: litter2,
    victim: 'k2',
    bearers: ['b3', 'b4'],
    path: [[8, -0.2], [16, 0.0], [21, 0.4], [24, 2.0], [25.2, 4.2]],
    point: new THREE.Vector3(3.2, 0, -0.4),
    yaw: Math.PI / 2,
    speed: 1.9,
    done: false,
  },
];

function carryUpdate(c, dt) {
  if (!c.active) return;
  let moving = false;
  if (c.path && c.path.length) {
    const [tx, tz] = c.path[0];
    const dx = tx - c.point.x;
    const dz = tz - c.point.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.15) {
      const step = Math.min(dist, c.speed * dt);
      c.point.x += (dx / dist) * step;
      c.point.z += (dz / dist) * step;
      c.yaw = lerpAngle(c.yaw, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt));
      moving = true;
    } else {
      c.path.shift();
      if (!c.path.length) {
        c.done = true;
        c.path = null;
        for (const b of c.bearers) {
          const p = actors[b];
          p.faceYaw = -Math.PI / 2;
        }
      }
    }
  }

  const fwdX = Math.sin(c.yaw);
  const fwdZ = Math.cos(c.yaw);
  c.litter.position.set(c.point.x, 0.72, c.point.z);
  c.litter.rotation.y = c.yaw;
  c.litter.visible = true;

  const br = c.bearers.map((n) => actors[n]);
  const slots = [
    [c.point.x + fwdX * 1.4, c.point.z + fwdZ * 1.4],
    [c.point.x - fwdX * 1.4, c.point.z - fwdZ * 1.4],
  ];
  br.forEach((b, i) => {
    const dx = slots[i][0] - b.root.position.x;
    const dz = slots[i][1] - b.root.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001) {
      const step = Math.min(d, 3.0 * dt);
      b.root.position.x += (dx / d) * step;
      b.root.position.z += (dz / d) * step;
    }
    b.root.rotation.y = lerpAngle(b.root.rotation.y, c.yaw, 1 - Math.exp(-6 * dt));
    b.human.userData.pose = 'carry';
    b.human.userData.speed = moving ? c.speed : 0;
    b.target = null;
    b.path = null;
  });
}

function putOnLitter(p, litter) {
  litter.add(p.root);
  p.root.rotation.order = 'YXZ';
  p.root.rotation.set(-Math.PI / 2, 0, 0);
  p.root.position.set(0, 0.22, 1.05);
  p.lying = true;
  p.litter = litter;
  p.human.userData.pose = 'lying';
  p.human.userData.speed = 0;
}

/* ------------------------------------------------------------------ */
/* Stage state                                                        */
/* ------------------------------------------------------------------ */
function place(p, x, z, yaw, pose = 'idle') {
  if (p.root.parent !== scene) scene.attach(p.root);
  p.root.rotation.order = 'YXZ';
  p.root.rotation.set(0, yaw, 0);
  p.root.position.set(x, 0, z);
  p.lying = false;
  p.litter = null;
  p.path = null;
  p.target = null;
  p.faceYaw = yaw;
  p.human.userData.pose = pose;
  p.human.userData.speed = 0;
}

function resetWorld() {
  for (const p of cast) {
    if (p.root.parent !== scene) scene.attach(p.root);
    p.root.rotation.order = 'YXZ';
    p.root.rotation.set(0, 0, 0);
    p.root.position.set(p.home.x, 0, p.home.z);
    p.root.scale.setScalar(1);
    p.lying = false;
    p.litter = null;
    p.path = null;
    p.target = null;
    p.onArrive = null;
    p.faceYaw = p.home.yaw;
    p.root.rotation.y = p.home.yaw;
    p.human.userData.pose = 'idle';
    p.human.userData.speed = 0;
  }
  carry1Reset();
  litter1.visible = false;
  litter2.visible = false;
  tags.forEach((t) => t.scale.setScalar(0.001));
  for (const c of carries) {
    c.path = c.startPath.slice();
    c.point.set(c.startPoint.x, 0, c.startPoint.z);
    c.yaw = Math.PI / 2;
    c.done = false;
    c.active = false;
  }
}

const carriesInit = carries.map((c) => ({
  path: c.path.slice(),
  point: c.point.clone(),
}));
carries.forEach((c, i) => {
  c.startPath = carriesInit[i].path;
  c.startPoint = carriesInit[i].point;
  c.active = false;
});

function carry1Reset() {}

let stageFlags = {};

function applyState(i) {
  resetWorld();
  stageFlags = {};
  actors.t1.human.userData.pose = 'treat';
  actors.t2.human.userData.pose = 'treat';
  actors.t3.human.userData.pose = 'treat';

  layDown(actors.k1.root, 1.0, 1.0, 1, 0.1);
  layDown(actors.k2.root, 3.2, -0.4, 1, -0.15);
  layDown(actors.k3.root, 4.6, 1.2, 1, 0.2);
  layDown(actors.k4.root, 0.8, -1.25, 1, -0.25);
  for (const n of ['k1', 'k2', 'k3', 'k4']) {
    actors[n].lying = true;
    actors[n].human.userData.pose = 'lying';
  }

  /* stage 1 & 2 */
  if (i <= 1) {
    place(actors.guard1, -14, -1.5, Math.PI);
    place(actors.supervisor, -8, 3, Math.PI * 0.85);
  } else {
    place(actors.guard1, -18, -6.5, Math.PI * 0.9, 'radio');
    place(actors.supervisor, -8, 3, Math.PI * 0.85);
  }

  /* supervisor radio from stage 3 */
  if (i >= 2) actors.supervisor.human.userData.pose = 'radio';
  if (i >= 2) actors.guard1.human.userData.pose = 'radio';

  /* stage 4 : securing */
  if (i <= 3) {
    place(actors.guard2, -1, 13, Math.PI);
    place(actors.crowd1, -8, 16.5, 0);
    place(actors.crowd2, -5.5, 18, 0);
    place(actors.crowd3, -3, 16.8, 0.2);
  } else {
    place(actors.guard2, -2.2, 10.6, 0, 'guard');
    place(actors.crowd1, -7.5, 12.8, 0);
    place(actors.crowd2, -4.6, 13.7, 0);
    place(actors.crowd3, -2.1, 13.0, 0);
  }

  /* medics & triage */
  if (i >= 5) {
    place(actors.medic1, -0.3, 2.6, Math.PI * 0.9, 'kneel');
    place(actors.medic2, 3.7, 2.7, Math.PI * 0.95, 'kneel');
    tags.forEach((t) => t.scale.setScalar(1));
  } else if (i === 4) {
    place(actors.medic1, 13, 8, Math.PI);
    place(actors.medic2, 15, 10.5, Math.PI);
  } else {
    place(actors.medic1, 13, 8, Math.PI);
    place(actors.medic2, 15, 10.5, Math.PI);
  }

  /* bearers */
  if (i >= 6) {
    litter1.visible = true;
    litter2.visible = true;
    litter1.position.set(20.6, 0.72, 3.4);
    litter1.rotation.y = Math.PI / 2;
    litter2.position.set(25.2, 0.72, 4.2);
    litter2.rotation.y = Math.PI / 2;
    putOnLitter(actors.k1, litter1);
    putOnLitter(actors.k2, litter2);
    place(actors.b1, 19.2, 3.4, -Math.PI / 2, 'carry');
    place(actors.b2, 22.0, 3.4, -Math.PI / 2, 'carry');
    place(actors.b3, 23.8, 4.2, -Math.PI / 2, 'carry');
    place(actors.b4, 26.6, 4.2, -Math.PI / 2, 'carry');
    place(actors.k3, 23.4, 6.6, Math.PI, 'idle');
    actors.k3.litter = null;
    actors.k3.lying = false;
  } else if (i === 5) {
    litter1.visible = true;
    litter2.visible = true;
    litter1.position.set(1, 0.72, 1);
    litter1.rotation.y = Math.PI / 2;
    litter2.position.set(3.2, 0.72, -0.4);
    litter2.rotation.y = Math.PI / 2;
    putOnLitter(actors.k1, litter1);
    putOnLitter(actors.k2, litter2);
    place(actors.b1, 2.4, 1, Math.PI / 2, 'carry');
    place(actors.b2, -0.4, 1, Math.PI / 2, 'carry');
    place(actors.b3, 4.6, -0.4, Math.PI / 2, 'carry');
    place(actors.b4, 1.8, -0.4, Math.PI / 2, 'carry');
    for (const c of carries) {
      c.active = true;
      c.path = c.startPath.slice();
      c.point.set(c.startPoint.x, 0, c.startPoint.z);
    }
    layDown(actors.k3.root, 4.6, 1.2, 1, 0.2);
    actors.k3.lying = true;
    actors.k3.human.userData.pose = 'lying';
  } else {
    place(actors.b1, 17, 4, Math.PI, 'guard');
    place(actors.b2, 18.5, 5.5, Math.PI, 'guard');
    place(actors.b3, 19.5, 7, Math.PI, 'guard');
    place(actors.b4, 21, 8.5, Math.PI, 'guard');
  }

  /* ambulance parking */
  if (i >= 3) {
    world.ambulance.position.set(15, 0, 22);
  } else {
    world.ambulance.position.set(36, 0, 22);
  }
}

/* ------------------------------------------------------------------ */
/* Stage script                                                       */
/* ------------------------------------------------------------------ */
const STAGES = [
  {
    title: 'وقوع الانفجار',
    desc: 'انفجار في الطابق الأرضي للمبنى. يتصاعد الدخان ويتناثر الحطام، ويُبلَّغ عن مصابين في الموقع.',
    en: 'Explosion at the ground floor. Smoke, debris and casualties reported.',
    duration: 9,
    cam: { pos: [-6, 13, 24], target: [-21, 4, -8] },
    tick(t) {
      if (!stageFlags.blast) {
        stageFlags.blast = true;
        world.blast();
      }
      if (t > 3.0 && !stageFlags.g1) {
        stageFlags.g1 = true;
        actors.guard1.faceYaw = Math.PI * 1.15;
      }
    },
  },
  {
    title: 'تحرك الحارس الأول والإبلاغ',
    desc: 'الحارس الأول يتحرك نحو المبنى ويبلّغ المشرف بموقع الانفجار ووجود مصابين اثنين.',
    en: 'First guard moves in and reports 2 casualties to the supervisor.',
    duration: 9,
    cam: { pos: [-8, 5.6, 12], target: [-17.5, 1.6, -5] },
    tick(t) {
      if (!stageFlags.walk) {
        stageFlags.walk = true;
        walkTo(actors.guard1, -18.2, -6.2, (p) => {
          p.human.userData.pose = 'radio';
          p.faceYaw = Math.PI * 0.9;
        });
      }
      if (t > 2.6) actors.guard1.human.userData.pose = 'radio';
      actors.guard1.faceYaw = Math.PI * 0.95;
      actors.supervisor.human.userData.pose = 'idle';
      actors.supervisor.faceYaw = Math.PI * 0.9;
    },
  },
  {
    title: 'المشرف يستدعي الدعم',
    desc: 'المشرف يطلب الدعم عبر اللاسلكي: فرق الإنقاذ والإسعاف، وتصل سيارة الإسعاف إلى الموقع.',
    en: 'Supervisor calls rescue and EMS support; the ambulance arrives.',
    duration: 9,
    cam: { pos: [14, 10, 30], target: [0, 2, 4] },
    tick(t) {
      actors.supervisor.human.userData.pose = 'radio';
      actors.supervisor.faceYaw = Math.PI * 0.95;
      const k = Math.min(1, t / 5.5);
      const e = k * k * (3 - 2 * k);
      world.ambulance.position.x = 36 - 21 * e;
      if (t > 5.4 && !stageFlags.arrived) {
        stageFlags.arrived = true;
        actors.medic1.faceYaw = Math.PI * 0.8;
        actors.medic2.faceYaw = Math.PI * 0.9;
      }
    },
  },
  {
    title: 'تأمين الموقع ومنع الدخول',
    desc: 'حارس يؤمّن المكان بحواجز وشريط تحذيري، ويمنع الجمهور من الدخول إلى منطقة الخطر.',
    en: 'Guard secures the area with barriers and denies entry.',
    duration: 9,
    cam: { pos: [-2, 6.5, 24], target: [-3, 1.2, 11] },
    tick(t) {
      if (!stageFlags.secure) {
        stageFlags.secure = true;
        walkTo(actors.guard2, -2.2, 10.9, (p) => {
          p.human.userData.pose = 'guard';
          p.faceYaw = 0;
        });
        walkTo(actors.crowd1, -7.6, 12.9, (p) => (p.faceYaw = 0));
        walkTo(actors.crowd2, -4.7, 13.8, (p) => (p.faceYaw = 0));
        walkTo(actors.crowd3, -2.2, 13.1, (p) => (p.faceYaw = 0));
      }
      if (t > 4) {
        actors.guard2.human.userData.pose = 'guard';
        actors.guard2.faceYaw = Math.PI;
      }
    },
  },
  {
    title: 'فحص وفرز المصابين (Triage)',
    desc: 'ضابطان يفحصان المصابين ويضعان علامات الفرز بالألوان: أحمر للحالة الحرجة، أصفر للمتوسطة، أخضر للمشي، أسود للمتوفى.',
    en: 'Officers assess casualties and apply colour triage tags.',
    duration: 10,
    cam: { pos: [6.5, 4.6, 11], target: [2.2, 0.7, 1.0] },
    tick(t) {
      if (!stageFlags.triage) {
        stageFlags.triage = true;
        walkTo(actors.medic1, -0.4, 2.7, (p) => {
          p.human.userData.pose = 'kneel';
          p.faceYaw = Math.PI * 0.9;
        });
        walkTo(actors.medic2, 3.7, 2.7, (p) => {
          p.human.userData.pose = 'kneel';
          p.faceYaw = Math.PI * 1.05;
        });
      }
      const s = Math.min(1, Math.max(0, (t - 1.5) / 1.2));
      const e = s * s * (3 - 2 * s);
      tags.forEach((tag, i) => {
        const d = Math.min(1, Math.max(0, (t - 2 - i * 0.7) / 0.8));
        tag.scale.setScalar(Math.max(0.001, d * e));
        tag.position.y = 0.04 + (1 - d) * 1.2;
      });
    },
  },
  {
    title: 'نقل المصابين حسب الأولوية',
    desc: 'فرق النقالات تنقل المصابين حسب الأولوية، والمصاب القادر على المشي يتجه إلى المنطقة الخضراء.',
    en: 'Stretcher teams move casualties by priority; walking wounded go to the green zone.',
    duration: 15,
    cam: { pos: [6, 8, 18], target: [15, 1.2, 3] },
    tick(t) {
      actors.k1.root.getWorldPosition(_a);
      actors.k2.root.getWorldPosition(_b);
      const mx = (_a.x + _b.x) / 2;
      const mz = (_a.z + _b.z) / 2;
      camGoal.pos.set(mx - 7, 8.5, mz + 15);
      camGoal.target.set(mx + 1.5, 1.2, mz + 0.5);
      if (!stageFlags.walker) {
        stageFlags.walker = true;
        const k3 = actors.k3;
        k3.lying = false;
        standUp(k3.root, 4.6, 1.2, Math.PI / 2);
        k3.human.userData.pose = 'idle';
        walkPath(
          k3,
          [[8, 10], [12, 15], [18, 10], [23, 6], [23.4, 6.6]],
          (p) => {
            p.human.userData.pose = 'idle';
            p.faceYaw = Math.PI * 0.8;
          }
        );
      }
    },
  },
  {
    title: 'منطقة الخيام والإسعافات الأولية',
    desc: 'أربع خيام بألوان الفرز (أحمر، أصفر، أخضر، أسود)، وثلاثة حراس يقدمون الإسعافات الأولية للمصابين تحت إشراف فريق المسعفين.',
    en: 'Four tents in triage colours (red, yellow, green, black); three guards give first aid, supervised by medics.',
    duration: 10,
    cam: { pos: [8, 11, 26], target: [27, 1.4, 1] },
    tick(t) {
      actors.t1.human.userData.pose = 'treat';
      actors.t2.human.userData.pose = 'treat';
      actors.t3.human.userData.pose = 'treat';
      actors.t1.faceYaw = Math.PI;
      actors.t2.faceYaw = Math.PI;
      actors.t3.faceYaw = Math.PI;
      if (t > 1.2) {
        actors.k3.human.userData.pose = 'sit';
      }
    },
  },
];

/* ------------------------------------------------------------------ */
/* Playback                                                           */
/* ------------------------------------------------------------------ */
const state = { index: 0, time: 0, playing: false, speed: 1 };

const camGoal = {
  pos: new THREE.Vector3(-13, 8, 9),
  target: new THREE.Vector3(-21, 4, -9),
};
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
camera.position.set(6, 34, 62);
controls.target.set(2, 3, 2);
let camLocked = true;

controls.addEventListener('start', () => {
  camLocked = false;
});

const glide = (v, t, k) => v.lerp(t, 1 - Math.exp(-k));

function goToStage(i, play = true) {
  state.index = Math.max(0, Math.min(STAGES.length - 1, i));
  state.time = 0;
  const st = STAGES[state.index];
  applyState(state.index);
  camGoal.pos.fromArray(st.cam.pos);
  camGoal.target.fromArray(st.cam.target);
  camLocked = true;
  state.playing = play;
  updateHud();
}

/* ------------------------------------------------------------------ */
/* HUD                                                                */
/* ------------------------------------------------------------------ */
const stepsEl = document.getElementById('steps');
const timelineEl = document.getElementById('timeline');
const playBtn = document.getElementById('play');
const speedBtn = document.getElementById('speed');
const statusText = document.getElementById('statusText');

STAGES.forEach((st, i) => {
  const b = document.createElement('button');
  b.className = 'step';
  b.innerHTML = `<span class="n">${i + 1}</span><span>${st.title}</span>`;
  b.addEventListener('click', () => goToStage(i, true));
  stepsEl.appendChild(b);

  const seg = document.createElement('div');
  seg.className = 'seg';
  seg.innerHTML = '<div class="fill"></div>';
  seg.addEventListener('click', () => goToStage(i, true));
  timelineEl.appendChild(seg);
});

const stepEls = [...stepsEl.querySelectorAll('.step')];
const segEls = [...timelineEl.querySelectorAll('.seg')];

function updateHud() {
  const st = STAGES[state.index];
  document.getElementById('stageNum').textContent = state.index + 1;
  document.getElementById('stageTitle').textContent = st.title;
  document.getElementById('stageDesc').textContent = st.desc;
  document.getElementById('stageEn').textContent = st.en;
  stepEls.forEach((el, i) => {
    el.classList.toggle('active', i === state.index);
    el.classList.toggle('done', i < state.index);
  });
  segEls.forEach((el, i) => {
    el.classList.toggle('active', i === state.index);
    el.classList.toggle('done', i < state.index);
  });
  playBtn.textContent = state.playing ? 'إيقاف' : 'تشغيل';
  statusText.textContent = state.playing ? 'قيد التشغيل' : 'متوقف';
}

function advance() {
  if (state.index < STAGES.length - 1) {
    goToStage(state.index + 1, true);
  } else {
    state.playing = false;
    updateHud();
  }
}

playBtn.addEventListener('click', () => {
  if (!state.playing && state.index === STAGES.length - 1 && state.time >= STAGES[state.index].duration - 0.1) {
    goToStage(0, true);
    return;
  }
  state.playing = !state.playing;
  updateHud();
});
document.getElementById('next').addEventListener('click', () => goToStage(state.index + 1, true));
document.getElementById('prev').addEventListener('click', () => goToStage(state.index - 1, true));
document.getElementById('restart').addEventListener('click', () => goToStage(0, true));
speedBtn.addEventListener('click', () => {
  state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 0.5 : 1;
  speedBtn.textContent = '×' + state.speed;
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    playBtn.click();
  } else if (e.code === 'ArrowLeft') {
    goToStage(state.index + 1, true);
  } else if (e.code === 'ArrowRight') {
    goToStage(state.index - 1, true);
  }
});

/* ------------------------------------------------------------------ */
/* Loop                                                               */
/* ------------------------------------------------------------------ */
const clock = new THREE.Clock();

function animate() {
  const dtRaw = Math.min(clock.getDelta(), 0.05);
  const dt = dtRaw * state.speed;

  world.update(dtRaw);

  if (state.playing) {
    state.time += dt;
    const st = STAGES[state.index];
    st.tick(state.time, dt);
    if (state.time >= st.duration) advance();
  } else {
    STAGES[state.index].tick(state.time, 0);
  }

  for (const p of cast) {
    if (p.litter && p.litter.visible) {
      p.human.userData.speed = 0;
      continue;
    }
    updatePerson(p, dt);
  }
  for (const c of carries) {
    if (c.active && state.index === 5) carryUpdate(c, dt);
  }
  for (const p of cast) animateHuman(p.human, dtRaw);

  // stage progress bars
  const st = STAGES[state.index];
  const p0 = Math.min(1, state.time / st.duration);
  segEls.forEach((el, i) => {
    const fill = el.firstElementChild;
    if (i < state.index) fill.style.width = '100%';
    else if (i === state.index) fill.style.width = `${p0 * 100}%`;
    else fill.style.width = '0%';
  });

  // camera
  if (camLocked) {
    glide(camera.position, camGoal.pos, 2.2);
    glide(controls.target, camGoal.target, 2.6);
  }
  controls.update();

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* debug hook: lets a paused tab step the simulation forward */
window.__sim = {
  scene,
  camera,
  controls,
  world,
  actors,
  goToStage,
  state,
  STAGES,
  THREE,
  step(dt = 1 / 30, n = 1, draw = true) {
    for (let i = 0; i < n; i++) {
      state.time += dt;
      const st = STAGES[state.index];
      st.tick(state.time, dt);
      for (const p of cast) {
        if (p.litter && p.litter.visible) continue;
        updatePerson(p, dt);
      }
      for (const c of carries) if (c.active && state.index === 5) carryUpdate(c, dt);
      for (const p of cast) animateHuman(p.human, dt);
      world.update(dt);
    }
    if (draw) renderer.render(scene, camera);
    return +state.time.toFixed(2);
  },
};

/* start */
renderer.compile(scene, camera);
requestAnimationFrame(animate);
requestAnimationFrame(() => {
  const el = document.getElementById('loading');
  el.classList.add('hide');
  setTimeout(() => (el.style.display = 'none'), 900);
});

goToStage(0, true);
