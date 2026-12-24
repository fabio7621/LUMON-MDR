import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrows } from '../src/refinement/fieldMotion.js';

test('mobile direction keys • each vector points along its pan direction', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const pad = html.match(/<div id="arrows">([\s\S]*?)<\/div>/)[1];
  const buttons = [...pad.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  const labels = { ArrowUp: '上', ArrowDown: '下', ArrowLeft: '左', ArrowRight: '右' };
  assert.equal(buttons.length, 4);
  for (const [name, [dx, dy]] of Object.entries(arrows)) {
    const [, attrs, icon] = buttons.find(
      ([, a]) => a.includes(`data-dx="${dx}"`) && a.includes(`data-dy="${dy}"`),
    );
    assert.ok(attrs.includes(`aria-label="向${labels[name]}平移數字區"`));
    assert.ok(attrs.includes(`data-en-label="Pan ${name.slice(5).toLowerCase()}"`));
    assert.equal(icon.replace(/<[^>]+>/g, '').trim(), '');
    const [x, y, a, b, c, d] = icon
      .match(/<path d="([^"]+)"/)[1]
      .match(/\d+/g)
      .map(Number);
    assert.deepEqual([x - 8, y - 8], [6 * dx, 6 * dy]);
    assert.deepEqual([(a + c) / 2 - 8, (b + d) / 2 - 8], [-5 * dx || 0, -5 * dy || 0]);
  }
});
