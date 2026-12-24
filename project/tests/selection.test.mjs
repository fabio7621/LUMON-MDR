import test from 'node:test';
import assert from 'node:assert/strict';
import { FileSession } from '../src/refinement/refinement.js';

// Capture glyphs and any solid rectangles drawn in the two numeric areas.
function frame(session, layout, time) {
  const cells = new Map(),
    targets = [],
    boxes = [];
  const gradient = () => ({ addColorStop() {} });
  const recordBox = (x, y, w, h) => {
    if (y > layout.h * 0.1 && y < layout.bottom && h > 2) boxes.push([x, y, w, h]);
  };
  const noop = () => {};
  const context = new Proxy(
    {
      createRadialGradient: gradient,
      createLinearGradient: gradient,
      fillRect(...args) {
        if (typeof this.fillStyle === 'string') recordBox(...args);
      },
      strokeRect: recordBox,
      fillText(value, x, y) {
        if (!/^\d$/.test(value)) return;
        const size = parseFloat(this.font.match(/[\d.]+px/)[0]);
        const glyph = { x, y, size, glow: this.shadowBlur, color: this.fillStyle };
        if (y < layout.h * 0.17) targets.push(glyph);
        else cells.set(session.tileAt(x, y, layout), glyph);
      },
    },
    { get: (obj, key) => obj[key] ?? noop },
  );
  session.draw(context, layout.w, layout.h, time);
  return { cells, targets, boxes };
}

test('selected digits stay enlarged and lit without backgrounds, even after scrolling away and back', () => {
  for (const [w, h, compact] of [
    [1280, 880, false],
    [720, 1140, false],
    [1280, 690, true],
    [720, 646, true],
  ]) {
    const f = new FileSession();
    f.compact = compact;
    f.shortPortrait = w === 720 && h < w;
    f.setHints(false);
    const l = f.layout(w, h);
    const n = 21 * f.cols + 36;
    f.centerOn(n);
    const path = [n, n + 1, n + 1 + f.cols];
    path.forEach((p) => f.pick(p));
    f.cursor = n;
    const first = frame(f, l, 0);
    f.reduced = true;
    f.moveLens(0, -1);
    const near = frame(f, l, 50).cells;
    const above = near.get(n - f.cols);
    assert.ok(above.size > 1.6 * l.font);
    assert.ok(near.get(n).y - above.y > 0.4 * (near.get(n).size + above.size));
    f.reduced = false;
    f.moveLens(-6, -4);
    f.pan(-f.cols, -f.rows);
    assert.ok(!f.visible(n));
    frame(f, l, 100);
    f.centerOn(n);
    const { cells, targets, boxes } = frame(f, l, 2000);
    assert.deepEqual(boxes, []);
    assert.equal(targets.length, path.length);
    assert.ok(targets.every((glyph) => glyph.glow > 0));
    for (const p of path) {
      const glyph = cells.get(p);
      assert.ok(glyph.size >= 1.6 * l.font && glyph.glow > 0);
      assert.equal(glyph.color, '#f0fdff');
      assert.equal(glyph.size, first.cells.get(p).size);
      assert.notEqual(glyph.x, first.cells.get(p).x);
      assert.equal(f.tileAt(glyph.x, glyph.y, l), p);
    }
    // Leave clearance between adjacent bold glyphs (0.62 em across, 0.80 em tall).
    assert.ok(cells.get(n + 1).x - cells.get(n).x > 0.62 * cells.get(n).size);
    assert.ok(cells.get(path[2]).y - cells.get(n + 1).y > 0.8 * cells.get(n + 1).size);
    f.tap(cells.get(n).x, cells.get(n).y, l, 2100);
    assert.deepEqual(f.path, []);
    const released = frame(f, l, 2200).cells.get(n);
    assert.equal(released.size, l.font);
    assert.equal(released.glow, 0);
  }
});

test('incorrect picks keep the glow and only the target text changes color with hints', () => {
  const f = new FileSession({ reduced: true });
  const l = f.layout(720, 1140);
  const n = f.digits.findIndex((digit, i) => f.visible(i, 2) && digit !== f.goal[0]);
  f.pick(n);
  const shown = frame(f, l, 0);
  assert.deepEqual(shown.boxes, []);
  assert.equal(shown.targets[0].color, '#ffbd80');
  f.setHints(false);
  const hidden = frame(f, l, 100);
  assert.equal(hidden.targets[0].color, hidden.cells.get(n).color);
  assert.equal(shown.cells.get(n).color, hidden.cells.get(n).color);
});
