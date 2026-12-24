import { FieldMotion, positionMonitor } from '../src/refinement/fieldMotion.js';
import { getLanguage, setLanguage } from '../src/shared/i18n.js';
import './motion.test.mjs';
import './arrow.test.mjs';
import './selection.test.mjs';
import './perkObjects.test.mjs';
import { nudgeObject } from '../src/desk/deskPlay.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Archive, files } from '../src/refinement/archive.js';
import { adjacent, FileSession } from '../src/refinement/refinement.js';

const desktop = [1280, 880];
const mobile = [720, 1140];
const allCodes = Array.from({ length: 20 }, (_, i) => i);

function memory(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

function session(options = {}) {
  return new FileSession({ archive: new Archive(memory()), ...options });
}

function tapBin(f, l, bin, now) {
  f.tap(l.side + (bin + 0.5) * l.bw, l.h * 0.835, l, now);
}

function solve(f, now) {
  for (const tile of f.solution) assert.equal(f.pick(tile, now), true);
  f.submit(f.target, now);
  f.tick(now + 1500);
}

// Enumerate paths independently to catch a second accidental solution anywhere in the field.
function findPaths({ digits, goal, cols, rows }) {
  const paths = [],
    path = [];
  function step(i) {
    if (digits[i] !== goal[path.length] || path.includes(i)) return;
    path.push(i);
    if (path.length === goal.length) paths.push(path.slice());
    else {
      if (i % cols > 0) step(i - 1);
      if (i % cols < cols - 1) step(i + 1);
      if (i >= cols) step(i - cols);
      if (i < cols * (rows - 1)) step(i + cols);
    }
    path.pop();
  }
  for (let n = 0; n < digits.length; n++) step(n);
  return paths;
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' should be near ' + expected);
}

for (const size of [desktop, mobile]) {
  const screen = size === desktop ? 'desktop' : 'mobile';
  for (let index = 0; index < 8; index++) {
    test(screen + ' • ' + files[index][0] + ' • all 20 sequences via screen taps', () => {
      const store = memory();
      const perks = [];
      let finishes = 0,
        saves = 0;
      const f = session({
        archive: new Archive(store),
        milestone: (n, name) => perks.push([n, name]),
        finish: () => finishes++,
        update: () => saves++,
      });
      f.open(index);
      const l = f.layout(...size);
      assert.equal(l.mobile, size === mobile);
      assert.equal(f.filename, files[index][0]);
      const expected = [0, 0, 0, 0, 0];
      for (let i = 0; i < 20; i++) {
        const now = 2000 * i;
        const { code, solution, digits, goal } = f;
        assert.equal(f.percent, i * 5);
        assert.equal(f.target, Math.floor(code / 4));
        assert.ok(goal.length >= 3 && goal.length <= 5);
        assert.equal(new Set(solution).size, goal.length);
        assert.deepEqual(
          solution.map((n) => digits[n]),
          goal,
        );
        assert.deepEqual(
          findPaths(f),
          [solution],
          'one matching path in ' + f.filename + ', puzzle ' + (i + 1),
        );
        f.centerOn(solution[0]);
        for (const n of solution) {
          const [x, y] = f.point(n, l, now / 1000);
          assert.equal(f.tileAt(x, y, l), n);
          f.tap(x, y, l, now);
        }
        assert.deepEqual(f.path, solution);
        assert.equal(f.matches, true);
        expected[f.target] += 25;
        tapBin(f, l, f.target, now);
        assert.equal(f.flight.correct, true);
        f.tick(now + 400);
        assert.equal(f.busy, true);
        assert.equal(f.percent, 5 * i);
        f.tick(now + 900);
        f.tick(now + 1800);
        assert.equal(f.busy, false);
        assert.equal(f.selected, false);
        assert.equal(f.percent, 5 * (i + 1));
        assert.equal(saves, i + 1);
        assert.deepEqual(f.scores, expected);
        const restored = session({ archive: new Archive(store) });
        assert.equal(restored.filename, f.filename);
        assert.deepEqual(restored.data, f.data);
        assert.deepEqual(restored.goal, f.goal);
        assert.deepEqual(restored.scores, f.scores);
        assert.equal(restored.archive.awards.length, i === 19 ? 1 : 0);
      }
      assert.deepEqual(perks, [
        [2, '橡皮擦'],
        [5, '編織指套'],
        [15, '音樂舞蹈體驗'],
      ]);
      assert.deepEqual(
        [...f.data.refined].sort((a, b) => a - b),
        allCodes,
      );
      assert.deepEqual(f.scores, [100, 100, 100, 100, 100]);
      assert.equal(f.ready, true);
      assert.equal(f.target, null);
      assert.equal(finishes, 1);
      assert.deepEqual(f.archive.display, { file: index, round: 0, type: index % 3 });
    });
  }

  test(screen + ' • orthogonal neighbors only, no diagonals or row wrap, reversible picks', () => {
    const f = session();
    f.layout(...size);
    const w = f.cols,
      n = w + 2;
    for (const offset of [-1, 1, -w, w]) {
      assert.ok(adjacent(n, n + offset, w));
      assert.ok(f.pick(n));
      assert.ok(f.pick(n + offset));
      f.undo();
      assert.deepEqual(f.path, [n]);
      f.clear();
    }
    for (const [a, b] of [
      [n, n + w + 1],
      [n, n - w - 1],
      [n, n + 2],
      [w - 1, w],
      [w, w - 1],
    ]) {
      assert.equal(adjacent(a, b, w), false);
      f.pick(a, 10);
      assert.equal(f.pick(b, 20), false);
      assert.deepEqual(f.path, [a]);
      assert.equal(f.denied.n, b);
      f.tick(500);
      assert.equal(f.denied, null);
      f.clear();
    }
    for (const invalid of [-1, 0.5, w * f.rows]) assert.equal(f.pick(invalid), false);
    f.pick(0);
    f.pick(1);
    f.pick(2);
    f.pick(1);
    assert.deepEqual(f.path, [0]);
    f.pick(0);
    assert.equal(f.selected, false);
  });

  test(screen + ' • drifting digits stay in their cells and reduced motion dampens movement', () => {
    const f = session();
    const l = f.layout(...size);
    const original = f.digits.slice();
    for (let n = 0; n < original.length; n++) {
      f.centerOn(n);
      for (const t of [0, 1, 7.5, 120]) assert.equal(f.tileAt(...f.point(n, l, t), l), n);
    }
    f.centerOn(0);
    const a = f.point(0, l, 0),
      b = f.point(0, l, 1);
    const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v);
    assert.ok(distance(a, b) > 0);
    f.reduced = true;
    assert.ok(distance(f.point(0, l, 0), f.point(0, l, 1)) < distance(a, b));
    assert.deepEqual(f.digits, original);
  });

  test(screen + ' • the first target lies beyond the initial viewport, with stable data on return', () => {
    const f = session();
    const l = f.layout(...size);
    assert.deepEqual([f.cols, f.rows], [72, 42]);
    assert.equal(f.digits.length, f.cols * f.rows);
    assert.ok(l.nx < f.cols && l.ny < f.rows);
    assert.equal(f.filename, 'Cold Harbor');
    const digits = f.digits.slice(),
      goal = f.goal.slice(),
      trail = f.solution.slice();
    const [first, second] = trail;
    for (const tile of trail) assert.equal(f.tileAt(...f.point(tile, l, 0), l), -1);
    f.centerOn(first);
    const firstXY = f.point(first, l, 0);
    f.tap(...firstXY, l, 0);
    assert.deepEqual(f.path, [first]);
    const [x, y] = [f.pageX, f.pageY];
    f.pan(-f.cols, -f.rows);
    assert.equal(f.pageX, 0);
    assert.equal(f.pageY, 0);
    f.pan(2 * f.cols, 2 * f.rows);
    near(f.pageX, f.cols - l.nx);
    near(f.pageY, f.rows - l.ny);
    f.pan(x - f.pageX, y - f.pageY);
    assert.deepEqual(f.path, [first]);
    assert.deepEqual(f.digits, digits);
    assert.deepEqual(f.goal, goal);
    assert.deepEqual(f.solution, trail);
    const [backX, backY] = f.point(first, l, 0);
    near(backX, firstXY[0]);
    near(backY, firstXY[1]);
    f.tap(...f.point(second, l, 2), l, 2000);
    assert.deepEqual(f.path, [first, second]);
    assert.equal(f.percent, 0);
  });

  test(screen + ' • fractional pans and keyboard shifts move one continuous field', () => {
    const f = session();
    const l = f.layout(...size);
    const tile = f.cols * Math.floor(f.rows / 2) + Math.floor(f.cols / 2);
    f.centerOn(tile);
    const original = f.digits.slice();
    const [x, y] = f.point(tile, l, 12);
    f.pan(0.375, -0.625);
    const [newX, newY] = f.point(tile, l, 12);
    near(newX, x - 0.375 * l.cw);
    near(newY, y + 0.625 * l.ch);
    assert.equal(f.tileAt(newX, newY, l), tile);
    f.tap(newX, newY, l, 12000);
    const at = [f.pageX, f.pageY];
    f.shift(-1, 2);
    assert.ok(f.pageX < at[0] && f.pageY > at[1]);
    f.shift(1, -2);
    near(f.pageX, at[0]);
    near(f.pageY, at[1]);
    assert.deepEqual(f.path, [tile]);
    assert.deepEqual(f.digits, original);
    assert.equal(f.tileAt(l.side - 1, l.top, l), -1);
    assert.equal(f.tileAt(l.side, l.bottom + 1, l), -1);
  });

  test(screen + ' • the lens moves independently of the field, pointer, and selected digits', () => {
    const f = session();
    const l = f.layout(...size);
    const [first, second] = f.solution;
    f.centerOn(first);
    const camera = [f.pageX, f.pageY];
    const lens = () => [f.lens.x, f.lens.y];
    assert.deepEqual(lens(), [0.5, 0.5]);
    f.tap(...f.point(first, l, 0), l, 0);
    assert.ok(f.moveLens(-2, 1));
    near(f.lens.x, 0.5 - 2 / l.nx);
    near(f.lens.y, 0.5 + 1 / l.ny);
    const position = lens();
    f.move(...f.point(second, l, 0), l);
    assert.deepEqual([f.pageX, f.pageY], camera);
    assert.deepEqual(f.path, [first]);
    f.tap(...f.point(second, l, 0), l, 100);
    f.shift(-1, -1);
    near(f.pageX, camera[0] - 1);
    near(f.pageY, camera[1] - 1);
    assert.deepEqual(lens(), position);
    f.pan(1, 1);
    f.layout(...(size === desktop ? mobile : desktop));
    assert.deepEqual(lens(), position);
    assert.deepEqual(f.path, [first, second]);
    assert.equal(f.percent, 0);
  });

  test(screen + ' • without hints, digits grow gradually under the lens and shrink after it moves', () => {
    const f = session();
    const l = f.layout(...size);
    f.setHints(false);
    const center = Math.floor(f.rows / 2) * f.cols + Math.floor(f.cols / 2);
    const destination = center + 4;
    f.centerOn(center);
    const drawn = new Map();
    const record = (digit, x, y, font) => {
      const n = f.tileAt(x, y, l);
      if (n === center || n === destination) {
        assert.equal(String(digit), String(f.digits[n]));
        drawn.set(n, { x, y, size: parseFloat(font.match(/[\d.]+px/)[0]) });
      }
    };
    let time = 0;
    function advance(frames) {
      for (let i = 0; i < frames; i++) {
        drawn.clear();
        time += 32;
        drawText(f, size, time, record);
      }
      return [drawn.get(center).size, drawn.get(destination).size];
    }
    const [large, normal] = advance(25);
    assert.ok(large > 1.2 * normal);
    f.move(...f.point(destination, l, time / 1000), l);
    near(advance(5)[1], normal);
    f.moveLens(4, 0);
    const [shrinking, growing] = advance(3);
    const [small, enlarged] = advance(22);
    assert.ok(large > shrinking && shrinking > small);
    assert.ok(normal < growing && growing < enlarged);
    assert.ok(enlarged > 1.2 * small);
    assert.deepEqual(f.path, []);
    const { x, y } = drawn.get(destination);
    f.tap(x, y, l, time);
    assert.deepEqual(f.path, [destination]);
  });
}

test('The lens stops at field edges and ignores invalid input or movement during filing', () => {
  const f = session();
  f.layout(...desktop);
  const position = [f.pageX, f.pageY];
  assert.ok(f.moveLens(100, -100));
  assert.ok(f.lens.x > 0.9 && f.lens.x <= 1 && f.lens.y >= 0 && f.lens.y < 0.1);
  const edge = [f.lens.x, f.lens.y];
  for (const delta of [
    [1, -1],
    [NaN, 1],
    [1, Infinity],
  ]) {
    assert.equal(f.moveLens(...delta), false);
    assert.deepEqual([f.lens.x, f.lens.y], edge);
  }
  for (const n of f.solution) f.pick(n);
  f.submit(f.target, 1000);
  assert.ok(f.busy);
  assert.equal(f.moveLens(-2, 1), false);
  assert.deepEqual([f.lens.x, f.lens.y], edge);
  assert.deepEqual([f.pageX, f.pageY], position);
});

// Exercise the real draw path without a browser. Record text instead of pixel colors.
function drawText(f, size, now, observe) {
  const text = [];
  const gradient = () => ({ addColorStop() {} });
  const ctx = {
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fillText(value, x, y) {
      text.push(value);
      observe?.(value, x, y, this.font);
    },
  };
  for (const method of [
    'save',
    'restore',
    'translate',
    'scale',
    'ellipse',
    'arc',
    'beginPath',
    'moveTo',
    'lineTo',
    'bezierCurveTo',
    'stroke',
    'fill',
    'fillRect',
    'strokeRect',
    'rect',
    'clip',
    'rotate',
    'closePath',
    'setLineDash',
    'quadraticCurveTo',
  ])
    ctx[method] = () => {};
  f.draw(ctx, ...size, now);
  return text;
}

test('Incorrect order resets the path, incorrect bin allows retry, incomplete input never commits', () => {
  const sounds = [];
  const f = session({ sound: (name) => sounds.push(name) });
  const l = f.layout(...desktop);
  const { target, solution } = f;
  f.centerOn(solution[0]);
  const digits = f.digits.slice();
  assert.ok(drawText(f, desktop, 0).includes(f.filename));
  f.submit(target, 0);
  assert.equal(f.report.bin, target);
  f.pick(solution.at(-1));
  f.submit(target, 5);
  assert.equal(f.busy, false);
  for (const n of solution.slice(0, -1).reverse()) f.pick(n);
  assert.equal(f.completePath, true);
  assert.equal(f.matches, false);
  tapBin(f, l, target, 10);
  assert.equal(f.flight.valid, false);
  f.tick(700);
  assert.ok(drawText(f, desktop, 700).includes('錯誤'));
  f.tick(1400);
  assert.deepEqual(f.path, []);
  assert.equal(f.percent, 0);
  for (const n of solution) f.pick(n);
  tapBin(f, l, (target + 1) % 5, 1500);
  assert.equal(f.flight.valid, true);
  assert.equal(f.flight.correct, false);
  f.clear();
  f.undo();
  f.submit(target, 1600);
  f.tick(2100);
  f.tick(2900);
  assert.equal(f.percent, 0);
  assert.deepEqual(f.digits, digits);
  assert.deepEqual(f.path, solution);
  assert.equal(sounds.filter((event) => event === 'error').length, 2);
  tapBin(f, l, target, 3000);
  f.tick(4000);
  assert.equal(f.percent, 5);
  assert.equal(f.report.bin, target);
  assert.ok(drawText(f, desktop, 4000).includes('完成 5%'));
  f.tick(5100);
  assert.equal(f.report, null);
});

test('Language survives a reload independently of the archive and works with storage disabled', async (context) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  context.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const storage = memory({ 'mdr.workstation.v4': 'saved-game' });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  const first = await import('../src/shared/i18n.js?first');
  assert.equal(first.getLanguage(), 'zh');
  first.setLanguage('en');
  const reload = await import('../src/shared/i18n.js?reload');
  assert.equal(reload.t('提示', 'Hints'), 'Hints');
  assert.equal(storage.getItem('mdr.workstation.v4'), 'saved-game');

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage disabled'); },
  });
  const privateWindow = await import('../src/shared/i18n.js?private');
  assert.equal(privateWindow.getLanguage(), 'zh');
  privateWindow.setLanguage('en');
  assert.equal(privateWindow.getLanguage(), 'en');
});

test('Switching languages updates live field feedback and preserves the active puzzle', (context) => {
  const initial = getLanguage();
  context.after(() => setLanguage(initial));
  setLanguage('zh');
  let message;
  const f = session({ notify: (value) => (message = value) });
  f.layout(...desktop);
  f.centerOn(f.solution[0]);
  f.pick(f.solution[0]);
  const position = [f.pageX, f.pageY];
  const labels = {
    setAttribute(name, value) {
      this[name] = value;
    },
  };
  const monitor = positionMonitor(f, labels, { style: {} }, labels);
  monitor();
  assert.match(labels['aria-label'], /目前視野/);
  assert.match(labels['aria-description'], /放大鏡/);
  assert.match(message, /相鄰/);
  assert.ok(drawText(f, desktop, 0).includes('目標'));

  setLanguage('en');
  f.refreshMessage();
  monitor();
  assert.match(labels['aria-label'], /column/);
  assert.match(labels['aria-description'], /Lens/);
  assert.match(message, new RegExp('adjacent ' + f.goal[1]));
  const field = drawText(f, desktop, 10);
  assert.ok(field.includes('TARGET') && field.includes('BIN 01'));
  assert.deepEqual([f.pageX, f.pageY], position);
  assert.deepEqual(f.path, [f.solution[0]]);

  for (const n of f.solution.slice(1)) f.pick(n);
  f.submit(1, 20);
  f.tick(700);
  assert.ok(drawText(f, desktop, 700).includes('Nope.'));
  assert.match(message, /Wrong bin/);
  setLanguage('zh');
  f.refreshMessage();
  assert.match(message, /分類錯誤/);
  assert.ok(drawText(f, desktop, 800).includes('錯誤'));
  f.tick(1400);
  assert.deepEqual(f.path, f.solution);
  f.submit(f.target, 1500);
  f.tick(2300);
  setLanguage('en');
  assert.ok(drawText(f, desktop, 2400).includes('5% Complete'));
  assert.equal(f.percent, 5);
});

test('Hints show the next digit, expire, and reset an off-trail selection without awarding progress', () => {
  const f = session();
  f.layout(...mobile);
  const [first, second] = f.solution;
  assert.equal(f.visible(first), false);
  f.hint(10);
  assert.ok(f.solution.every((tile) => f.visible(tile)));
  assert.equal(f.hintTile, first);
  assert.ok(f.tipUntil > 10);
  f.pick(first);
  f.hint(20);
  assert.equal(f.hintTile, second);
  assert.deepEqual(f.path, [first]);
  assert.ok(drawText(f, mobile, 500).includes(f.filename));
  f.tick(3000);
  assert.equal(f.tipUntil, 0);
  f.clear();
  f.pick(first + 1);
  f.hint(3100);
  assert.equal(f.hintTile, first);
  assert.deepEqual(f.path, []);
  assert.equal(f.percent, 0);
});

test('Disabling hints cancels the cue and preserves camera and input when hints are requested', () => {
  const f = session();
  f.layout(...desktop);
  f.hint(0);
  assert.ok(f.tipUntil > 0);
  f.setHints(false);
  assert.equal(f.tipUntil, 0);
  assert.equal(f.hintTile, -1);
  const wrong = f.solution[0] === 0 ? 1 : 0;
  f.centerOn(wrong);
  f.pick(wrong);
  const position = [f.pageX, f.pageY];
  f.hint(500);
  assert.deepEqual([f.pageX, f.pageY], position);
  assert.equal(f.tipUntil, 0);
  assert.deepEqual(f.path, [wrong]);
  assert.equal(f.percent, 0);
  f.clear();
  f.setHints(true);
  f.hint(1000);
  assert.ok(f.visible(f.solution[0]));
  assert.ok(f.tipUntil > 1000);
  assert.equal(f.hintTile, f.solution[0]);
  assert.equal(f.percent, 0);
});

test('Rotation preserves selections and does not settle a submission ahead of the animation clock', () => {
  const f = session();
  f.layout(...desktop);
  const goal = f.goal.slice(),
    digits = f.digits.slice();
  f.centerOn(f.solution[0]);
  f.pick(f.solution[0]);
  f.layout(1600, 940);
  assert.ok(f.selected);
  f.layout(...mobile);
  assert.deepEqual(f.path, [f.solution[0]]);
  assert.deepEqual(f.digits, digits);
  assert.deepEqual(f.goal, goal);
  const code = f.code;
  for (const n of f.solution.slice(1)) f.pick(n);
  f.submit(f.target, 0);
  assert.ok(f.busy);
  f.layout(...desktop);
  f.layout(...mobile);
  assert.ok(f.busy);
  assert.equal(f.percent, 0);
  f.tick(300);
  assert.ok(f.busy);
  f.tick(3000);
  assert.equal(f.busy, false);
  assert.deepEqual(f.data.refined, [code]);
  assert.equal(f.percent, 5);
});

test('Separate files, one award per round, replay and exhibit survive reloads', () => {
  const store = memory();
  const a = new Archive(store);
  const f = session({ archive: a });
  f.open(1);
  solve(f, 0);
  f.open(0);
  assert.equal(f.percent, 0);
  assert.equal(a.grant(), null);
  assert.equal(a.replay(), false);
  for (let round = 0; round < 3; round++) {
    const goal = f.goal.slice();
    for (let i = 0; i < 20; i++) solve(f, (20 * round + i + 1) * 2000);
    const prize = a.grant();
    assert.deepEqual(prize, { type: round, file: 0, round });
    assert.equal(a.grant(), prize);
    assert.equal(a.awards.length, round + 1);
    assert.deepEqual(new Archive(store).display, prize);
    if (round === 2) break;
    assert.ok(a.replay());
    f.open(0);
    assert.equal(f.percent, 0);
    assert.equal(a.earned(), undefined);
    assert.notDeepEqual(f.goal, goal);
  }
  a.exhibit(0);
  f.open(1);
  const restored = session({ archive: new Archive(store) });
  assert.equal(restored.archive.index, 1);
  assert.equal(restored.percent, 5);
  assert.equal(restored.archive.record(0).refined.length, 20);
  assert.deepEqual(restored.archive.display, a.awards[0]);
  assert.equal(restored.archive.awards.length, 3);
});

test('v3 serial numbers map to the same filenames, and the next save writes a clean v4 archive', () => {
  const oldFiles = [
    'Cold Harbor',
    'Siena',
    'Dranesville',
    'Tumwater',
    'Bellingham',
    'Kier',
    'Montauk',
    'Allentown',
  ];
  for (const [i, name] of oldFiles.entries()) {
    const old = { serial: i + 8, refined: [0, 3, 3, -1, 20, 5, 1.5, null, '2'] };
    const store = memory({ 'mdr.workstation.v3': JSON.stringify(old) });
    const f = session({ archive: new Archive(store) });
    assert.equal(f.filename, name);
    assert.deepEqual(f.data.refined, [0, 3, 5]);
    solve(f, 0);
    const saved = JSON.parse(store.getItem('mdr.workstation.v4'));
    assert.equal(saved.records.length, 8);
    assert.deepEqual(saved.records[saved.current], f.data);
    assert.equal(session({ archive: new Archive(store) }).percent, 20);
  }
});

test('Finished legacy files recover their award only once, including after an interrupted v4 save', () => {
  const old = { serial: 2, refined: allCodes };
  const store = memory({ 'mdr.workstation.v3': JSON.stringify(old) });
  const a = new Archive(store);
  assert.equal(files[a.index][0], 'Dranesville');
  assert.equal(a.awards.length, 1);
  assert.equal(new Archive(store).awards.length, 1);
  const saved = JSON.parse(store.getItem('mdr.workstation.v4'));
  saved.collection = [];
  saved.display = -1;
  store.setItem('mdr.workstation.v4', JSON.stringify(saved));
  const recovered = new Archive(store);
  assert.deepEqual(recovered.awards, a.awards);
  assert.equal(new Archive(store).awards.length, 1);
});
test('Denser fields preserve the previous type size and independent taps on adjacent glyphs', () => {
  for (const [size, columns, rows, oldColumns, oldRows] of [
    [desktop, 36, 16, 28.6, 11.7],
    [mobile, 16, 18, 12.4, 14.6],
    [[1280, 732], 28, 12, 21.6, 8.7],
    [[720, 646], 16, 12, 12.4, (10 * 646) / 720],
  ]) {
    const f = session();
    f.compact = size !== desktop;
    f.shortPortrait = size[0] === 720 && size[1] < size[0];
    f.setHints(false);
    const l = f.layout(...size);
    assert.deepEqual([l.nx, l.ny], [columns, rows]);
    f.pan(-f.cols, -f.rows);
    const oldWidth = (l.w - 2 * l.side) / oldColumns;
    const oldHeight = (l.bottom - l.top) / oldRows;
    assert.ok(l.cw < oldWidth && l.ch < oldHeight);
    const glyphs = new Map();
    drawText(f, size, 800, (digit, x, y, font) => {
      const n = f.tileAt(x, y, l);
      if (n < 0) return;
      assert.equal(String(digit), String(f.digits[n]));
      glyphs.set(n, { x, y, size: parseFloat(font.match(/[\d.]+px/)[0]) });
    });
    assert.equal(glyphs.size, columns * rows);
    near(glyphs.get(0).size, Math.min(oldWidth * 0.655, oldHeight * 0.743) * (2 / 3));
    for (const n of [0, 1, f.cols + 1]) {
      const { x, y } = glyphs.get(n);
      f.tap(x, y, l, 800);
    }
    assert.deepEqual(f.path, [0, 1, f.cols + 1]);
  }
});

test('A smaller viewport preserves the search position when a selection was scrolled out of view', () => {
  const f = session();
  f.layout(...desktop);
  f.centerOn(f.solution[0]);
  f.pick(f.solution[0]);
  f.pan(-20, 4);
  const center = [f.pageX + f.nx / 2, f.pageY + f.ny / 2];
  assert.ok(!f.visible(f.path[0]));
  for (const [shortPortrait, size] of [
    [true, [720, 646]],
    [false, [1280, 732]],
  ]) {
    f.shortPortrait = shortPortrait;
    f.compact = true;
    const l = f.layout(...size);
    assert.equal(l.mobile, shortPortrait);
    assert.equal(l.nx, shortPortrait ? 16 : 28);
    if (shortPortrait) assert.ok(l.ny >= 10 && l.ny < 18);
    else assert.equal(l.ny, 12);
    near(f.pageX + l.nx / 2, center[0]);
    near(f.pageY + l.ny / 2, center[1]);
    assert.deepEqual(f.path, [f.solution[0]]);
    assert.ok(drawText(f, size, 700).includes(f.filename));
  }
});

test('Screen and desk keys pan continuously, stay bounded, and leave lens and picks untouched', () => {
  for (const reduced of [true, false]) {
    const f = session({ reduced });
    f.layout(...mobile);
    f.setHints(false);
    f.centerOn(f.solution[0]);
    f.pick(f.solution[0]);
    f.moveLens(1.5, -2);
    const lens = [f.lens.x, f.lens.y],
      x = f.pageX,
      y = f.pageY;
    const motion = new FieldMotion(f, reduced);
    const e = {
      pointerId: 13,
      button: 0,
      currentTarget: { setPointerCapture: (id) => assert.equal(id, 13) },
    };
    assert.ok(motion.press(e, 1, 0));
    const until = motion.hold.next;
    motion.tick(until - 38);
    motion.tick(until - 2);
    near(f.pageX, x + 1);
    assert.equal(motion.release({ pointerId: 78 }), false);
    for (let now = until; now < until + 420; now += 35) motion.tick(now);
    assert.ok(motion.release(e));
    motion.tick(until + 700);
    motion.tick(until + 760);
    assert.ok(f.pageX > x + 5);
    near(f.pageY, y);
    const released = f.pageX;
    motion.tick(until + 1000);
    near(f.pageX, released);
    motion.nudge(-200, 200, until + 1200);
    motion.tick(until + 1800);
    motion.tick(until + 1840);
    near(f.pageX, 0);
    near(f.pageY, f.rows - f.ny);
    assert.deepEqual([f.lens.x, f.lens.y], lens);
    assert.deepEqual(f.path, [f.solution[0]]);
  }
});

test('Small desk prizes persist across files, replays and recovery of a missing display', () => {
  const store = memory();
  const f = session({ archive: new Archive(store) });
  const load = () => new Archive(store);
  assert.equal(f.archive.best, 0);
  for (let i = 0; i < 20; i++) {
    solve(f, i * 2000);
    assert.equal(load().best, i + 1);
  }
  f.archive.replay();
  f.archive.select(1);
  assert.equal(load().best, 20);
  const book = f.archive.book;
  delete book.display;
  f.archive.save();
  assert.deepEqual(load().display, book.collection[0]);
});

test('Repeated desk interactions settle exactly at the original pose', () => {
  for (const key of ['tray', 'photo', 'pens', 'award', 'eraser', 'trap']) {
    const v = () => ({
      x: 0,
      y: 0,
      z: 0,
      set(x, y, z) {
        Object.assign(this, { x, y, z });
      },
    });
    const mesh = { position: v(), rotation: v(), scale: v(), userData: { homeX: -1.007 } };
    mesh.scale.set(1, 1, 1);
    nudgeObject(key, mesh, 0);
    const original = JSON.stringify(mesh);
    nudgeObject(key, mesh, 0.14);
    assert.notEqual(JSON.stringify(mesh), original, key);
    nudgeObject(key, mesh, 0.3);
    nudgeObject(key, mesh, 1);
    assert.equal(JSON.stringify(mesh), original, key);
  }
});
