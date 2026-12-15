import * as THREE from 'three';

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(canvas, repeat = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

export function asphaltTexture() {
  const size = 512;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  g.fillStyle = '#5f6165';
  g.fillRect(0, 0, size, size);

  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 34;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n + 2;
  }
  g.putImageData(img, 0, 0);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.7 + 0.3;
    const light = Math.random() < 0.55;
    const v = light ? 135 + Math.random() * 80 : 55 + Math.random() * 45;
    g.fillStyle = `rgba(${v},${v},${v + 3},${0.18 + Math.random() * 0.5})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    let a = Math.random() * Math.PI * 2;
    g.strokeStyle = `rgba(18,18,20,${0.25 + Math.random() * 0.45})`;
    g.lineWidth = 0.6 + Math.random() * 1.4;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 6 + Math.floor(Math.random() * 8);
    for (let s = 0; s < steps; s++) {
      a += (Math.random() - 0.5) * 1.2;
      x += Math.cos(a) * (6 + Math.random() * 14);
      y += Math.sin(a) * (6 + Math.random() * 14);
      g.lineTo(x, y);
    }
    g.stroke();
  }

  return finish(c, 95);
}

export function tapeTexture() {
  const size = 128;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  g.fillStyle = '#f2f2ef';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#e8551f';
  g.save();
  g.translate(-size, 0);
  g.rotate(-Math.PI / 4);
  for (let x = 0; x < size * 3; x += 44) {
    g.fillRect(x, -size, 22, size * 3);
  }
  g.restore();
  return finish(c, 1);
}

export function crescentTexture() {
  const size = 256;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.fillStyle = '#c6231b';
  g.beginPath();
  g.arc(128, 128, 92, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(162, 106, 76, 0, Math.PI * 2);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#c6231b';
  g.beginPath();
  const star = (cx, cy, r, rot) => {
    g.moveTo(cx + Math.cos(rot) * r, cy + Math.sin(rot) * r);
    for (let i = 1; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.45;
      const a = rot + (i * Math.PI) / 5;
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
  };
  star(178, 168, 22, -Math.PI / 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function smokeTexture() {
  const size = 128;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const x = 64 + (Math.random() - 0.5) * 70;
    const y = 64 + (Math.random() - 0.5) * 70;
    const r = 8 + Math.random() * 22;
    const gg = g.createRadialGradient(x, y, 0, x, y, r);
    gg.addColorStop(0, 'rgba(255,255,255,0.28)');
    gg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function flameTexture() {
  const size = 128;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 1, 64, 64, 60);
  grd.addColorStop(0, 'rgba(255,246,210,1)');
  grd.addColorStop(0.28, 'rgba(255,196,80,0.95)');
  grd.addColorStop(0.62, 'rgba(238,105,24,0.55)');
  grd.addColorStop(1, 'rgba(120,20,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function softDotTexture() {
  const size = 128;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function radialFadeTexture(solid = 0.64) {
  const size = 256;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  // solid out to `solid` of the radius, then fades to transparent at the edge
  const grd = g.createRadialGradient(size / 2, size / 2, (size * 0.5) * solid, size / 2, size / 2, size * 0.5);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(1, '#000000');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = finish(c, 1);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function greenZoneTexture() {
  const size = 256;
  const c = makeCanvas(size);
  const g = c.getContext('2d');
  g.fillStyle = '#6c8a55';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random();
    g.fillStyle = v > 0.5 ? 'rgba(120,150,90,0.5)' : 'rgba(70,92,55,0.5)';
    g.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  return finish(c, 6);
}
