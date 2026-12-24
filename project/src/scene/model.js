import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface, logo, noise, random, gradient, landscape } from '../shared/drawings.js';
const pi = Math.PI,
  v = (...p) => new T.Vector3(...p);
const materials = new Map(),
  boxes = new Map();
function mat(col, shine = 16, spec = 0x14191a, props = {}) {
  if (col?.isMaterial) return col;
  if (typeof col === 'string' && materials.has(col)) return materials.get(col);
  const m = new T.MeshPhongMaterial({ color: col, shininess: shine, specular: spec, ...props });
  if (typeof col === 'string') materials.set(col, m);
  return m;
}
function tex(canvas) {
  let t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function basic(p) {
  return new T.MeshBasicMaterial(p);
}
function printed(w, h, p, unlit = false) {
  let map = tex(surface(w, h, p));
  return unlit ? basic({ map }) : mat(0xffffff, 12, 0x070808, { map });
}
function group(parent, x = 0, y = 0, z = 0, hit) {
  let o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  if (hit) o.userData.hit = hit;
  return o;
}
function mesh(parent, geo, m, x, y, z, shadow = true) {
  let o = new T.Mesh(geo, mat(m));
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  parent.add(o);
  return o;
}
function box(p, m, x, y, z, w, h, d, r = 0, s = 2) {
  let k = [w, h, d, r, s].join('/');
  if (!boxes.has(k)) boxes.set(k, r ? new RoundedBoxGeometry(w, h, d, s, r) : new T.BoxGeometry(w, h, d));
  return mesh(p, boxes.get(k), m, x, y, z);
}
function cyl(p, m, x, y, z, r, h, t = r, n = 40) {
  return mesh(p, new T.CylinderGeometry(t, r, h, n), m, x, y, z);
}
function ball(p, m, x, y, z, r) {
  return mesh(p, new T.SphereGeometry(r, 28, 18), m, x, y, z);
}
function panel(p, m, x, y, z, w, h, top = false) {
  let o = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z, false);
  if (top) o.rotation.x = -pi / 2;
  return o;
}
function lathe(p, m, x, y, z, arr) {
  return mesh(
    p,
    new T.LatheGeometry(
      arr.map((a) => new T.Vector2(...a)),
      64,
    ),
    m,
    x,
    y,
    z,
  );
}
function cable(p, m, path, r, n = 24) {
  const curve = new T.CatmullRomCurve3(path.map((pt) => v(...pt)));
  return mesh(p, new T.TubeGeometry(curve, n, r, 8, false), m, 0, 0, 0);
}
function outline(w, h, r, s = 10) {
  const a = [];
  for (let i = 0; i < 4; i++) {
    let x = i === 0 || i === 3 ? w / 2 - r : -w / 2 + r,
      y = i < 2 ? h / 2 - r : -h / 2 + r;
    for (let j = 0; j <= s; j++) {
      const t = ((i + j / s) * pi) / 2;
      a.push([x + Math.cos(t) * r, y + Math.sin(t) * r]);
    }
  }
  return a;
}
// Connect successive profiles to form the rounded recesses in the terminal and key caps.
function shell(p, m, x, y, z, profiles, s = 10, cap = false) {
  let xyz = [],
    idx = [],
    n = 4 * (s + 1);
  profiles.forEach(([w, h, r, d], k) => {
    outline(w, h, r, s).forEach(([a, b], i) => {
      xyz.push(a, b, d);
      if (!k) return;
      let q = (k - 1) * n + i,
        t = (k - 1) * n + ((i + 1) % n);
      idx.push(q, t, t + n, q, t + n, q + n);
    });
  });
  if (cap) for (let j = 1, b = (profiles.length - 1) * n; j < n - 1; j++) idx.push(b, b + j, b + j + 1);
  let geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(idx);
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((xyz.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return mesh(p, geo, m, x, y, z);
}
function combine(p) {
  const batches = new Map();
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert();
  p.traverse((o) => {
    if (!o.isMesh || o.material.transparent || !o.castShadow) return;
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(o);
  });
  for (let [m, items] of batches)
    if (items.length >= 3) {
      const parts = items.map((o) =>
        (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(
          new T.Matrix4().multiplyMatrices(inv, o.matrixWorld),
        ),
      );
      mesh(p, mergeGeometries(parts), m, 0, 0, 0);
      items.forEach((o) => o.removeFromParent());
      parts.forEach((g) => g.dispose());
    }
}
const plastic = mat(0xd8d9ce, 38, 0x23231e),
  light = mat(0xe5e5da, 40, 0x212521),
  grey = mat(0x88938e, 35, 0x242826),
  ink = mat(0x101c23, 36, 0x161d1e),
  metal = mat(0x828e8e, 80, 0xb9caca),
  blue = mat(0x226992, 25, 0x1c3649);
let smudge, crease;
function ao(p, x, y, z, w, d, opacity = 0.6, square = false, wall = false) {
  if (!smudge) {
    smudge = tex(
      surface(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        ['#071515ff', '#081318c0', '#09151660', '#10191917', '#11212100'].forEach((k, i) =>
          g.addColorStop(i / 4, k),
        );
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      }),
    );
    crease = tex(
      surface(256, 256, (c) => {
        for (let i = 0; i < 40; i++) {
          c.fillStyle = 'rgba(5,15,18,.095)';
          c.beginPath();
          c.roundRect(i, i, 256 - i * 2, 256 - i * 2, 19);
          c.fill();
        }
      }),
    );
  }
  const m = basic({
    map: square ? crease : smudge,
    transparent: true,
    opacity: opacity * (y > 0.0001 ? 0.27 : 0.5),
    depthWrite: false,
  });
  let q = panel(p, m, x, y, z, w, d, !wall);
  q.renderOrder = 2;
  return q;
}
function terminal(p, display) {
  const g = group(p, 0, 0, -0.116, 'screen');
  ao(g, 0.014, 0.001, 0, 0.69, 0.49, 0.54);
  ao(g, 0, 0.0011, 0, 0.374, 0.36, 0.97);
  cyl(g, ink, 0, 0.007, 0, 0.13, 0.012);
  lathe(g, plastic, 0, 0, 0, [
    [0.126, 0.009],
    [0.137, 0.011],
    [0.139, 0.016],
    [0.138, 0.02],
    [0.123, 0.027],
    [0.101, 0.029],
    [0.098, 0.032],
    [0, 0.032],
  ]);
  cyl(g, ink, 0, 0.07, 0, 0.072, 0.077, 0.06);
  cyl(g, grey, 0, 0.04, 0, 0.076, 0.01);
  cyl(g, ink, 0, 0.102, 0, 0.079, 0.024);
  const h = group(g, 0, 0.292, 0);
  h.rotation.x = -0.105;
  box(h, grey, 0, 0.005, -0.103, 0.408, 0.323, 0.269, 0.053, 5);
  box(h, plastic, 0, 0, -0.064, 0.475, 0.369, 0.259, 0.045, 4);
  for (const sx of [-1, 1])
    for (const band of [-0.126, -0.031]) {
      for (let j = 0; j < 10; j++)
        box(h, ink, sx * (0.033 + j * 0.013), 0.18463, band, 0.004, 0.00065, 0.062);
    }
  box(h, ink, 0, 0, 0.022, 0.48, 0.372, 0.004, 0.002);
  box(h, plastic, 0, 0, 0.042, 0.503, 0.404, 0.113, 0.033, 6);
  for (let s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      box(h, ink, s * 0.2378, 0.005, 0.004 - i * 0.0063, 0.0018, 0.183, 0.0032);
    }
  }
  shell(h, plastic, 0, 0, 0, [
    [0.502, 0.403, 0.036, 0.065],
    [0.503, 0.404, 0.036, 0.107],
    [0.501, 0.402, 0.035, 0.116],
    [0.496, 0.397, 0.033, 0.122],
    [0.484, 0.385, 0.03, 0.125],
    [0.466, 0.362, 0.026, 0.125],
    [0.461, 0.357, 0.025, 0.124],
    [0.457, 0.353, 0.024, 0.12],
    [0.456, 0.352, 0.023, 0.113],
  ]);
  shell(h, mat(0x12466b), 0, 0, 0, [
    [0.458, 0.354, 0.025, 0.112],
    [0.457, 0.353, 0.025, 0.12],
    [0.454, 0.35, 0.024, 0.122],
    [0.439, 0.335, 0.023, 0.122],
    [0.422, 0.317, 0.024, 0.108],
    [0.42, 0.315, 0.024, 0.103],
  ]);
  shell(h, ink, 0, 0, 0, [
    [0.424, 0.319, 0.024, 0.108],
    [0.42, 0.315, 0.023, 0.105],
    [0.409, 0.304, 0.021, 0.103],
    [0.405, 0.3, 0.02, 0.102],
  ]);
  const face = new T.PlaneGeometry(0.414, 0.309, 60, 44),
    pos = face.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) / 0.207,
      y = pos.getY(i) / 0.1545;
    pos.setZ(i, 0.01 * (1 - x * x) * (1 - y * y));
    pos.setX(i, x * 0.207 * (1 - 0.009 * y * y));
    pos.setY(i, y * 0.1545 * (1 - 0.012 * x * x));
  }
  face.computeVertexNormals();
  const screenMesh = mesh(h, face, display, 0, 0, 0.104, false);
  for (let i = 0; i < 9; i++) box(h, ink, -0.197 + 0.007 * i, -0.186, 0.125, 0.003, 0.0055, 0.001, 0.0004);
  box(h, mat(0x939e97), 0.174, -0.186, 0.1248, 0.032, 0.009, 0.002, 0.001);
  box(h, light, 0.175, -0.1858, 0.126, 0.026, 0.0065, 0.003, 0.001);
  box(h, basic({ color: 0x80ffbf }), 0.144, -0.186, 0.125, 0.009, 0.0035, 0.002, 0.0008);
  let badge = printed(384, 70, (c, w, h) => {
    c.fillStyle = '#d9dccf';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#405562';
    c.font = 'bold 46px Arial';
    c.textAlign = 'center';
    c.fillText('L U M O N', 192, 52);
  });
  panel(h, badge, 0, -0.186, 0.1254, 0.049, 0.009);
  combine(h);
  return screenMesh;
}
const keyboardZ = 0.231,
  keybedY = 0.022,
  keybedTilt = 0.09,
  keytopY = 0.0352;
// Rotate one triangular key legend clockwise in canvas coordinates.
const arrows = [
  ['ArrowUp', 0, 0.188, 0.032],
  ['ArrowLeft', -pi / 2, 0.162, 0.058],
  ['ArrowDown', pi, 0.188, 0.058],
  ['ArrowRight', pi / 2, 0.214, 0.058],
];
const rollerCenter = [0.189, 0.025, -0.026];
function keys(p) {
  let k = group(p, 0, 0, keyboardZ, 'screen');
  ao(k, 0.006, 0.001, 0, 0.668, 0.288, 0.14, true);
  ao(k, 0, 0.0013, 0, 0.584, 0.214, 0.59, true);
  cable(
    k,
    ink,
    [
      [-0.143, 0.023, -0.08],
      [-0.143, 0.018, -0.116],
      [-0.17, 0.006, -0.146],
      [-0.205, 0.003, -0.191],
      [-0.19, 0.005, -0.31],
      [-0.108, 0.017, -0.357],
    ],
    0.0032,
  );
  for (let j = 0; j < 8; j++) box(k, ink, -0.143, 0.023, -0.09 - 0.0026 * j, 0.01, 0.011, 0.0014, 0.0005);
  const b = group(k, 0, keybedY, 0);
  b.rotation.x = keybedTilt;
  box(b, mat(0x102c43), 0, -0.004, 0, 0.508, 0.026, 0.171, 0.008, 4);
  box(b, mat(0x215782), 0, 0.005, 0, 0.51, 0.026, 0.173, 0.007, 4);
  box(b, mat(0x32719c), 0, 0.012, 0, 0.504, 0.017, 0.164, 0.005, 3);
  box(b, mat(0x152934), -0.05, 0.02, 0.003, 0.379, 0.006, 0.137, 0.003);
  const labels = [];
  let rows = [
    '1 2 3 4 5 6 7 8 9 0 - = DEL',
    'TAB Q W E R T Y U I O P [ ]',
    'LOCK A S D F G H J K L ; RETURN',
    'SHIFT Z X C V B N M , . / SHIFT',
    'CTRL ALT SPACE ALT CTRL',
  ];
  let widths = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [1.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4],
    [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.2],
    [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.8],
    [1.65, 1.6, 7.5, 1.6, 1.65],
  ];
  const c1 = mat(0x6fb6d3, 36),
    c2 = mat(0x2d80ab),
    c3 = mat(0x185482);
  function key(x, z, w, t, m) {
    let a = w - 0.0021,
      d = 0.0236;
    shell(
      b,
      m,
      x,
      0.022,
      z,
      [
        [a, d, 0.002, 0],
        [a - 0.0008, d - 0.0008, 0.002, 0.004],
        [a - 0.0042, d - 0.0042, 0.002, 0.0115],
        [a - 0.0056, d - 0.0056, 0.002, 0.0127],
        [a - 0.007, d - 0.007, 0.002, 0.013],
      ],
      3,
      true,
    ).rotation.x = -pi / 2;
    if (t !== 'SPACE') labels.push([x, z, w, t, m]);
  }
  rows.forEach((s, i) => {
    let offset = -0.233;
    s.split(' ').forEach((t, j) => {
      let w = widths[i][j] * 0.0262;
      key(
        offset + w / 2,
        (i - 2) * 0.0259 + 0.003,
        w,
        t,
        t.length > 1 && t !== 'SPACE' ? c3 : i === 0 ? c2 : c1,
      );
      offset += w;
    });
  });
  for (const [, angle, x, z] of arrows) key(x, z, 0.026, angle, c2);
  const inked = tex(
    surface(2048, 704, (c, w, h) => {
      c.scale(w / 0.51, h / 0.175);
      c.translate(0.255, 0.0875);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let [x, z, _, t, m] of labels) {
        c.fillStyle = m === c1 ? '#103959' : '#dbf4ff';
        c.save();
        c.translate(x, z);
        c.scale(1 / 4000, 1 / 4000);
        if (typeof t === 'number') {
          c.rotate(t);
          c.beginPath();
          c.moveTo(0, -12);
          c.lineTo(14, 10);
          c.lineTo(-14, 10);
          c.closePath();
          c.fill();
        } else {
          c.font = 'bold ' + (t.length === 1 ? 29 : 18) + 'px Arial';
          c.fillText(t, 0, 1);
        }
        c.restore();
      }
    }),
  );
  panel(b, basic({ map: inked, transparent: true, depthWrite: false }), 0, keytopY, 0, 0.51, 0.175, true);
  cyl(b, ink, 0.189, 0.022, -0.026, 0.036, 0.008, 0.035);
  cyl(b, blue, 0.189, 0.026, -0.026, 0.033, 0.002, 0.032);
  const ballMesh = ball(b, mat(0x0a1620, 135, 0x515c62), ...rollerCenter, 0.029);
  for (let i = 0; i < 2; i++) box(b, c3, 0.154 + i * 0.071, 0.025, -0.026, 0.01, 0.008, 0.049, 0.003);
  combine(k);
  return ballMesh;
}
function accessories(p) {
  const lamp = group(p, -0.577, 0, -0.094, 'lamp');
  const ceramic = mat(0xe3e4de, 65, 0x454844);
  ao(lamp, 0, 0.001, 0, 0.31, 0.295, 0.56);
  ao(lamp, 0, 0.0012, 0, 0.21, 0.205, 0.83);
  cyl(lamp, ink, 0, 0.003, 0, 0.078, 0.006);
  lathe(lamp, ceramic, 0, 0, 0, [
    [0.073, 0.004],
    [0.083, 0.007],
    [0.084, 0.011],
    [0.082, 0.016],
    [0.077, 0.02],
    [0.065, 0.023],
    [0.023, 0.027],
    [0.018, 0.034],
    [0.018, 0.041],
    [0, 0.041],
  ]);
  cyl(lamp, metal, 0, 0.041, 0, 0.012, 0.009);
  cable(
    lamp,
    light,
    [
      [0, 0.039, 0],
      [0, 0.133, 0],
      [0.001, 0.284, 0],
      [0.005, 0.335, 0],
      [0.02, 0.369, 0],
      [0.041, 0.386, 0],
      [0.085, 0.392, 0],
      [0.132, 0.389, 0],
      [0.141, 0.37, 0],
    ],
    0.0085,
    40,
  );
  cable(
    lamp,
    grey,
    [
      [0, 0.008, -0.055],
      [-0.045, 0.004, -0.144],
      [-0.12, 0.004, -0.183],
      [-0.165, 0.001, -0.345],
    ],
    0.0025,
  );
  const shade = group(lamp, 0.141, 0.353, 0);
  shade.rotation.z = 0.27;
  cyl(shade, ceramic, 0, 0.021, 0, 0.026, 0.022, 0.019);
  lathe(shade, ceramic, 0, 0, 0, [
    [0.093, -0.065],
    [0.093, -0.059],
    [0.091, -0.052],
    [0.081, -0.042],
    [0.047, -0.018],
    [0.041, -0.008],
    [0.035, 0.009],
    [0.031, 0.014],
    [0.027, 0.016],
    [0, 0.016],
  ]);
  cyl(shade, metal, 0, -0.0625, 0, 0.0935, 0.002);
  const lit = basic({ color: 0xfff8d5, side: T.DoubleSide });
  cyl(shade, lit, 0, -0.065, 0, 0.092, 0.002);
  ball(shade, lit, 0, -0.058, 0, 0.023).scale.y = 0.7;
  cyl(lamp, grey, 0, 0.026, 0.046, 0.011, 0.004);
  cyl(lamp, ink, 0, 0.03, 0.046, 0.008, 0.006);
  combine(lamp);
  const mug = group(p, -0.37, 0, 0.084, 'pens');
  mug.rotation.y = 0.13;
  ao(mug, -0.006, 0.001, 0, 0.191, 0.16, 0.51);
  ao(mug, 0, 0.0011, 0, 0.123, 0.118, 0.8);
  lathe(mug, ceramic, 0, 0, 0, [
    [0, 0.001],
    [0.036, 0.001],
    [0.041, 0.003],
    [0.043, 0.009],
    [0.044, 0.091],
    [0.0435, 0.095],
    [0.0419, 0.096],
    [0.04, 0.095],
    [0.0395, 0.092],
    [0.039, 0.008],
    [0, 0.008],
  ]);
  cyl(mug, mat(0x84847a), 0, 0.075, 0, 0.0394, 0.001);
  cable(
    mug,
    ceramic,
    [
      [-0.04, 0.079, 0],
      [-0.058, 0.079, 0],
      [-0.07, 0.068, 0],
      [-0.071, 0.047, 0],
      [-0.061, 0.028, 0],
      [-0.042, 0.023, 0],
    ],
    0.0065,
  );
  const badge = tex(surface(480, 280, (c) => logo(c, 240, 164, 429, '#093868')));
  const badgeMesh = mesh(
    mug,
    new T.CylinderGeometry(0.0443, 0.0442, 0.035, 48, 1, true, -0.723, 1.446),
    basic({ map: badge, transparent: true }),
    0,
    0.052,
    0,
    false,
  );
  badgeMesh.rotation.y = 0.21;
  // Pivot the contents just inside the rim without moving the ceramic cup.
  combine(mug);
  const pencils = group(mug, 0, 0.075, 0);
  let penColors = [0xc67635, 0x15417b, 0x183158, 0x374644, 0xe5ae4e, 0x144369, 0x383b38];
  for (let i = 0; i < 7; i++) {
    let angle = (2 * pi * i) / 7;
    const stick = group(pencils, Math.sin(angle) * 0.01, -0.028, Math.cos(angle) * 0.01);
    stick.rotation.set(Math.cos(angle) * 0.33, 0, -Math.sin(angle) * (0.29 + i * 0.023));
    let h = 0.125 + ((i * 19) % 36) * 0.001;
    const col = mat(penColors[i]);
    cyl(stick, col, 0, h * 0.5, 0, 0.0043, h, 0.0043, i % 4 === 0 ? 6 : 14);
    if (i % 4 === 0) {
      cyl(stick, mat(0xd2b38a), 0, h + 0.006, 0, 0.0043, 0.012, 0.001, 6);
      cyl(stick, ink, 0, h + 0.013, 0, 0.0012, 0.004, 0.00008);
    } else {
      cyl(stick, col, 0, h, 0, 0.0052, 0.036);
      cyl(stick, metal, 0, h + 0.013, 0, 0.0054, 0.002);
      box(stick, metal, 0.0055, h, 0, 0.0018, 0.03, 0.002);
    }
  }
  combine(pencils);
  // Include the gaps between the pencil shafts in the tap target.
  cyl(mug, basic({ colorWrite: false, depthWrite: false }), 0, 0.137, 0, 0.051, 0.089, 0.063);
  const book = group(p, 0.415, 0, 0.188, 'manual');
  book.rotation.y = -0.25;
  ao(book, 0, 0.001, 0.003, 0.241, 0.31, 0.34, true);
  box(book, ink, 0, 0.003, 0, 0.193, 0.004, 0.254, 0.001);
  box(book, mat(0xd8d5b8), -0.001, 0.01, 0, 0.19, 0.013, 0.25, 0.0018);
  box(book, mat(0x123f61), 0, 0.018, 0, 0.193, 0.004, 0.254, 0.0018);
  box(book, mat(0x0b2846), -0.095, 0.011, 0, 0.008, 0.02, 0.253, 0.003);
  let cover = printed(750, 1000, (c, w, h) => {
    c.fillStyle = gradient(c, 0, 0, w, h, ['#233d59', '#184368', '#0f2d48']);
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#dae7df';
    c.font = 'bold 66px Arial';
    c.fillText('Macrodata', 77, 175);
    c.fillText('Refiner’s Manual', 77, 247);
    c.fillRect(80, 298, 597, 3);
    c.font = '23px Arial';
    c.fillText('L U M O N    I N D U S T R I E S', 80, 341);
    c.strokeStyle = '#92bac9';
    c.lineWidth = 3;
    for (let j = 0; j < 36; j++) {
      c.beginPath();
      c.ellipse(393, 630, 254 - j * 3.3, 197 - j * 2, j * 0.048, 0, pi * 2);
      c.stroke();
    }
    c.fillStyle = '#d8e1d3';
    c.font = '24px Arial';
    c.fillText('MDR    /    04', 80, 925);
    logo(c, 610, 904, 120, '#d8e1d3');
    noise(c, w, h, 12);
  });
  panel(book, cover, 0.003, 0.0202, 0, 0.184, 0.251, true);
  const pen = group(book, 0.111, 0.006, 0.016);
  pen.rotation.y = -0.065;
  ao(pen, 0, -0.005, 0, 0.022, 0.196, 0.5, true);
  pen.rotation.x = 0;
  for (let [z, r, h, m, t] of [
    [0, 0.005, 0.129, ink, 0.005],
    [-0.06, 0.0055, 0.042, blue, 0.005],
    [-0.043, 0.0056, 0.003, metal, 0.0056],
    [0.07, 0.001, 0.015, metal, 0.005],
  ]) {
    cyl(pen, m, 0, 0, z, r, h, t).rotation.x = pi / 2;
  }
  box(pen, metal, 0, 0.0058, -0.061, 0.003, 0.0015, 0.029, 0.0005);
  const frame = group(p, 0.465, 0, -0.158, 'photo');
  frame.rotation.y = -0.38;
  ao(frame, 0, 0.001, -0.011, 0.34, 0.117, 0.62);
  const f = group(frame, 0, 0.093, 0);
  f.rotation.x = -0.16;
  box(f, ink, 0, 0, 0, 0.237, 0.186, 0.018, 0.005);
  box(f, metal, 0, 0, 0.005, 0.233, 0.182, 0.011, 0.003);
  box(f, ink, 0, 0, 0.01, 0.226, 0.175, 0.004, 0.001);
  box(f, light, 0, 0, 0.012, 0.213, 0.161, 0.001);
  panel(f, printed(1024, 660, landscape), 0, 0.004, 0.0132, 0.192, 0.124);
  box(frame, ink, 0, 0.066, -0.046, 0.052, 0.158, 0.007).rotation.x = 0.58;
  combine(frame);
  const tray = group(p, 0.625, 0, 0.068, 'tray');
  ao(tray, 0, 0.001, 0, 0.227, 0.244, 0.4, true);
  box(tray, mat(0x344e52), 0, 0.018, 0, 0.149, 0.034, 0.164, 0.005);
  let sheet;
  for (let j = 0; j < 3; j++) {
    sheet = box(tray, j === 2 ? mat(0xc3a672) : light, 0, 0.039 + j * 0.009, 0, 0.137, 0.008, 0.16, 0.001);
    sheet.rotation.y = 0.02 * j;
  }
  box(tray, ink, 0, 0.035, -0.079, 0.149, 0.06, 0.004);
  for (let side of [-1, 1]) box(tray, mat(0x315258), 0.072 * side, 0.035, 0, 0.004, 0.062, 0.164, 0.001);
  const bulb = new T.PointLight(0xffdda3, 0.21, 0.75, 2);
  bulb.position.set(-0.379, 0.254, -0.094);
  p.add(bulb);
  return { bulb, lit, book, frame, mug, pencils, sheet };
}
function chair(p) {
  const ch = group(p, -0.029, -0.742, 0.681, 'seat');
  ch.rotation.y = -0.058;
  const matting = printed(384, 384, (c, w, h) => {
    c.beginPath();
    c.roundRect(0, 0, w, h, 78);
    c.clip();
    c.fillStyle = gradient(c, 0, 0, w, h, ['#343e43', '#73808b', '#334648']);
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 20);
  });
  matting.transparent = true;
  matting.opacity = 0.75;
  matting.depthWrite = false;
  panel(ch, matting, 0, 0.0032, -0.018, 0.834, 0.842, true).renderOrder = 2;
  ao(ch, 0, 0.006, 0, 0.77, 0.79, 0.88);
  const leather = mat(0x26353d, 32, 0x4c5557),
    frame = mat(0x28373b, 57, 0x576266);
  cyl(ch, ink, 0, 0.196, 0, 0.038, 0.29, 0.032);
  cyl(ch, frame, 0, 0.26, 0, 0.027, 0.246);
  for (let j = 0; j < 5; j++) {
    const a = group(ch);
    a.rotation.y = (j * 2 * pi) / 5;
    box(a, frame, 0, 0.092, 0.143, 0.032, 0.026, 0.303, 0.01).rotation.x = 0.096;
    cyl(a, ink, 0, 0.041, 0.28, 0.034, 0.043).rotation.z = pi / 2;
    cyl(a, frame, 0, 0.06, 0.279, 0.015, 0.051);
    ao(a, 0, 0.007, 0.28, 0.18, 0.19, 0.82);
  }
  box(ch, ink, 0, 0.375, 0, 0.23, 0.058, 0.279, 0.017);
  box(ch, leather, 0, 0.432, 0, 0.488, 0.076, 0.454, 0.036, 5);
  const back = group(ch, 0, 0.623, 0.216);
  back.rotation.x = 0.147;
  box(back, leather, 0, 0, 0, 0.481, 0.295, 0.073, 0.036, 5);
  box(back, ink, 0, -0.005, 0.033, 0.437, 0.257, 0.016, 0.008);
  for (const s of [-1, 1]) {
    cable(
      ch,
      frame,
      [
        [s * 0.207, 0.375, 0.12],
        [s * 0.258, 0.402, 0.12],
        [s * 0.262, 0.533, 0.12],
        [s * 0.259, 0.635, 0.12],
        [s * 0.252, 0.672, 0.139],
        [s * 0.24, 0.706, 0.219],
        [s * 0.135, 0.707, 0.261],
        [0, 0.707, 0.262],
      ],
      0.013,
    );
    cable(
      ch,
      frame,
      [
        [s * 0.182, 0.389, -0.121],
        [s * 0.248, 0.419, -0.121],
        [s * 0.26, 0.588, -0.15],
        [s * 0.26, 0.639, -0.143],
        [s * 0.258, 0.655, -0.084],
        [s * 0.258, 0.677, 0.125],
        [s * 0.236, 0.709, 0.202],
      ],
      0.013,
    );
    box(ch, leather, s * 0.258, 0.665, -0.006, 0.032, 0.028, 0.281, 0.013).rotation.x = -0.112;
  }
  combine(ch);
  return ch;
}
function desk(p, shade) {
  const table = group(p, 0, 0, 0, 'seat');
  const plane = panel(p, shade, 0, 0.0002, -0.008, 1.546, 0.813, true);
  plane.renderOrder = 1;
  // Trim the existing desk shadow map to the shallower worktop.
  const uv = plane.geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setY(k, 0.079 + uv.getY(k) * 0.844);
  box(table, mat(0xbfcac6), 0, -0.042, -0.008, 1.55, 0.034, 0.82, 0.005);
  box(table, mat(0xe3e7df, 35, 0x121213), 0, -0.016, -0.008, 1.551, 0.032, 0.823, 0.007);
  box(table, grey, 0, -0.037, -0.008, 1.55, 0.002, 0.82);
  // The open side carries a suspended drawer, the inside is anchored to the core.
  box(table, plastic, -0.721, -0.37, -0.016, 0.102, 0.672, 0.757, 0.008);
  box(table, grey, -0.721, -0.715, -0.016, 0.098, 0.048, 0.731, 0.004);
  box(table, plastic, 0, -0.209, -0.376, 1.429, 0.308, 0.038, 0.004);
  const drawer = group(table, 0.561, -0.29, -0.009);
  box(drawer, light, 0, 0, 0, 0.415, 0.467, 0.728, 0.007);
  box(drawer, grey, 0, 0, 0.367, 0.408, 0.455, 0.009, 0.002);
  for (const [y, h] of [
    [0.14, 0.166],
    [-0.086, 0.277],
  ]) {
    box(drawer, plastic, 0, y, 0.377, 0.403, h, 0.015, 0.004);
    box(drawer, grey, 0, y + h * 0.5 - 0.009, 0.381, 0.183, 0.005, 0.009, 0.001);
  }
  ao(table, 0, -0.739, 0, 2.13, 1.55, 0.45, true);
  ao(table, 0, 0.0003, -0.405, 1.9, 0.195, 0.52, true);
  ao(table, -0.751, 0.00031, 0, 0.182, 0.91, 0.45, true);
  combine(table);
}
function office(scene, shades) {
  panel(scene, shades.floor, ROOM_X, -0.7412, ROOM_Z, 6.4, 6.4, true).renderOrder = 1;
  const carpet = tex(
    surface(512, 512, (c, w, h) => {
      c.fillStyle = '#367351';
      c.fillRect(0, 0, w, h);
      noise(c, w, h, 46);
    }),
  );
  carpet.wrapS = carpet.wrapT = T.RepeatWrapping;
  carpet.repeat.set(18, 18);
  panel(scene, mat(0xdcdedb, 3, 0x030505, { map: carpet }), 0, -0.742, 0, 20, 20, true).receiveShadow = true;
  const panels = group(scene, ROOM_X, 0, ROOM_Z);
  const fabric = tex(
    surface(1024, 512, (c, w, h) => {
      c.fillStyle = gradient(c, 0, 0, 0, h, ['#246b4b', '#185d43', '#11523a', '#0a3c2e']);
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1024; i += 3) {
        c.fillStyle = '#002c2828';
        c.fillRect(i, 0, 1, h);
        c.fillRect(0, i, w, 1);
      }
      noise(c, w, h, 24);
    }),
  );
  fabric.anisotropy = 6;
  const felt = mat(0xffffff, 2, 0x010101, { map: fabric });
  // Four dividers branch from different corners of the central service column.
  // Each panel extends beyond its desktop, shielding the next station's chair.
  box(panels, plastic, 0, -0.246, 0, 0.436, 0.969, 0.436, 0.005);
  box(panels, light, 0, 0.243, 0, 0.444, 0.015, 0.444, 0.005);
  box(panels, grey, 0, -0.727, 0, 0.413, 0.026, 0.413, 0.004);
  for (let i = 0; i < 4; i++) {
    const a = group(panels);
    a.rotation.y = (i * pi) / 2;
    const w = 1.945,
      z = -0.222,
      x = 0.218 + w / 2;
    const face = panel(a, shades.wall, 1, 0.253, z + 0.0308, 1.53, 0.532);
    const uv = face.geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, 0.019 + uv.getX(j) * 0.94);
    face.renderOrder = 1;
    box(a, plastic, x, 0.153, z, w, 0.827, 0.056, 0.006);
    box(a, grey, x, 0.153, z, w - 0.012, 0.799, 0.058, 0.004);
    box(a, felt, x, 0.153, z, w - 0.038, 0.79, 0.06, 0.002);
    box(a, light, x, 0.558, z, w, 0.022, 0.066, 0.005);
    box(a, plastic, x, -0.252, z, w, 0.022, 0.066, 0.004);
    for (const edge of [-1, 1])
      box(a, light, x + edge * (w / 2 - 0.01), 0.153, z, 0.021, 0.826, 0.065, 0.004);
    box(a, plastic, 0.203, 0.146, z, 0.037, 0.831, 0.065, 0.003);
  }
  combine(panels);
  const space = group(scene, ROOM_X, 0, ROOM_Z);
  const luminous = basic({ color: 0xf1fff9 });
  const ceiling = tex(
    surface(512, 512, (c, w, h) => {
      c.fillStyle = '#6e8689';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e5ece9';
      c.fillRect(3, 3, 506, 506);
      const colors = ['#dae8e5', '#b2c7c4', '#7e9694', '#a9c7c7'];
      for (let j = 0; j < 4; j++) {
        c.fillStyle = gradient(c, 0, 4, 0, 164, [colors[j], j === 2 ? '#7d9896' : '#b8cecb']);
        c.beginPath();
        c.moveTo(5, 5);
        c.lineTo(507, 5);
        c.lineTo(351, 162);
        c.lineTo(161, 162);
        c.fill();
        c.translate(512, 0);
        c.rotate(pi / 2);
      }
      c.fillStyle = '#f9fffe';
      c.fillRect(158, 158, 196, 196);
    }),
  );
  ceiling.wrapS = ceiling.wrapT = T.RepeatWrapping;
  ceiling.repeat.set(16, 16);
  panel(space, basic({ map: ceiling }), 0, 2.49, 0, 20, 20).rotation.x = pi / 2;
  const wall = printed(128, 512, (c, w, h) => {
      c.fillStyle = gradient(c, 0, 0, 0, h, ['#b7c6bf', '#f7fff4', '#e1ece2', '#becec7', '#a2aba8']);
      c.fillRect(0, 0, w, h);
    }),
    trim = mat(0x9daeb0);
  for (let j = 0; j < 4; j++) {
    const side = group(space);
    side.rotation.y = j * pi * 0.5;
    for (let i = -7; i <= 7; i++) box(side, wall, i * 1.25, 0.88, -8.08, 1.243, 3.247, 0.1, 0.007);
    box(side, trim, 0, 0.88, -8.18, 19, 3.27, 0.12);
    box(side, ink, 0, -0.66, -8, 18, 0.16, 0.07);
    box(side, trim, 0, 2.38, -8, 18, 0.22, 0.12);
    box(side, ink, 0, 2.335, -7.925, 16, 0.108, 0.04);
    for (let rib = 0; rib < 4; rib++) box(side, grey, 0, 2.283 + rib * 0.029, -7.888, 16, 0.013, 0.042);
    for (let edge of [-1, 1]) {
      const louvre = group(side, edge * 6.28, 0.778, -7.929);
      box(louvre, ink, 0, 0, 0, 0.509, 2.974, 0.085);
      for (let k = -6; k <= 6; k++) box(louvre, grey, k * 0.041, 0, 0.055, 0.024, 2.974, 0.064);
    }
    let door = group(side, -3.74, 0, -7.98);
    box(door, trim, 0, 0.395, 0, 1.14, 2.27, 0.126);
    box(door, ink, 0, 0.37, 0.045, 1.06, 2.23, 0.059);
    box(door, mat(0xbcc9c1), 0, 0.357, 0.06, 1.035, 2.188, 0.046);
    box(door, metal, 0.398, 0.23, 0.12, 0.154, 0.031, 0.067, 0.006);
    box(door, ink, 0.803, 0.722, 0.024, 0.274, 0.125, 0.024);
    box(door, luminous, 0.803, 0.722, 0.038, 0.198, 0.018, 0.001);
    box(door, ink, 0, 1.933, 0.04, 0.272, 0.096, 0.082, 0.007);
    box(door, luminous, 0, 1.933, 0.083, 0.228, 0.068, 0.008);
    if (j % 2 === 0) {
      let t = group(side, 2.4, 1.37, -7.99);
      cyl(t, ink, 0, 0, 0, 0.22, 0.085).rotation.x = pi / 2;
      cyl(t, light, 0, 0, 0.046, 0.203, 0.01).rotation.x = pi / 2;
      for (let k = 0; k < 12; k++) {
        let s = group(t);
        s.rotation.z = (k * pi) / 6;
        box(s, ink, 0, 0.164, 0.055, 0.01, 0.04, 0.004);
      }
      box(t, ink, 0.043, 0.032, 0.06, 0.117, 0.012, 0.003).rotation.z = 0.63;
      box(t, ink, -0.036, 0.063, 0.06, 0.012, 0.147, 0.003).rotation.z = 0.52;
    }
  }
  combine(space);
}
export const DESK_X = -0.8,
  DESK_Z = 0.505;
// Keep the interaction anchors even after the geometry of the keycaps is batched.
const keyboardTransform = new T.Matrix4()
  .makeRotationX(keybedTilt)
  .setPosition(DESK_X, keybedY, DESK_Z + keyboardZ);
const keyAnchors = [
  ['ball', v(...rollerCenter).applyMatrix4(keyboardTransform)],
  ...arrows.map(([name, , x, z]) => [name, v(x, keytopY, z).applyMatrix4(keyboardTransform)]),
];
export function projectKeyboard(camera, bounds) {
  const p = v(),
    points = {};
  for (const [name, anchor] of keyAnchors) {
    p.copy(anchor).project(camera);
    points[name] = {
      x: bounds.left + ((1 + p.x) * bounds.width) / 2,
      y: bounds.top + ((1 - p.y) * bounds.height) / 2,
    };
  }
  return points;
}
export const ROOM_X = DESK_X - 1,
  ROOM_Z = DESK_Z - 0.225;
export function pose(aspect, mode = 'desk', yaw = 0, pitch = 0, zoom = 1) {
  const portrait = aspect < 1;
  if (mode === 'room') {
    const angle = 0.335 + yaw;
    const elevation = T.MathUtils.clamp(0.18 + pitch * 5.8, 0.075, pi / 2 - 0.00001);
    const turn = T.MathUtils.smoothstep(elevation, 0.9, 1.57);
    // Rotate the alternate (-1.44) viewpoint back to the axes when directly overhead.
    const azimuth = angle + turn * 1.105;
    const radius = (portrait ? 6.1 : 5.6) * zoom;
    const scale = T.MathUtils.lerp(2.04, 3.08, turn);
    const half = Math.max(scale, T.MathUtils.lerp(2.74, portrait ? 2.83 : 3.05, turn) / aspect);
    return {
      pos: v(
        ROOM_X + Math.sin(azimuth) * radius * Math.cos(elevation),
        -0.046 + radius * Math.sin(elevation),
        ROOM_Z + Math.cos(azimuth) * radius * Math.cos(elevation),
      ),
      at: v(ROOM_X, -0.046, ROOM_Z),
      fov: (2 * Math.atan((half * zoom) / radius) * 180) / pi,
    };
  }
  if (mode === 'work') {
    const range = Math.max(0.484, 0.71 / aspect);
    return {
      pos: v(DESK_X, 0.304 + 0.104 * range, DESK_Z + 0.002 + range),
      at: v(DESK_X, 0.304, DESK_Z + 0.002),
      fov: 42,
    };
  }
  const r = zoom * (portrait ? 1.02 : 1);
  const target = v(DESK_X, portrait ? 0.202 : 0.208, DESK_Z + 0.055),
    base = Math.min(2.1, Math.max(0.891, 0.821 / aspect));
  const pos = v(r * Math.sin(yaw) * 0.91, r * (0.357 + pitch), r * Math.cos(yaw) * 0.928).add(target);
  return { pos, at: target, fov: (2 * Math.atan(base / 2) * 180) / pi };
}
export function applyCamera(camera, frame, aspect) {
  camera.aspect = aspect;
  camera.position.copy(frame.pos);
  camera.fov = frame.fov;
  camera.lookAt(frame.at);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export function room(renderer, screen, images) {
  const shades = {};
  for (const n of ['wall', 'floor', 'desk'])
    shades[n] = basic({
      map: tex(images[n]),
      transparent: true,
      blending: T.MultiplyBlending,
      premultipliedAlpha: true,
      depthWrite: false,
    });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.016, 36);
  scene.background = new T.Color(0xc7d5ce);
  scene.fog = new T.FogExp2(0xa2bdbb, 0.044);
  scene.add(new T.HemisphereLight(0xe3f4ff, 0x86a595, 1.31));
  let key = new T.DirectionalLight(0xfffeef, 1.06);
  key.position.set(-1.67, 4.45, 1.53);
  scene.add(key);
  let fill = new T.DirectionalLight(0xc6deff, 0.79);
  fill.position.set(2.6, 2, 1.2);
  scene.add(fill);

  const display = basic({ map: tex(screen) });
  display.map.anisotropy = 2;
  office(scene, shades);
  const cubicle = group(scene, DESK_X, 0, DESK_Z);
  desk(cubicle, shades.desk);
  const screenMesh = terminal(cubicle, display);
  const ballMesh = keys(cubicle);
  const props = accessories(cubicle);
  const seat = chair(cubicle);
  // The four workstations are related by quarter-turns, never reflections.
  for (const id of [1, 2, 3]) {
    const angle = (pi * id) / 2;
    const arm = group(scene, ROOM_X, 0, ROOM_Z, 'seat');
    arm.rotation.y = angle;
    const g = cubicle.clone(true);
    g.position.set(DESK_X - ROOM_X, 0, DESK_Z - ROOM_Z);
    g.traverse((o) => {
      if (o.isPointLight) o.intensity = 0;
      if (o.isMesh) {
        o.castShadow = false;
        if (o.material === props.lit) o.material = o.material.clone();
        if (o.material === display) {
          o.material = display.clone();
          o.material.color.setHex([0, 0x9dc4d4, 0xa1aebe, 0x9ab4cc][id]);
        }
      }
    });
    const counterpart = (child) => g.children[cubicle.children.indexOf(child)];
    const swivel = counterpart(seat);
    const paper = mat([0, 0x79afa9, 0xd5a08b, 0xb4a580][id]);
    // A paper stack on top of each tray and a contrasting filing slip.
    const memo = group(g, 0.625, 0.063, 0.068);
    memo.rotation.y = id * 0.34 - 0.55;
    box(memo, paper, 0, 0, 0, 0.136, 0.006, 0.152, 0.003);
    const slip = box(g, paper, 0.347, 0.002, -0.188, 0.089, 0.002, 0.071, 0.001);
    slip.rotation.y = id * 0.45 - 0.8;
    box(memo, light, 0, 0.004, 0, 0.077, 0.004, 0.082, 0.002);
    for (let j = 0; j < 4; j++)
      box(memo, grey, -0.009, 0.00618, 0.009 * j - 0.026, 0.037 + 0.012 * (j % 2), 0.00023, 0.001);
    const folder = counterpart(props.book);
    const frame = counterpart(props.frame);
    const penCup = counterpart(props.mug);
    if (id === 2) {
      frame.rotation.y = -0.178;
      penCup.rotation.y = -0.68;
      box(folder, paper, 0.004, 0.021, 0, 0.171, 0.003, 0.228, 0.002);
      box(folder, light, -0.022, 0.023, -0.066, 0.098, 0.001, 0.033);
      box(folder, ink, -0.017, 0.0238, -0.068, 0.06, 0.0004, 0.004);
    } else {
      box(folder, paper, 0.012, 0.021, 0, 0.142, 0.002, 0.115, 0.002).rotation.y = -0.12;
      box(folder, light, 0.015, 0.0225, 0.018, 0.122, 0.001, 0.068, 0.001).rotation.y = 0.071;
    }
    swivel.rotation.y = [0, 0.084, -0.033, 0.047][id];
    arm.add(g);
  }
  const cancelShade = () => {
    seat.visible = false;
    renderer.shadowMap.needsUpdate = true;
  };
  cancelShade();
  const hitRay = new T.Raycaster();
  function pick(x, y) {
    hitRay.setFromCamera({ x: 2 * x - 1, y: 1 - 2 * y }, camera);
    for (const hit of hitRay.intersectObjects(scene.children, true)) {
      let target = hit.object,
        action;
      if (target.material.transparent) continue;
      for (let n = target; n; n = n.parent) {
        if (!n.visible) {
          action = 'hidden';
          break;
        }
        if (n.userData.hit) action = n.userData.hit;
      }
      if (action === 'hidden') continue;
      return action;
    }
  }
  return {
    scene,
    camera,
    seat,
    screenMesh,
    ballMesh,
    display,
    props,
    pick,
    setLamp(on) {
      props.bulb.intensity = on ? 0.21 : 0;
      props.lit.color.set(on ? 0xfff8d5 : 0x989e94);
    },
  };
}
