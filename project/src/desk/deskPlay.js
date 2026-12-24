import { makePerks, paintPerk, perks } from './perkObjects.js';
import { play } from '../shared/audio.js';
import { t } from '../shared/i18n.js';

const perkLabel = (id) => perks.find((perk) => perk.id === id).label;
const objects = {
  pens: [() => t('輕撥筆筒裡的筆', 'Nudge pencils'), 'pencils', 635],
  photo: [() => t('輕轉風景相框', 'Turn frame'), 'key', 730],
  tray: [() => t('翻動文件', 'Flip papers'), 'folder', 560],
  eraser: [perkLabel, 'rubber', 450],
  trap: [perkLabel, 'weave', 530],
  award: [() => t('近看獎品', 'Inspect award'), 'select', 675],
};

// A brief impulse, with no permanent transform or idle animation loop.
export function nudgeObject(key, node, t) {
  const lift = t === 1 ? 0 : Math.sin(Math.PI * t) ** 2;
  const ring = Math.sin(5 * Math.PI * t) * (1 - t) ** 2;
  switch (key) {
    case 'pens':
      node.rotation.z = ring * 0.145;
      break;
    case 'photo':
      node.rotation.y = -0.38 + 0.19 * lift;
      break;
    case 'tray':
      node.position.z = 0.029 * lift;
      node.position.y = 0.057 + 0.004 * lift;
      node.rotation.x = -0.045 * lift;
      break;
    case 'eraser':
      node.position.x = node.userData.homeX + 0.013 * lift;
      node.rotation.y = -0.11 * lift;
      break;
    case 'trap':
      node.scale.set(1 - 0.22 * lift, 1 + 0.19 * lift, 1 + 0.19 * lift);
      break;
    case 'award':
      node.rotation.y = 0.34 + 0.24 * lift;
      break;
  }
}

export function deskPlay(still, reduced, requestDraw) {
  const images = {};
  for (const { id } of perks) {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 160;
    canvas.className = 'deskPerk';
    canvas.hidden = true;
    paintPerk(canvas, id);
    still.appendChild(canvas);
    images[id] = canvas;
  }
  images.award = document.getElementById('deskAward');
  let nodes,
    best = 0;
  const active = new Map();
  function attach(env) {
    active.clear();
    if (!env) {
      nodes = null;
      return;
    }
    const { frame, pencils, sheet } = env.props;
    nodes = {
      pens: pencils,
      photo: frame,
      tray: sheet,
      award: env.scene.getObjectByName('desk-prize'),
      ...makePerks(env.scene),
    };
    nodes.eraser.userData.homeX = nodes.eraser.position.x;
    sync(best);
  }
  function sync(count) {
    best = count;
    if (nodes) for (const p of perks) nodes[p.id].visible = best >= p.step;
  }
  function layout(project, hidden) {
    for (const { id, step, x, y, z, width } of perks) {
      const img = images[id];
      img.hidden = hidden || best < step;
      if (img.hidden) continue;
      const [cx, cy] = project(x, y, z);
      const w = (project(x + width / 2, y, z)[0] - cx) * 2.32;
      Object.assign(img.style, {
        left: cx - w / 2 + 'px',
        top: cy - (w * 2) / 9 + 'px',
        width: w + 'px',
      });
    }
  }
  function hit(e) {
    for (const { id } of perks) {
      if (images[id].hidden) continue;
      const r = images[id].getBoundingClientRect();
      if (
        Math.abs(e.clientX - r.left - r.width / 2) <= Math.max(20, r.width / 2) &&
        Math.abs(e.clientY - r.top - r.height / 2) <= Math.max(16, r.height / 2)
      )
        return id;
    }
  }
  function touch(id, e) {
    if (!Object.hasOwn(objects, id)) return false;
    const [, sound, duration] = objects[id];
    play(sound);
    if (reduced) return true;
    if (nodes) {
      active.set(id, { start: performance.now(), duration });
      requestDraw();
    } else if (images[id]) {
      const transform =
        id === 'trap' ? 'scale(.77,1.17)' : id === 'eraser' ? 'translateX(14%) rotate(6deg)' : 'rotate(3deg)';
      images[id].animate?.([{ transform: 'none' }, { transform }, { transform: 'none' }], {
        duration,
        easing: 'ease-in-out',
      });
    } else {
      // A reflected glint and a contact sound also work on the flattened still.
      const light = document.createElement('i');
      light.className = 'deskGlint';
      light.style.left = e.clientX + 'px';
      light.style.top = e.clientY + 'px';
      light.onanimationend = () => light.remove();
      still.parentElement.append(light);
      setTimeout(() => light.remove(), 800);
    }
    return true;
  }
  function tick(now) {
    for (const [id, { start, duration }] of active) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      nudgeObject(id, nodes[id], t);
      if (t === 1) active.delete(id);
    }
    return active.size > 0;
  }
  return { attach, sync, layout, hit, touch, tick, label: (id) => objects[id]?.[0](id) };
}
