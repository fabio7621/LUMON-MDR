import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface } from '../shared/drawings.js';
import { awardTitle, drawAward } from './awards.js';
import { DESK_X, DESK_Z } from '../scene/model.js';

export const spot = { x: -0.36, z: 0.254 };
export function paintAward(canvas, type, number) {
  let c = canvas.getContext('2d');
  c.clearRect(0, 0, 600, 500);
  drawAward(c, type, number);
}
// Model the prize at the same scale as the pencil cup and book on the desk.
export function makeDisplay(scene) {
  const parent = new T.Group();
  parent.position.set(DESK_X + spot.x, 0.002, DESK_Z + spot.z);
  parent.rotation.y = 0.34;
  parent.userData.hit = 'award';
  parent.name = 'desk-prize';
  scene.add(parent);
  const ceramic = 0xf3f3e9,
    blue = 0x102e45,
    gold = 0xd5ac59;
  function add(g, m, x, y, z, p = parent) {
    const o = new T.Mesh(
      g,
      typeof m === 'number'
        ? new T.MeshPhongMaterial({ color: m, specular: m === gold ? 0xebce75 : 0x526576, shininess: 52 })
        : m,
    );
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  function block(color, x, y, z, w, h, d, r = 0.002) {
    return add(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z);
  }
  function cylinder(color, y, rt, rb, h) {
    return add(new T.CylinderGeometry(rt, rb, h, 48), color, 0, y, 0);
  }
  function print(canvas) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map });
  }
  return function refresh(item, edition) {
    parent.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    parent.clear();
    if (!item) return;
    const image = surface(600, 500, (c) => drawAward(c, item.type, edition));
    const shadow = surface(128, 128, (c) => {
      let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, '#081e25bc');
      g.addColorStop(0.42, '#09192268');
      g.addColorStop(1, '#031a1b00');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    const sm = print(shadow);
    sm.transparent = true;
    sm.depthWrite = false;
    const patch = add(new T.PlaneGeometry(0.225, item.type === 2 ? 0.17 : 0.115), sm, 0, 0, 0);
    patch.rotation.x = -Math.PI / 2;
    patch.renderOrder = 5;
    if (item.type === 2) {
      const glaze = surface(800, 360, (c, w, h) => {
        c.fillStyle = '#eff1e8';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#caa45e';
        c.fillRect(0, 10, w, 10);
        c.fillRect(0, h - 19, w, 10);
        c.drawImage(image, 121, 165, 274, 246, 289, 34, 222, 290);
      });
      const decal = new T.CanvasTexture(glaze);
      decal.colorSpace = T.SRGBColorSpace;
      decal.anisotropy = 4;
      const surfaceMat = new T.MeshPhongMaterial({ map: decal, specular: 0x242725, shininess: 65 });
      add(new T.CylinderGeometry(0.052, 0.045, 0.118, 64, 1, true, Math.PI), surfaceMat, 0, 0.059, 0);
      add(
        new T.CylinderGeometry(0.049, 0.043, 0.115, 64, 1, true),
        new T.MeshPhongMaterial({ color: 0xa5ada8, side: T.BackSide }),
        0,
        0.059,
        0,
      );
      cylinder(0x888d85, 0.009, 0.045, 0.045, 0.012);
      add(new T.TorusGeometry(0.0505, 0.0023, 10, 56), gold, 0, 0.118, 0).rotation.x = Math.PI / 2;
      let handle = add(new T.TorusGeometry(0.032, 0.006, 12, 42), ceramic, 0.049, 0.061, 0);
      handle.scale.x = 0.74;
    } else if (item.type === 1) {
      block(blue, 0, 0.084, 0, 0.142, 0.168, 0.014);
      const front = surface(360, 428, (c) => c.drawImage(image, 120, 35, 360, 428, 0, 0, 360, 428));
      add(new T.PlaneGeometry(0.14, 0.166), print(front), 0, 0.084, 0.0073);
      block(blue, 0, 0.057, -0.026, 0.028, 0.12, 0.007).rotation.x = 0.36;
    } else {
      block(blue, 0, 0.013, 0, 0.172, 0.026, 0.084, 0.006);
      block(gold, 0, 0.025, 0, 0.165, 0.003, 0.08, 0.001);
      block(blue, 0, 0.028, 0, 0.163, 0.004, 0.077);
      const tag = surface(500, 105, (c, w, h) => {
        c.fillStyle = '#e5c584';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#18354b';
        c.font = '700 62px sans-serif';
        c.textAlign = 'center';
        c.fillText(awardTitle(), w / 2, 64, w - 80);
        c.font = 'bold 21px monospace';
        c.fillText('M D R   •   N° ' + String(edition).padStart(4, '0'), w / 2, 92);
        for (const x of [25, w - 25]) {
          c.beginPath();
          c.arc(x, 53, 6, 0, Math.PI * 2);
          c.fill();
        }
      });
      add(new T.PlaneGeometry(0.095, 0.018), print(tag), 0, 0.013, 0.0424);
      const stick = new T.Group();
      parent.add(stick);
      stick.rotation.z = -0.36;
      stick.position.set(-0.043, 0.03, 0);
      const part = (c, y, rt, rb, h) => add(new T.CylinderGeometry(rt, rb, h, 32), c, 0, y, 0, stick);
      part(gold, 0.006, 0.014, 0.02, 0.012);
      part(blue, 0.021, 0.012, 0.017, 0.024);
      part(gold, 0.033, 0.012, 0.012, 0.004);
      part(blue, 0.082, 0.008, 0.009, 0.096);
      part(gold, 0.085, 0.0095, 0.0095, 0.005);
      part(gold, 0.126, 0.0088, 0.0088, 0.004);
      part(blue, 0.034, 0.008, 0.009, 0.005);
      part(gold, 0.0365, 0.011, 0.011, 0.002);
      part(gold, 0.09, 0.009, 0.009, 0.001);
      part(blue, 0.13, 0.006, 0.008, 0.006);
      // Split, flattened fountain-pen nib and breather hole.
      const nib = new T.Shape();
      nib.moveTo(-0.0055, 0);
      nib.lineTo(-0.008, 0.009);
      nib.lineTo(0, 0.028);
      nib.lineTo(0.008, 0.009);
      nib.lineTo(0.0055, 0);
      add(
        new T.ExtrudeGeometry(nib, {
          depth: 0.0015,
          bevelThickness: 0.0006,
          bevelSize: 0.0005,
          bevelSegments: 3,
        }),
        gold,
        0,
        0.132,
        0,
        stick,
      );
      add(new T.CircleGeometry(0.0016, 20), blue, 0, 0.142, 0.0022, stick);
      add(new T.PlaneGeometry(0.0004, 0.017), blue, 0, 0.151, 0.0022, stick);
      const cap = new T.Group();
      cap.rotation.z = Math.PI / 2;
      cap.position.set(0.026, 0.041, -0.007);
      parent.add(cap);
      const capRing = (color, y, r, h) => add(new T.CylinderGeometry(r, r, h, 36), color, 0, y, 0, cap);
      capRing(blue, 0, 0.011, 0.074);
      capRing(gold, -0.036, 0.0114, 0.003);
      capRing(gold, 0.034, 0.0114, 0.004);
      capRing(gold, 0.029, 0.0114, 0.001);
      add(new RoundedBoxGeometry(0.004, 0.046, 0.0028, 2, 0.001), gold, 0, -0.013, 0.0108, cap);
      for (const x of [0.003, 0.052]) block(gold, x, 0.033, -0.007, 0.005, 0.007, 0.025);
      // A wider tap area for the slim pen shaft.
      add(
        new T.BoxGeometry(0.067, 0.123, 0.038),
        new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
        -0.01,
        0.093,
        0,
      );
    }
    parent.updateMatrixWorld();
  };
}
