import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { DESK_X, DESK_Z, pose, applyCamera, projectKeyboard } from '../src/scene/model.js';
import { milestones } from '../src/refinement/archive.js';
import { makePerks, paintPerk, perks } from '../src/desk/perkObjects.js';

// Only the texture painting needs a canvas. Geometry, projection and raycasts
// below use real Three.js objects without needing a browser or WebGL context.
function canvas() {
  const calls = [];
  const brush = new Proxy(
    {},
    {
      get:
        (_, key) =>
        (...args) => {
          calls.push([key, ...args]);
          if (key === 'createLinearGradient' || key === 'createRadialGradient') return { addColorStop() {} };
        },
    },
  );
  return { width: 360, height: 160, calls, getContext: () => brush };
}

function desk(t) {
  const prior = globalThis.document;
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  globalThis.document = { createElement: canvas };
  const scene = new T.Scene();
  const models = makePerks(scene);
  scene.updateMatrixWorld(true);
  return { scene, models };
}

test('physical milestones use the archive labels and fit between keyboard and desk edge', (t) => {
  const { models } = desk(t);
  assert.deepEqual(
    perks.map((p) => p.step),
    [2, 5],
  );
  for (const p of perks) {
    const model = models[p.id];
    assert.equal(p.label, milestones[p.step]);
    assert.equal(model.userData.hit, p.id);
    assert.equal(model.name, p.id);
    assert.equal(model.visible, false);
    assert.equal(model.rotation.y, 0);
    assert.deepEqual(model.position.toArray(), [DESK_X + p.x, 0, DESK_Z + p.z]);
    const bounds = new T.Box3();
    model.traverse((child) => {
      if (child.isMesh && !child.material.transparent) bounds.expandByObject(child, true);
    });
    assert.ok(bounds.min.z > DESK_Z + 0.318 && bounds.max.z < DESK_Z + 0.4035);
    assert.ok(Math.abs(bounds.min.y) < 1e-6);
  }
});

test('touch targets extend past each prop without intercepting the trackball or arrow keys', (t) => {
  const { scene, models } = desk(t);
  const camera = new T.PerspectiveCamera(42, 1, 0.016, 36);
  const ray = new T.Raycaster();
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    applyCamera(camera, pose(width / height), width / height);
    function pick(x, y) {
      ray.setFromCamera({ x, y }, camera);
      return ray.intersectObjects(scene.children, true).find((h) => !h.object.material.transparent)?.object;
    }
    for (const p of perks) {
      models[p.id].visible = true;
      const world = new T.Vector3(DESK_X + p.x + p.width / 2 + 0.008, p.y, DESK_Z + p.z);
      const ndc = world.project(camera);
      const target = pick(ndc.x, ndc.y);
      assert.equal(target?.parent, models[p.id]);
      assert.equal(target.material.colorWrite, false);
      assert.equal(target.material.depthWrite, false);
    }
    const keys = projectKeyboard(camera, { left: 0, top: 0, width, height });
    for (const { x, y } of Object.values(keys))
      assert.equal(pick((2 * x) / width - 1, 1 - (2 * y) / height), undefined);
  }
});

test('both still-mode illustrations clear their canvas and balance drawing state', () => {
  for (const { id } of perks) {
    const c = canvas();
    paintPerk(c, id);
    assert.deepEqual(c.calls[0], ['clearRect', 0, 0, 360, 160]);
    const count = (name) => c.calls.filter(([op]) => op === name).length;
    assert.ok(count('fill') > 0);
    assert.equal(count('save'), count('restore'));
    assert.ok(count(id === 'trap' ? 'ellipse' : 'fillText') > 0);
  }
});
