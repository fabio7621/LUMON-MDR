// Award cabinet illustrations. Draw in a 600 × 500 design space at the caller's scale.
import { logo } from '../shared/drawings.js';
import { t } from '../shared/i18n.js';

export const awardTitle = () => t('最 佳 員 工', 'TOP EMPLOYEE');

const gold = [
  '#674116',
  '#c09144',
  '#f9eac0',
  '#fffae0',
  '#c99441',
  '#966227',
  '#dfbb70',
  '#fff1bd',
  '#91632f',
];
const steel = ['#23343e', '#b8c2c1', '#f7faf4', '#a1b2ba', '#657782', '#d7dcd4', '#3c4440'];
const lacquer = ['#071525', '#1e4055', '#42738c', '#133247', '#091b2f', '#040d1c', '#1c3949', '#08131f'];
const navy = '#122e46';
const cream = '#faf3ce';
const cjk = '"PingFang TC","Microsoft JhengHei","Noto Sans CJK TC",sans-serif';
function grad(c, x, y, X, Y, colors) {
  const g = c.createLinearGradient(x, y, X, Y);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}
const metal = (c, x, w, palette = gold) => grad(c, x, 0, x + w, 0, palette);
const down = (c, y, h, palette) => grad(c, 0, y, 0, y + h, palette);
function draw(c, p, fill, stroke, width = 1) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
  return p;
}
function path(c, d, ...style) {
  return draw(c, new Path2D(d), ...style);
}
function rect(c, x, y, w, h, r, ...style) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return draw(c, p, ...style);
}
function oval(c, x, y, w, h, ...style) {
  const p = new Path2D();
  p.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  return draw(c, p, ...style);
}
function caption(c, s, x, y, size, color, max, sizeGroup = 'sans-serif', weight = 600) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = weight + ' ' + size + 'px ' + sizeGroup;
  c.fillStyle = color;
  c.fillText(s, x, y, max);
}
function shadow(c, x, y, w, h, a) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const p = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  p.addColorStop(0, 'rgba(3,16,21,' + a + ')');
  p.addColorStop(0.58, 'rgba(3,16,21,' + a * 0.52 + ')');
  p.addColorStop(1, 'rgba(3,16,21,0)');
  c.fillStyle = p;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function number(edition) {
  return 'M D R   ·   N° ' + String(edition).padStart(4, '0');
}
function star(c, x, y, r, color) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) {
    const a = (i / 5 - 0.5) * Math.PI,
      l = i % 2 ? r * 0.44 : r;
    p.lineTo(x + l * Math.cos(a), y + l * Math.sin(a));
  }
  p.closePath();
  draw(c, p, color);
}

// A single two-ink employee portrait shared by the glazed mug and presentation print.
function portrait(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  const dark = '#0e2940',
    blue = '#355f77',
    mid = '#89acb2',
    pale = '#dde6d7',
    paper = '#f6f2de';
  path(c, 'M-137 136 L-129 109 Q-123 92 -87 82 L-41 68 L29 63 L92 79 Q118 84 126 106 L140 136Z', blue);
  path(c, 'M-137 136 L-129 109 Q-123 92 -87 82 L-41 68 L-24 75 L8 136Z', dark);
  path(c, 'M-51 71 L-35 36 L20 34 L24 62 L10 91 L-30 93Z', mid);
  path(c, 'M-40 44 L23 41 L22 63 L5 78 L-24 68Z', blue);
  path(c, 'M-35 57 L1 78 L26 56 L46 69 L13 136 L-19 136 L-54 78Z', paper);
  path(c, 'M-6 83 L1 79 L12 83 L6 93 L23 136 H-14 L-1 93Z', dark);
  path(c, 'M-1 94 L-9 135 H-2 L4 94Z', blue);
  path(c, 'M-40 58 L1 79 L-14 94 L-43 71Z M27 57 L2 79 L20 92 L38 67Z', pale);
  path(c, 'M-17 136 L-73 92 L-59 83 L-83 80 L-42 61 L-4 136Z', blue);
  path(c, 'M12 136 L33 60 L74 75 L51 81 L70 88 L25 136Z', dark);
  path(c, 'M-3 134 L-41 62 M-118 135 L-111 110 M71 134 L66 120 M118 130 L112 103', null, mid, 1.4);
  path(c, 'M72 105 L101 100 L102 108 L72 111Z', pale);
  oval(c, -63, 101, 4.6, 4.6, '#e6cb7c', '#917640', 1);
  path(c, 'M-48 -49 L-28 -77 L22 -73 L46 -52 L43 -20 L40 18 L30 44 L13 58 L-4 58 L-34 41 L-48 10Z', pale);
  path(
    c,
    'M-44 -43 L-7 -62 L-19 -32 L-21 -6 L-14 23 L6 50 L25 48 L13 58 L-4 58 L-34 41 L-48 10 L-53 -23Z',
    mid,
  );
  path(c, 'M-46 -36 L-21 -52 Q21 -52 35 -64 L44 -49 L44 -38 L37 -38 L30 -57 L-24 -43 L-38 -22Z', blue);
  path(c, 'M-47 -4 Q-56 -18 -60 -4 Q-57 14 -44 16 L-41 10Z', mid);
  path(c, 'M-56 -2 Q-52 -7 -48 5 L-52 3', null, blue, 2.2);
  path(
    c,
    'M-46 -4 Q-52 -12 -55 -10 L-60 -42 Q-68 -72 -43 -76 Q-24 -104 15 -91 Q51 -92 57 -68 L52 -54 L44 -34 L36 -61 Q7 -48 -31 -54 L-39 -32 L-40 -4Z',
    dark,
  );
  path(
    c,
    'M-36 -67 Q-16 -90 31 -81 Q15 -81 7 -75 Q-6 -69 -36 -67Z M-53 -23 Q-62 -56 -45 -64 L-39 -62 Q-53 -54 -53 -23Z',
    blue,
  );
  path(c, 'M-34 -60 Q15 -62 36 -74 M-42 -76 L-32 -53', null, blue, 1.7);
  path(
    c,
    'M-42 -22 L-48 -9 L-42 5 L-39 -18Z M-31 -25 L-15 -29 L-3 -25 L-4 -22 L-17 -24 L-30 -21Z M18 -26 L32 -30 L40 -27 L38 -24 L30 -25 L18 -22Z',
    dark,
  );
  path(c, 'M9 -16 L23 13 L11 16 L6 11Z M24 7 L40 1 L34 15Z', mid);
  path(c, 'M17 -13 L24 12 L12 16 L6 13', null, blue, 1.8);
  path(c, 'M-29 -10 Q-19 -17 -7 -11 Q-17 -4 -29 -10Z M21 -11 Q32 -18 39 -12 Q31 -6 21 -11Z', paper);
  oval(c, -15, -11, 3.4, 3.6, dark);
  oval(c, 32, -12, 3.3, 3.5, dark);
  path(c, 'M-27 -11 Q-15 -16 -7 -11 M22 -12 Q34 -17 39 -12', null, dark, 1.9);
  // Acetate browline spectacles, in two pieces, with a steel bridge.
  path(
    c,
    'M-37 -17 Q-16 -22 1 -18 L-1 -1 Q-3 5 -17 5 Q-32 5 -34 -2Z M15 -18 Q31 -24 46 -20 L44 -6 Q43 2 30 3 Q18 4 17 -5Z',
    null,
    dark,
    2.7,
  );
  path(c, 'M-47 -14 L-37 -16 Q-17 -21 1 -18 M2 -15 Q8 -18 15 -16 L16 -18 Q31 -23 46 -20', null, dark, 3.4);
  path(c, 'M-33 -11 L-28 -16 M-32 -6 L-22 -16 M20 -11 L25 -17', null, '#f3fffca6', 1.7);
  path(c, 'M-8 28 L8 25 L14 26 L25 23 L15 30 L0 31Z', blue);
  path(c, 'M-8 28 Q7 30 25 23', null, dark, 1.6);
  path(c, 'M4 36 L15 35 L10 38Z', mid);
  c.restore();
}

function plaque(c, x, y, w, h, id) {
  c.save();
  c.translate(x, y);
  rect(c, -w / 2 - 2, -2, w + 4, h + 4, 4, '#091625', '#ffffff50', 1);
  rect(c, -w / 2, 0, w, h, 2, metal(c, -w / 2, w), '#5b3f1e');
  rect(c, -w / 2 + 3, 3, w - 6, h - 6, 1, null, '#68421f', 0.9);
  const screw = metal(c, -w / 2, w, steel);
  for (const side of [-1, 1]) {
    const s = side * (w / 2 - 13);
    oval(c, s, h / 2, 3.2, 3.2, screw, '#625742');
    path(c, 'M' + (s - 2) + ' ' + (h / 2 + 1.4) + 'l4 -2.8', null, '#202e36', 1);
  }
  caption(c, awardTitle(), 0, h * 0.362, h * 0.46, '#1c2833', w - 42, cjk, 800);
  caption(c, number(id), 0, h * 0.755, h * 0.21, '#202b34', w - 40, 'monospace', 700);
  c.restore();
}
function fountainPen(c, id) {
  shadow(c, 306, 453, 283, 42, 0.37);
  shadow(c, 300, 458, 248, 17, 0.61);
  // Layered blue lacquer and burnished brass writing stand.
  rect(
    c,
    77,
    410,
    446,
    55,
    13,
    down(c, 412, 51, ['#2b4659', '#142637', '#0a1722', '#223b4b', '#06121c']),
    '#112632',
    1.5,
  );
  rect(c, 78, 443, 444, 6, 2, metal(c, 75, 450));
  path(
    c,
    'M79 397 L119 340 Q123 335 134 335 H466 Q477 335 481 340 L521 397Z',
    grad(c, 100, 364, 470, 405, ['#152634', '#32556c', '#547184', '#354d60', '#1b3146']),
    '#0f2031',
    2,
  );
  path(c, 'M91 395 L126 342 H474 L509 395Z', null, metal(c, 90, 420), 2);
  rect(
    c,
    77,
    396,
    446,
    51,
    6,
    metal(c, 77, 446, ['#233b4c', '#0e2333', '#102635', '#162e40', '#0d1e2d', '#264357']),
    '#081622',
    2,
  );
  rect(c, 78, 395, 444, 5, 2, metal(c, 78, 444));
  plaque(c, 300, 401, 233, 55, id);
  logo(c, 134, 426, 62, '#b7c7c5');
  for (const dx of [-20, 0, 20]) star(c, 465 + dx, 426, dx ? 6 : 8, '#e1c17d');

  // Matching removable cap rests against the pen socket.
  shadow(c, 375, 368, 123, 26, 0.48);
  c.save();
  c.translate(371, 366);
  c.rotate(-0.04);
  rect(c, -78, -26, 172, 37, 16, down(c, -26, 37, lacquer), '#06192b');
  rect(c, -88, -27, 161, 38, 5, down(c, -27, 38, lacquer));
  for (const [x, w] of [
    [-86, 4],
    [-79, 9],
    [-66, 2],
    [64, 4],
  ])
    rect(c, x, -27, w, 38, 1, down(c, -27, 38, gold));
  oval(c, -88, -8, 6, 19, metal(c, -94, 13), '#62491f');
  oval(c, -89, -8, 3.7, 15, '#131e23');
  path(
    c,
    'M62 -23 L63 -18 Q-12 -18 -33 -14 Q-42 -8 -45 -16 Q-45 -21 -35 -20 L59 -25Z',
    down(c, -25, 13, gold),
    '#705a36',
    0.7,
  );
  c.restore();

  shadow(c, 226, 362, 83, 27, 0.44);
  oval(c, 216, 362, 61, 16, '#121e26');
  oval(c, 216, 358, 61, 16, metal(c, 155, 122), '#694224');
  oval(c, 216, 355, 57, 14, metal(c, 150, 116, steel));
  path(
    c,
    'M165 356 Q177 351 185 331 Q208 318 239 326 Q245 352 268 356 Q215 375 165 356Z',
    metal(c, 166, 102, lacquer),
  );
  c.save();
  c.translate(211, 341);
  c.rotate(0.449);
  const band = (y, h, w = 42, colors = gold) =>
    rect(c, -w / 2, y, w, h, Math.min(2, h / 2), metal(c, -w / 2, w, colors));
  // Barrel, stepped grip and engraved split nib.
  path(c, 'M-15 -41 L-20 -204 Q0 -209 20 -204 L15 -41Z', metal(c, -20, 40, lacquer), '#12232f', 1);
  path(c, 'M-14 -194 L-11 -60 M-11 -194 L-9 -60', null, '#a0c3ca5e', 1);
  band(-207, 7, 41);
  band(-197, 2, 40);
  band(-191, 1.2, 39);
  c.save();
  c.translate(1, -143);
  c.rotate(-Math.PI / 2);
  caption(c, 'L U M O N', 0, 0, 11, '#ffe6a4', 77, 'sans-serif', 700);
  c.restore();
  path(c, 'M-19 -206 Q-12 -230 -18 -255 H18 Q12 -230 19 -206Z', metal(c, -18, 36, lacquer), '#173246');
  band(-258, 5, 37);
  band(-249, 1.7, 34);
  band(-243, 1, 33);
  const nib =
    'M-14 -257 Q-13 -280 -20 -296 Q-9 -307 -2 -339 Q0 -346 2 -339 Q9 -307 20 -296 Q13 -282 14 -257Z';
  path(c, nib, metal(c, -20, 40), '#76542a', 1.1);
  path(
    c,
    'M-10 -259 Q-9 -284 -15 -295 L0 -329 L15 -295 Q9 -284 10 -259 L0 -265Z',
    metal(c, -17, 34, steel),
    '#80652c',
    1,
  );
  path(c, 'M0 -341 L0 -299', null, '#1c2932', 1.5);
  oval(c, 0, -298, 2.8, 2.8, '#1b2632');
  star(c, 0, -284, 6, '#8e6822');
  caption(c, '14K', 0, -272, 6.5, '#55412e', 14, 'serif');
  path(
    c,
    'M-41 3 Q-31 -26 -27 -93 Q0 -100 27 -93 Q29 -25 41 3 Q0 20 -41 3Z',
    metal(c, -39, 78, lacquer),
    '#0c2334',
  );
  band(-95, 8, 55);
  band(-85, 2, 54);
  band(-31, 4, 65);
  path(c, 'M-33 -20 Q0 -12 33 -20 L35 -12 Q0 -3 -35 -12Z', metal(c, -33, 66));
  c.restore();
  oval(c, 210, 339, 38, 22, metal(c, 172, 76, lacquer), '#182737', 1);
  path(c, 'M172 339 Q175 311 233 320 Q186 318 172 339Z', '#eee1c587');
}

function frame(c, id) {
  shadow(c, 300, 452, 250, 44, 0.34);
  shadow(c, 303, 461, 211, 16, 0.53);
  c.save();
  c.translate(300, 250);
  // The front lip sits a little closer than the top rail.
  path(
    c,
    'M-165 -190 L-145 -216 Q-143 -219 -140 -219 L174 -218 Q179 -218 181 -213 L195 195 Q195 201 191 203 L179 211 L147 -185Z',
    metal(c, 157, 39, lacquer),
    '#102435',
    1.5,
  );
  path(c, 'M-179 209 L181 209 L172 217 H-173Z', '#081522');
  rect(
    c,
    -179,
    -214,
    358,
    426,
    6,
    grad(c, -121, -214, 153, 213, ['#6a8188', '#1a3446', '#132636', '#072031', '#07121f', '#364654']),
    '#13263a',
    2,
  );
  path(c, 'M-173 207 V-208 H173 L162 -197 H-163 V197Z', '#b9d9e82a');
  rect(c, -174, -209, 348, 416, 4, null, metal(c, -174, 348), 2);
  rect(c, -166, -201, 332, 400, 3, null, '#081521', 3);
  rect(c, -162, -198, 324, 393, 2, null, metal(c, -164, 328, steel), 1);
  rect(
    c,
    -152,
    -188,
    304,
    318,
    1,
    grad(c, -120, -145, 112, 140, ['#865d2c', '#faf2c9', '#b28b48', '#fbebad', '#775633']),
    '#070f17',
    2,
  );
  rect(c, -145, -181, 290, 304, 1, down(c, -180, 300, ['#887f68', '#e2d9bd', '#f3eede', '#fff6df']));
  rect(c, -140, -176, 280, 294, 0, grad(c, -135, -151, 125, 109, ['#f8f0d7', '#efe7ce', '#d2c5a6']));
  rect(c, -126, -162, 252, 264, 0, null, '#957c4f', 1.6);
  c.save();
  c.translate(0, -30);
  const clip = rect(
    c,
    -121,
    -127,
    242,
    254,
    0,
    grad(c, -110, -127, 116, 127, ['#39819a', '#9bc5c4', '#20486a']),
  );
  c.clip(clip);
  oval(c, 0, -9, 94, 94, '#dfebe448', '#fff0bc88', 1);
  for (let y = 40; y <= 129; y += 6) {
    path(c, 'M-122 ' + y + ' Q-60 ' + (y + 16) + ' 12 ' + (y - 3) + ' T130 ' + (y - 7), null, '#123d5940');
  }
  portrait(c, 0, -2, 1.13);
  // A quiet diagonal reflection across the glass.
  path(c, 'M-122 -127 H70 L-122 101Z M95 -127 H119 L-122 139 V118Z', '#f6fcff17');
  rect(c, -121, -127, 242, 254, 0, null, down(c, -127, 254, ['#12293c66', '#12293c00']), 6);
  c.restore();
  plaque(c, 0, 136, 188, 55, id);
  for (const s of [-1, 1]) {
    star(c, s * 125, 163, 10, '#d4af68');
    for (let i = 0; i < 2; i++) {
      const x = s * 159,
        y = i ? 192 : -193;
      oval(c, x, y, 2.7, 2.7, metal(c, x - 3, 6), '#332213');
      path(c, 'M' + (x - 1.5) + ' ' + (y + 1.2) + 'l3 -2.4', null, '#543f22', 0.8);
    }
  }
  c.restore();
}

function mug(c, id) {
  shadow(c, 302, 442, 269, 58, 0.37);
  shadow(c, 257, 449, 186, 36, 0.55);
  // Handle, with a gold trace following its outer edge.
  const handle =
    'M392 144 C515 74 560 150 534 248 Q508 346 375 367 L376 312 Q469 302 487 231 C500 176 473 152 401 199Z';
  path(
    c,
    handle,
    grad(c, 415, 122, 494, 345, ['#839195', '#fffef6', '#e4e5d9', '#b0b6af', '#829095']),
    '#657477',
    1.3,
  );
  path(c, 'M399 155 C508 95 547 150 525 242 Q499 338 384 355', null, down(c, 125, 231, gold), 5);
  path(
    c,
    'M403 180 C499 122 526 180 501 245 Q475 316 386 326 L377 312 Q469 302 487 231 C500 176 473 152 401 199Z',
    down(c, 152, 174, ['#7f8d90', '#adb5b6', '#dae0da', '#fbf8ee', '#c8c8bd']),
  );
  shadow(c, 414, 181, 40, 55, 0.26);
  shadow(c, 401, 324, 36, 47, 0.24);
  // Foot and vitreous glaze.
  oval(c, 256, 423, 144, 42, metal(c, 113, 287, ['#5f6564', '#bfc5bd', '#e4e2d3', '#999d97', '#5b6261']));
  const cup =
    'M72 88 Q70 70 256 64 Q441 70 440 88 L413 404 Q411 438 357 447 Q257 466 156 447 Q102 438 99 404Z';
  path(
    c,
    cup,
    metal(c, 72, 368, [
      '#748888',
      '#b7c4bc',
      '#f2f1e7',
      '#fffdf1',
      '#f2eee1',
      '#e1e3d9',
      '#c4cdc9',
      '#9eadaf',
      '#687b7e',
    ]),
    '#7b8987',
    1,
  );
  c.save();
  c.clip(new Path2D(cup));
  path(
    c,
    'M93 376 C145 440 365 441 422 376 L418 394 C372 457 138 452 97 394Z',
    metal(c, 87, 332),
    '#84612f',
    0.6,
  );
  path(c, 'M93 369 C149 431 370 432 419 369', null, metal(c, 90, 331), 2);
  path(
    c,
    'M67 96 C101 163 402 163 445 96 L444 108 C399 175 104 175 68 108Z',
    metal(c, 70, 367),
    '#895f36',
    0.7,
  );
  path(c, 'M71 116 C118 178 397 179 440 116', null, metal(c, 73, 365), 2);
  // A fired-on cameo and laurel wreath.
  c.save();
  c.translate(256, 254);
  c.scale(0.93, 0.93);
  c.translate(-256, -251);
  oval(c, 256, 251, 92, 94, metal(c, 164, 184));
  oval(c, 256, 251, 89, 91, navy);
  const clip = oval(
    c,
    256,
    251,
    84,
    86,
    grad(c, 179, 168, 327, 343, ['#50849b', '#c5dbd4', '#4c7c90']),
    '#f7efd3',
    2,
  );
  c.save();
  c.clip(clip);
  portrait(c, 256, 238, 0.73);
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.translate(256, 251);
    c.scale(side, 1);
    path(c, 'M56 93 Q143 60 113 -38', null, '#9f7531', 2.4);
    for (let i = 0; i < 9; i++) {
      const s = i / 9,
        t = 1 - s;
      c.save();
      c.translate(t * t * 56 + 2 * t * s * 143 + s * s * 113, t * t * 93 + 2 * t * s * 60 - s * s * 38);
      c.rotate(Math.atan2(t * 87 - s * 30, t * 33 + s * 98));
      path(
        c,
        'M0 0 Q-13 -7 -8 -20 Q0 -11 0 0 M0 -4 Q15 -6 17 -19 Q3 -18 0 -4',
        i % 2 ? '#b58d46' : '#a47c34',
      );
      c.restore();
    }
    c.restore();
  }
  star(c, 124, 187, 7, '#ba904a');
  star(c, 388, 187, 7, '#ba904a');
  c.restore();
  caption(c, awardTitle(), 256, 371, 32, navy, 201, cjk, 800);
  caption(c, number(id), 256, 400, 14, navy, 175, 'monospace', 700);
  path(c, 'M105 90 Q108 325 141 426 Q135 274 133 90Z', '#ffffff20');
  path(c, 'M137 90 Q140 301 147 335 L145 90Z', '#ffffff42');
  path(c, 'M404 89 L382 416 L407 363 L427 90Z', '#fbffff1f');
  path(c, cup, down(c, 384, 76, ['#1c293400', '#172d4055']));
  c.restore();
  // Wide elliptical lip, dark at the back and brightest on the near rim.
  oval(c, 256, 87, 184, 53, metal(c, 72, 368), '#846d3e', 1);
  oval(c, 256, 85, 180, 49, down(c, 36, 98, ['#fffdf0', '#efeee4', '#faf7e9', '#fefaea']));
  oval(
    c,
    256,
    85,
    169,
    42,
    grad(c, 223, 43, 238, 127, ['#7e898a', '#aab2ae', '#e1e5db', '#f6f6ea']),
    '#97a19c',
    1,
  );
  path(c, 'M111 105 Q157 127 256 127 Q350 127 391 110', null, '#fffdeacd', 2);
  path(c, 'M101 66 C150 28 348 32 409 65', null, '#fffefa', 3);
}

export function drawAward(ctx, type, edition = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const render = [fountainPen, frame, mug][type] || fountainPen;
  render(ctx, edition);
  ctx.restore();
}
