import * as THREE from 'three';

const mat = (color, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;

export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/* ------------------------------------------------------------------ */
/* Human figure: ~1.75 m, jointed for walking / kneeling / lying      */
/* ------------------------------------------------------------------ */
export function createHuman(o = {}) {
  const k = (o.height ?? 1.75) / 1.75;
  const root = new THREE.Group();
  const rig = {};

  const skinM = mat(o.skin ?? 0xc98e63, 0.66);
  const shirtM = mat(o.shirt ?? 0x2b3a4a, 0.85);
  const pantsM = mat(o.pants ?? 0x1a2230, 0.9);
  const shoeM = mat(o.shoe ?? 0x141619, 0.55, 0.08);
  const hairM = mat(o.hair ?? 0x1a1411, 0.9);
  const gearM = mat(o.gear ?? 0x22262b, 0.7);
  const skinHeadM = skinM;

  const hips = new THREE.Group();
  hips.position.y = 0.92 * k;
  root.add(hips);
  rig.hips = hips;

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.147 * k, 0.07 * k, 4, 14), pantsM);
  pelvis.scale.z = 0.72;
  pelvis.castShadow = true;
  hips.add(pelvis);

  const torso = new THREE.Group();
  hips.add(torso);
  rig.torso = torso;

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.158 * k, 0.30 * k, 6, 18), shirtM);
  chest.position.y = 0.28 * k;
  chest.scale.set(1, 1, 0.66);
  chest.castShadow = true;
  torso.add(chest);

  // collar / neck base
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * k, 0.132 * k, 0.06 * k, 14), shirtM);
  collar.position.y = 0.475 * k;
  torso.add(collar);

  if (o.vest) {
    const vestM = mat(o.vest, 0.82);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.332 * k, 0.42 * k, 0.235 * k), vestM);
    vest.position.y = 0.275 * k;
    vest.castShadow = true;
    torso.add(vest);
    const stripeM = new THREE.MeshStandardMaterial({
      color: 0xe6ecef,
      roughness: 0.32,
      metalness: 0.15,
      emissive: 0x2b3339,
    });
    for (const yy of [0.135, 0.4]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.336 * k, 0.042 * k, 0.239 * k), stripeM);
      s.position.y = yy * k;
      torso.add(s);
    }
  }

  if (o.belt) {
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.30 * k, 0.05 * k, 0.22 * k),
      mat(0x2a2d33, 0.5, 0.25)
    );
    belt.position.y = 0.03 * k;
    hips.add(belt);
  }

  // ----- legs -----
  const makeLeg = (side) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.098 * k, 0, 0);
    hips.add(thigh);
    const tm = new THREE.Mesh(new THREE.CapsuleGeometry(0.084 * k, 0.25 * k, 4, 12), pantsM);
    tm.position.y = -0.22 * k;
    tm.castShadow = true;
    thigh.add(tm);

    const shin = new THREE.Group();
    shin.position.y = -0.44 * k;
    thigh.add(shin);
    const sm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068 * k, 0.28 * k, 4, 12), pantsM);
    sm.position.y = -0.22 * k;
    sm.castShadow = true;
    shin.add(sm);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.105 * k, 0.075 * k, 0.245 * k), shoeM);
    foot.position.set(0, -0.405 * k, 0.045 * k);
    foot.castShadow = true;
    shin.add(foot);
    return { thigh, shin, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  rig.legL = legL;
  rig.legR = legR;

  // ----- arms -----
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.207 * k, 0.475 * k, 0);
    torso.add(shoulder);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.072 * k, 14, 10), shirtM);
    cap.scale.set(1, 1, 0.9);
    shoulder.add(cap);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.057 * k, 0.19 * k, 4, 12), shirtM);
    upper.position.y = -0.135 * k;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28 * k;
    shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.049 * k, 0.19 * k, 4, 12), skinM);
    fore.position.y = -0.125 * k;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058 * k, 12, 10), skinM);
    hand.position.y = -0.255 * k;
    hand.scale.set(0.85, 1.15, 0.6);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  rig.armL = armL;
  rig.armR = armR;

  // ----- head -----
  const head = new THREE.Group();
  head.position.y = 0.665 * k;
  torso.add(head);
  rig.head = head;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * k, 0.062 * k, 0.10 * k, 12), skinM);
  neck.position.y = -0.075 * k;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.113 * k, 24, 18), skinHeadM);
  skull.scale.set(0.94, 1.07, 0.99);
  skull.position.y = 0.02 * k;
  skull.castShadow = true;
  head.add(skull);

  // ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026 * k, 8, 8), skinM);
    ear.position.set(s * 0.104 * k, 0.01 * k, 0.005 * k);
    ear.scale.set(0.5, 1, 0.8);
    head.add(ear);
  }

  // eyes, brows, nose, mouth
  const darkM = mat(0x120f0d, 0.35);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0155 * k, 10, 10), mat(0xf2efe9, 0.3));
    eye.position.set(s * 0.041 * k, 0.024 * k, 0.095 * k);
    eye.scale.set(1, 0.72, 0.6);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * k, 8, 8), darkM);
    pupil.position.set(s * 0.041 * k, 0.024 * k, 0.104 * k);
    head.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048 * k, 0.008 * k, 0.012 * k), hairM);
    brow.position.set(s * 0.043 * k, 0.055 * k, 0.1 * k);
    head.add(brow);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017 * k, 0.055 * k, 8), skinM);
  nose.rotation.x = Math.PI / 2.05;
  nose.position.set(0, 0.004 * k, 0.108 * k);
  head.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.042 * k, 0.009 * k, 0.01 * k), mat(0x7d4a44, 0.6));
  mouth.position.set(0, -0.045 * k, 0.1 * k);
  head.add(mouth);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.12 * k, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairM
  );
  hair.position.y = 0.024 * k;
  hair.scale.set(0.96, 1.07, 1.0);
  head.add(hair);

  if (o.cap) {
    const capM = mat(o.cap, 0.7);
    hair.visible = false;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.122 * k, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      capM
    );
    dome.position.y = 0.028 * k;
    head.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * k, 0.1 * k, 0.014 * k, 20), capM);
    brim.position.set(0, 0.032 * k, 0.093 * k);
    brim.scale.z = 1.35;
    head.add(brim);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.032 * k, 0.032 * k, 0.008 * k), mat(0xc9a63c, 0.35, 0.6));
    badge.position.set(0, 0.055 * k, 0.113 * k);
    head.add(badge);
  }

  if (o.helmet) {
    const helM = mat(o.helmet, 0.55);
    hair.visible = false;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.132 * k, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      helM
    );
    dome.position.y = 0.01 * k;
    head.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.122 * k, 0.013 * k, 8, 22), helM);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.017 * k;
    head.add(rim);
  }

  if (o.glasses) {
    const gM = mat(0x161a1e, 0.3, 0.4);
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024 * k, 12), gM);
      lens.position.set(s * 0.042 * k, 0.024 * k, 0.108 * k);
      head.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03 * k, 0.006 * k, 0.008 * k), gM);
    bridge.position.set(0, 0.028 * k, 0.112 * k);
    head.add(bridge);
  }

  // ----- injury bandage (optional) -----
  if (o.bandage) {
    const bandM = mat(0xe9e3d8, 0.85);
    const band = (r, hgt) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 12), bandM);
    if (o.bandage === 'head') {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.112 * k, 0.021 * k, 8, 20), bandM);
      b.rotation.x = Math.PI / 2;
      b.position.y = 0.05 * k;
      head.add(b);
    } else if (o.bandage === 'arm') {
      const b = band(0.058 * k, 0.14 * k);
      b.position.y = -0.17 * k;
      armR.elbow.add(b);
    } else {
      const b = band(0.079 * k, 0.15 * k);
      b.position.y = -0.24 * k;
      b.rotation.z = 0.25;
      legR.shin.add(b);
    }
  }

  // ----- reflective vest cross for medics -----
  if (o.cross) {
    const crossM = new THREE.MeshStandardMaterial({ color: 0xd2261e, roughness: 0.6 });
    for (const s of [-1, 1]) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.105 * k, 0.03 * k, 0.006 * k), crossM);
      v.position.set(0, 0.3 * k, s * 0.121 * k);
      torso.add(v);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.03 * k, 0.105 * k, 0.006 * k), crossM);
      h.position.set(0, 0.3 * k, s * 0.122 * k);
      torso.add(h);
    }
  }

  root.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = false;
    }
  });

  const userData = {
    rig,
    k,
    pose: 'idle',
    speed: 0,
    phase: Math.random() * Math.PI * 2,
    gait: 0,
    radio: false,
  };
  root.userData = userData;
  root.userData.rig = rig;
  return root;
}

/* ------------------------------------------------------------------ */
/* Pose + locomotion animation                                        */
/* ------------------------------------------------------------------ */
function approach(obj, key, value, t) {
  obj[key] += (value - obj[key]) * t;
}

export function animateHuman(h, dt) {
  const u = h.userData;
  const rig = u.rig;
  const k = u.k;
  const speed = u.speed || 0;
  const gaitTarget = clamp(speed / 1.25, 0, 1);
  u.gait = lerp(u.gait, gaitTarget, 1 - Math.exp(-7 * dt));
  u.phase += dt * (2.4 + speed * 2.2);
  const g = u.gait;
  const ph = u.phase;
  const s = Math.sin(ph);
  const pose = u.pose || 'idle';
  const lying = pose === 'lying';
  const smooth = 1 - Math.exp(-(lying ? 6 : 12) * dt);

  let thighL = s * 0.6 * g;
  let thighR = -s * 0.6 * g;
  let shinL = Math.max(0, -s) * 1.0 * g;
  let shinR = Math.max(0, s) * 1.0 * g;
  let armLx = -s * 0.5 * g;
  let armRx = s * 0.5 * g;
  let armLz = 0.08;
  let armRz = -0.08;
  let elbowL = -0.18 - Math.max(0, s) * 0.3 * g;
  let elbowR = -0.18 - Math.max(0, -s) * 0.3 * g;
  let hipsY = 0.92 * k + Math.abs(Math.cos(ph)) * 0.022 * g;
  let torsoX = 0.03 * g;
  let headX = 0;
  let headY = 0;
  let torsoY = 0;

  if (pose === 'radio') {
    armRx = -1.55;
    armRz = -0.5;
    elbowR = -1.35;
    armLx = -0.12;
    elbowL = -0.3;
    headY = -0.15;
  } else if (pose === 'kneel') {
    thighL = -1.45;
    shinL = 1.45;
    thighR = -0.85;
    shinR = 1.5;
    hipsY = 0.55 * k;
    torsoX = 0.22;
    armLx = -0.85;
    armRx = -0.85;
    elbowL = -0.7;
    elbowR = -0.7;
    headX = 0.2;
    armLz = 0.12;
    armRz = -0.12;
  } else if (pose === 'treat') {
    hipsY = 0.5 * k;
    thighL = -1.5;
    shinL = 1.5;
    thighR = -0.9;
    shinR = 1.55;
    torsoX = 0.3;
    armLx = -1.05;
    armRx = -1.25;
    elbowL = -0.55;
    elbowR = -0.85;
    headX = 0.42;
    armLz = 0.05;
    armRz = -0.05;
  } else if (pose === 'carry') {
    armLx = -0.62;
    armRx = -0.62;
    elbowL = -0.5;
    elbowR = -0.5;
    armLz = -0.14;
    armRz = 0.14;
  } else if (pose === 'guard') {
    armLx = -0.15;
    armRx = -0.15;
    armLz = 0.2;
    armRz = -0.2;
    elbowL = -0.5;
    elbowR = -0.5;
    torsoX = 0;
    hipsY = 0.92 * k;
    thighL = 0.03;
    thighR = -0.03;
    shinL = 0.02;
    shinR = 0.02;
    headX = -0.06;
  } else if (pose === 'sit') {
    hipsY = 0.52 * k;
    thighL = -1.5;
    thighR = -1.5;
    shinL = 1.45;
    shinR = 1.45;
    armLx = -0.6;
    armRx = -0.6;
    elbowL = -0.7;
    elbowR = -0.7;
    torsoX = 0.06;
  } else if (lying) {
    hipsY = 0.92 * k;
    thighL = 0.06;
    thighR = -0.06;
    shinL = 0.04;
    shinR = -0.04;
    armLx = 0;
    armRx = 0;
    armLz = 0.12;
    armRz = -0.12;
    elbowL = -0.12;
    elbowR = -0.12;
    torsoX = 0;
    headX = 0;
  }

  approach(rig.legL.thigh.rotation, 'x', thighL, smooth);
  approach(rig.legR.thigh.rotation, 'x', thighR, smooth);
  approach(rig.legL.shin.rotation, 'x', shinL, smooth);
  approach(rig.legR.shin.rotation, 'x', shinR, smooth);
  approach(rig.armL.shoulder.rotation, 'x', armLx, smooth);
  approach(rig.armR.shoulder.rotation, 'x', armRx, smooth);
  approach(rig.armL.shoulder.rotation, 'z', armLz, smooth);
  approach(rig.armR.shoulder.rotation, 'z', armRz, smooth);
  approach(rig.armL.elbow.rotation, 'x', elbowL, smooth);
  approach(rig.armR.elbow.rotation, 'x', elbowR, smooth);
  approach(rig.hips.position, 'y', hipsY, smooth);
  approach(rig.torso.rotation, 'x', torsoX, smooth);
  approach(rig.torso.rotation, 'y', torsoY, smooth);
  approach(rig.head.rotation, 'x', headX + Math.sin(ph * 0.7) * 0.02, smooth);
  approach(rig.head.rotation, 'y', headY, smooth);

  // subtle idle breathing
  if (g < 0.1 && !lying && pose !== 'kneel' && pose !== 'treat' && pose !== 'sit') {
    const br = Math.sin(performance.now() * 0.0016 + u.phase) * 0.02;
    rig.torso.scale.set(1 + br * 0.02, 1 + br * 0.012, 1 + br * 0.02);
  } else {
    rig.torso.scale.set(1, 1, 1);
  }
}

/* ------------------------------------------------------------------ */
/* Placement helpers                                                  */
/* ------------------------------------------------------------------ */
export function standUp(root, x, z, yaw) {
  root.rotation.order = 'YXZ';
  root.rotation.set(0, yaw, 0);
  root.position.set(x, 0, z);
}

// head direction vector (dx, dz), body lies flat on the ground
export function layDown(root, x, z, dx, dz, y = 0.15) {
  const th = Math.atan2(-dx, -dz);
  root.rotation.order = 'YXZ';
  root.rotation.set(-Math.PI / 2, th, 0);
  root.position.set(x, y, z);
}
