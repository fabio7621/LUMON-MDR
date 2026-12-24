import test from 'node:test';
import assert from 'node:assert/strict';
import { Archive } from '../src/refinement/archive.js';
import { FieldMotion } from '../src/refinement/fieldMotion.js';
import { FileSession } from '../src/refinement/refinement.js';
import { ballRate } from '../src/refinement/trackball.js';

function setup(reduced = false, portrait = true) {
  const archive = new Archive({ getItem: () => null, setItem: () => {} });
  const f = new FileSession({ archive, reduced });
  f.layout(...(portrait ? [720, 1140] : [1280, 880]));
  return [f, new FieldMotion(f, reduced)];
}
const page = (f) => [f.pageX, f.pageY];
const lens = (f) => [f.lens.x, f.lens.y];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should be near ${b}`);

function wheel(m, time, data) {
  let handled = false;
  m.wheel({ deltaMode: 0, deltaX: 0, deltaY: 0, ...data, preventDefault: () => (handled = true) }, time);
  return handled;
}

for (const reduced of [false, true]) {
  const mode = reduced ? 'reduced motion' : 'normal motion';
  test(mode + ' • mobile ball transfers only excess movement to the field and stops on release', () => {
    const [f, m] = setup(reduced);
    const [x, y] = page(f);
    f.pick(f.solution[0]);
    m.roll(1.5, -1, 100);
    assert.deepEqual(page(f), [x, y]);
    near(f.lens.x, 0.5 + 1.5 / f.nx);
    near(f.lens.y, 0.5 - 1 / f.ny);
    m.roll(f.nx / 2 - 1.5, 0, 130);
    assert.ok(f.pageX > x && f.pageX < x + 2);
    near(f.pageX + f.lens.x * f.nx, x + f.nx);
    const edgeLens = lens(f);
    const start = f.pageX;
    for (let now = 130; now <= 580; now += 30) m.tick(now);
    assert.ok(f.pageX > start + 1);
    assert.equal(f.pageY, y);
    assert.deepEqual(lens(f), edgeLens);
    m.endRoll();
    const end = page(f);
    m.tick(980);
    assert.deepEqual(page(f), end);
    assert.deepEqual(f.path, [f.solution[0]]);
  });

  test(mode + ' • wheel supports trackpads, Shift, lines, pages and unchanged selection', () => {
    const [f, m] = setup(reduced, false);
    const [x, y] = page(f);
    f.pick(f.solution[0]);
    const settle = (time) => {
      m.tick(time + 500);
      m.tick(time + 550);
    };
    assert.ok(wheel(m, 0, { deltaX: -18, deltaY: 72 }));
    assert.deepEqual(page(f), reduced ? [x - 0.5, y + 2] : [x, y]);
    settle(0);
    assert.deepEqual(page(f), [x - 0.5, y + 2]);
    wheel(m, 600, { shiftKey: true, deltaMode: 1, deltaY: 3 });
    settle(600);
    assert.deepEqual(page(f), [x + 2.5, y + 2]);
    wheel(m, 1200, { deltaMode: 2, deltaX: -2, deltaY: 2 });
    settle(1200);
    assert.deepEqual(page(f), [0, f.rows - f.ny]);
    assert.deepEqual(lens(f), [0.5, 0.5]);
    assert.deepEqual(f.path, [f.solution[0]]);
  });
}

test('pushing diagonally scrolls both axes, reversing one releases only that axis', () => {
  const [f, m] = setup();
  const [x, y] = page(f);
  m.roll(-f.nx / 2, f.ny / 2, 0);
  assert.ok(f.pageX < x && f.pageY > y);
  const [x1, y1] = page(f);
  m.tick(250);
  assert.ok(f.pageX < x1 && f.pageY > y1);
  near(x1 - f.pageX, f.pageY - y1);
  const [x2, y2] = page(f);
  const [lx, ly] = lens(f);
  m.roll(1, 0, 260);
  m.tick(460);
  near(f.lens.x, lx + 1 / f.nx);
  assert.equal(f.pageX, x2);
  assert.ok(f.pageY > y2);
  m.roll(0, -1, 470);
  near(f.lens.y, ly - 1 / f.ny);
  const atRest = page(f);
  m.tick(860);
  assert.deepEqual(page(f), atRest);
});

test('all four corners are reachable, bounded, and reversible after holding the ball', () => {
  const [f, m] = setup();
  let now = 0;
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    m.roll(sx * 300, sy * 300, now);
    const corner = [sx > 0 ? f.cols - f.nx : 0, sy > 0 ? f.rows - f.ny : 0];
    const [lx, ly] = lens(f);
    assert.ok(lx > 0 && lx < 1 && ly > 0 && ly < 1);
    m.tick(now + 400);
    assert.deepEqual(page(f), corner);
    m.roll(-sx, -sy, now + 450);
    near(f.lens.x, lx - sx / f.nx);
    near(f.lens.y, ly - sy / f.ny);
    assert.deepEqual(page(f), corner);
    now += 500;
  }
});

test('cancel, invalid deltas, zoom gestures and filing cannot quietly pan a file', () => {
  const [f, m] = setup();
  m.roll(f.nx, 0, 1);
  m.stop();
  const before = [...page(f), ...lens(f)];
  assert.equal(wheel(m, 10, { ctrlKey: true, deltaY: 88 }), false);
  assert.equal(wheel(m, 20, { metaKey: true, deltaY: 88 }), false);
  wheel(m, 30, { deltaY: Infinity });
  m.roll(NaN, 2, 40);
  m.tick(800);
  assert.deepEqual([...page(f), ...lens(f)], before);
  for (const n of f.solution) f.pick(n);
  f.submit(f.target, 820);
  assert.ok(f.busy);
  m.roll(-70, 30, 850);
  wheel(m, 860, { deltaX: -72 });
  m.tick(930);
  assert.deepEqual([...page(f), ...lens(f)], before);
});

test('touch gain reaches both edges within the available thumb travel on a portrait phone', () => {
  const [f, m] = setup();
  const [x, y] = page(f);
  const rx = ballRate(true, 330, 390, f.nx);
  const ry = ballRate(true, 788, 844, f.ny);
  m.roll(48 * rx, 44 * ry, 0);
  assert.ok(f.pageX > x && f.pageY > y);
});

test('short landscape • a thumb starting near the right rim can pan before reaching the bezel', () => {
  const [f, m] = setup();
  f.compact = true;
  f.layout(1280, 850);
  assert.equal(f.nx, 28);
  const [x, y] = page(f);
  const rx = ballRate(true, 602, 640, f.nx);
  m.roll(26 * rx, 0, 10);
  assert.ok(f.pageX > x);
  assert.equal(f.pageY, y);
  const moved = f.pageX;
  m.tick(260);
  assert.ok(f.pageX > moved);
});

test('mouse gain preserves ordinary tracking and accommodates either constrained edge', () => {
  const [f] = setup(false, false);
  const ordinary = ballRate(false, 420, 1280, f.nx);
  near(ordinary, 0.065);
  for (const x of [60, 1220]) assert.ok(ballRate(false, x, 1280, f.nx) > ordinary);
});
