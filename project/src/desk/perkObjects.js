import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DESK_X, DESK_Z } from '../scene/model.js';
import { surface, gradient } from '../shared/drawings.js';
import { milestones } from '../refinement/archive.js';

// Positions are local to the desk. y describes the centre for projection,
// while the animation pivot of each prop sits on the desktop.
export const perks = [
  { id: 'eraser', step: 2, x: -0.207, y: 0.009, z: 0.36, width: 0.078, depth: 0.034 },
  { id: 'trap', step: 5, x: 0.155, y: 0.012, z: 0.36, width: 0.112, depth: 0.024 },
].map((perk) => ({
  ...perk,
  get label() {
    return milestones[this.step];
  },
}));

function sleeve(c) {
  c.fillStyle = '#22628b';
  c.fillRect(0, 0, 320, 200);
  c.fillStyle = '#cce7de';
  for (const x of [15, 28, 288, 301]) c.fillRect(x, 0, 5, 200);
  c.fillStyle = '#fff5d9';
  c.textAlign = 'center';
  c.font = 'bold 87px Arial, sans-serif';
  c.fillText('MDR', 160, 131);
}

// Alternating twill, repeated seamlessly around the open-ended tube.
function weave(c) {
  c.fillStyle = '#683630';
  c.fillRect(0, 0, 640, 480);
  for (let i = 0; i <= 16; i++) {
    for (let j = i % 2; j <= 12; j += 2) {
      c.save();
      c.translate(i * 40, j * 40);
      c.rotate(((i % 2 ? 1 : -1) * Math.PI) / 4);
      c.fillStyle = (i % 2 ? ['#d85c37', '#257a85'] : ['#ffdb8a', '#fff2cb'])[((i + j) / 2) % 2];
      c.fillRect(-28, -28, 56, 56);
      c.fillStyle = '#ffffff45';
      c.fillRect(-27, -26, 54, 5);
      c.fillStyle = '#48231549';
      c.fillRect(-27, 21, 54, 6);
      c.restore();
    }
  }
}

function texture(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function add(parent, geo, props, x, y, z) {
  const m = new T.Mesh(geo, new T.MeshPhongMaterial({ shininess: 12, ...props }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function eraser(parent) {
  parent.rotation.y = 0.17;
  add(parent, new RoundedBoxGeometry(0.078, 0.016, 0.032, 3, 0.003), { color: 0xf5edd3 }, 0, 0.009, 0);
  add(parent, new RoundedBoxGeometry(0.05, 0.018, 0.034, 2, 0.0016), { color: 0x225d85 }, 0.006, 0.009, 0);
  add(
    parent,
    new T.PlaneGeometry(0.047, 0.031),
    { map: texture(surface(320, 200, sleeve)) },
    0.006,
    0.0181,
    0,
  ).rotation.x = -Math.PI / 2;
}
function trap(parent) {
  parent.rotation.y = -0.13;
  const cloth = surface(480, 640, (c) => {
    c.translate(0, 640);
    c.rotate(-Math.PI / 2);
    weave(c);
  });
  const profile = Array.from(
    { length: 17 },
    (_, i) => new T.Vector2(0.0104 + 0.0013 * Math.cos((i * Math.PI) / 8), (i - 8) * 0.00675),
  );
  add(parent, new T.LatheGeometry(profile, 32), { map: texture(cloth) }, 0, 0.012, 0).rotation.z =
    -Math.PI / 2;
  add(
    parent,
    new T.CylinderGeometry(0.009, 0.009, 0.109, 32, 1, true),
    { color: 0x7c482a, side: T.BackSide },
    0,
    0.012,
    0,
  ).rotation.z = -Math.PI / 2;
  for (const x of [-0.054, 0.054]) {
    add(parent, new T.TorusGeometry(0.0104, 0.0016, 8, 32), { color: 0xe5a64e }, x, 0.012, 0).rotation.y =
      Math.PI / 2;
  }
}

export function makePerks(scene) {
  const shade = texture(
    surface(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#112127c0');
      g.addColorStop(0.55, '#14262784');
      g.addColorStop(1, '#14262700');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  );
  const objects = {};
  for (const { id, x, z, width, depth } of perks) {
    const root = new T.Group(),
      body = new T.Group();
    root.name = root.userData.hit = id;
    root.visible = false;
    root.position.set(DESK_X + x, 0, DESK_Z + z);
    root.add(body);
    (id === 'eraser' ? eraser : trap)(body);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(width * 1.45, depth * 1.75),
      new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.002, 0.0006, 0.003);
    shadow.renderOrder = 5;
    body.add(shadow);
    // Keep this target opaque to the raycaster but invisible to the renderer.
    // Its back edge remains in front of the keyboard, even for the rotated eraser.
    const target = new T.Mesh(
      new T.BoxGeometry(width + 0.028, 0.032, 0.055),
      new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    );
    target.position.y = 0.016;
    root.add(target);
    scene.add(root);
    objects[id] = root;
  }
  return objects;
}

// A projected counterpart for the still-photo desk on devices without WebGL.
export function paintPerk(canvas, id) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.scale(canvas.width / 360, canvas.height / 160);
  c.translate(180, 80);
  c.rotate(id === 'eraser' ? -0.11 : 0.08);
  c.shadowColor = '#11212ad1';
  c.shadowBlur = 15;
  c.shadowOffsetY = 9;
  c.fillStyle = '#6d6652';
  c.beginPath();
  if (id === 'eraser') {
    c.roundRect(-149, -16, 298, 58, 15);
  } else {
    c.moveTo(-155, -38);
    c.quadraticCurveTo(0, -21, 155, -38);
    c.lineTo(155, 38);
    c.quadraticCurveTo(0, 21, -155, 38);
    c.closePath();
  }
  c.fill();
  c.shadowColor = 'transparent';
  if (id === 'eraser') {
    c.fillStyle = gradient(c, 0, -14, 0, 54, ['#ede3cb', '#afa997']);
    c.beginPath();
    c.roundRect(-155, -29, 310, 84, 11);
    c.fill();
    c.fillStyle = '#fff7dd';
    c.beginPath();
    c.roundRect(-155, -55, 310, 74, 12);
    c.fill();
    c.fillStyle = '#113e60';
    c.fillRect(-76, -53, 199, 111);
    c.translate(-76, -59);
    c.scale(199 / 320, 78 / 200);
    sleeve(c);
  } else {
    c.save();
    c.clip();
    c.translate(-160, -92);
    c.scale(0.5, 0.38);
    weave(c);
    c.restore();
    c.fillStyle = gradient(c, 0, -38, 0, 38, ['#72380777', '#fff5c52e', '#ffffff00', '#46170b92']);
    c.globalCompositeOperation = 'source-atop';
    c.fillRect(-155, -38, 310, 76);
    c.globalCompositeOperation = 'source-over';
    for (const x of [-155, 155]) {
      c.fillStyle = '#eeb359';
      c.beginPath();
      c.ellipse(x, 0, 10, 39, 0, 0, 2 * Math.PI);
      c.fill();
    }
    c.fillStyle = '#764126';
    c.beginPath();
    c.ellipse(-158, 0, 6, 32, 0, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}
