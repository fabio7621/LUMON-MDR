import { Magnifier } from './magnifier.js';
import { logo, random, gradient } from '../shared/drawings.js';
import { t } from '../shared/i18n.js';
import { Archive, files, milestones } from './archive.js';
export const tempers = ['WO', 'FC', 'DR', 'MA'];
export const emotions = ['悲傷', '歡愉', '恐懼', '惡意'];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const binName = (i) => '0' + (i + 1);
// Type size is independent of how many cells fit in the viewing window.
const desktopGrid = { nx: 36, ny: 16, typeColumns: 28.6, typeRows: 11.7 };
const landscapeGrid = { nx: 28, ny: 12, typeColumns: 21.6, typeRows: 8.7 };
function portraitGrid(aspect) {
  return {
    nx: 16,
    ny: 2 * Math.round(clamp(6.2 * aspect, 5, 9)),
    typeColumns: 12.4,
    typeRows: clamp(10 * aspect, 8.5, 14.6),
  };
}
const patterns = [
  '48261',
  '73529',
  '19638',
  '85370',
  '26384',
  '94715',
  '30286',
  '68194',
  '51602',
  '87913',
  '45308',
  '69027',
  '82165',
  '37814',
  '90472',
  '16503',
  '72049',
  '23867',
  '51480',
  '06297',
];
// Four independent passes through the five bins, one of each temper per bin.
const codes = [2, 5, 12, 19, 8, 15, 0, 9, 6, 18, 7, 10, 16, 1, 14, 17, 4, 3, 11, 13];
function neighbors(i, w, h) {
  const x = i % w,
    y = Math.floor(i / w),
    out = [];
  if (x) out.push(i - 1);
  if (x < w - 1) out.push(i + 1);
  if (y) out.push(i - w);
  if (y < h - 1) out.push(i + w);
  return out;
}
export function adjacent(a, b, cols) {
  return Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) === 1;
}
// The same file and round always have the same target values, even across orientations.
function sequence(index, round, step) {
  let len = Math.min(5, 3 + (index % 3) + Math.floor(step / 8));
  const raw = patterns[(step + index * 3 + round * 7) % 20].slice(0, len);
  return [...raw].map((n) => (Number(n) + index * 3 + round * 7) % 10);
}
export class FileSession {
  constructor({
    archive = new Archive(),
    sound = () => {},
    notify = () => {},
    finish = () => {},
    update = () => {},
    milestone = () => {},
    reduced = false,
  } = {}) {
    Object.assign(this, { archive, sound, notify, finish, update, milestone, reduced });
    this.cols = 72;
    this.rows = 42;
    this.lens = new Magnifier(this.cols * this.rows);
    this.hints = true;
    this.nx = desktopGrid.nx;
    this.ny = desktopGrid.ny;
    this.open(archive.index, false);
  }
  get data() {
    return this.archive.record();
  }
  get percent() {
    return this.data.refined.length * 5;
  }
  get filename() {
    return files[this.archive.index][0];
  }
  get ready() {
    return this.percent === 100;
  }
  get busy() {
    return !!this.flight;
  }
  get selected() {
    return this.path.length > 0;
  }
  get target() {
    return this.ready ? null : Math.floor(this.code / 4);
  }
  get scores() {
    return Array.from(
      { length: 5 },
      (_, b) => this.data.refined.filter((n) => Math.floor(n / 4) === b).length * 25,
    );
  }
  get completePath() {
    return this.selected && this.path.length === this.goal.length;
  }
  get matches() {
    return this.completePath && this.path.every((p, i) => this.digits[p] === this.goal[i]);
  }
  open(index, persist = true) {
    if (persist) this.archive.select(index);
    this.lens.reset();
    this.pageX = (this.cols - this.nx) / 2;
    this.pageY = (this.rows - this.ny) / 2;
    this.refocus();
    this.arrange();
  }
  refocus() {
    this.path = [];
    this.flight = null;
    this.report = null;
    this.pointer = null;
    this.cursor = null;
    this.tipUntil = 0;
    this.hintTile = -1;
    this.denied = null;
  }

  // One field per file. A viewport is just a pair of continuous offsets into it.
  arrange(keep = false) {
    const step = this.data.refined.length;
    const seed = (81043 + this.archive.index * 62171 + this.data.round * 171979) >>> 0;
    const field = random(seed);
    const w = this.cols,
      h = this.rows;
    if (!keep || !this.base) {
      this.base = Array.from({ length: w * h }, () => Math.floor(field() * 10));
      this.angles = this.base.map(() => field() * Math.PI * 2);
      this.speeds = this.base.map(() => 0.53 + field() * 0.39);
    }
    this.digits = this.base.slice();
    this.code = codes.find((n) => !this.data.refined.includes(n));
    this.goal = this.ready ? [] : sequence(this.archive.index, this.data.round, step);
    this.solution = [];
    this.members = new Set();
    if (this.ready) return;
    // Visit the four quadrants in a deterministic order. Each path is reachable
    // on both a portrait screen and a short landscape screen.
    const rng = random((Math.imul(seed ^ (step + 7), 2654435761) + step * 94541) >>> 0);
    const stations = [13, 3, 1, 11, 10, 0, 5, 15, 17, 7, 9, 19, 18, 8, 6, 16, 12, 2, 4, 14];
    const station = stations[(step + this.archive.index * 7 + this.data.round * 3) % 20];
    let col = 7 + 14 * (station % 5) + Math.floor(rng() * 5) - 2;
    let row = 5 + 10 * Math.floor(station / 5) + Math.floor(rng() * 5) - 2;
    if (step === 0 && this.archive.index === 0 && !this.data.round) {
      col = 55;
      row = 20;
    }
    const trail = [row * w + col],
      dest = this.goal.length;
    const extend = () => {
      if (trail.length === dest) return true;
      const next = neighbors(trail.at(-1), w, h).filter(
        (n) => !trail.includes(n) && n % w >= 2 && n % w < w - 2 && n >= 2 * w && n < w * (h - 2),
      );
      while (next.length) {
        trail.push(next.splice(Math.floor(rng() * next.length), 1)[0]);
        if (extend()) return true;
        trail.pop();
      }
      return false;
    };
    if (!extend()) throw Error('Unreachable sequence');
    this.solution = trail;
    this.members = new Set(trail);
    trail.forEach((n, i) => (this.digits[n] = this.goal[i]));
    // Remove coincidental copies without disturbing a planted path. Replacement
    // digits outside the target alphabet cannot create another match.
    const fillers = Array.from({ length: 10 }, (_, i) => i).filter((i) => !this.goal.includes(i));
    const walk = (p) => {
      if (p.length === dest) {
        const remove = p.find((n) => !this.members.has(n));
        if (remove !== undefined) this.digits[remove] = fillers[Math.floor(rng() * fillers.length)];
        return;
      }
      for (const next of neighbors(p.at(-1), w, h)) {
        if (this.digits[next] === this.goal[p.length] && !p.includes(next)) walk([...p, next]);
      }
    };
    for (let n = 0; n < this.digits.length; n++) if (this.digits[n] === this.goal[0]) walk([n]);
    this.started = performance.now();
  }
  setHints(enabled) {
    this.hints = !!enabled;
    this.tipUntil = 0;
    this.hintTile = -1;
    this.denied = null;
    this.guide();
  }
  moveLens(dx, dy) {
    if (this.busy || this.ready) return false;
    return this.lens.move(dx, dy, this.nx, this.ny);
  }
  shift(dx, dy) {
    return this.pan(dx, dy);
  }
  pan(dx, dy) {
    if (this.busy || this.ready || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    const [x, y] = [this.pageX, this.pageY];
    this.setPosition(x + dx, y + dy);
    if (x === this.pageX && y === this.pageY) return false;
    this.pointer = null;
    this.report = null;
    this.cursor = null;
    this.denied = null;
    return true;
  }
  setPosition(x, y) {
    this.pageX = clamp(x, 0, this.cols - this.nx);
    this.pageY = clamp(y, 0, this.rows - this.ny);
  }
  centerOn(n) {
    if (!Number.isInteger(n) || n < 0 || n >= this.digits.length) return;
    this.setPosition((n % this.cols) + 0.5 - this.nx / 2, Math.floor(n / this.cols) + 0.5 - this.ny / 2);
  }
  visible(n, pad = 0) {
    const x = (n % this.cols) + 0.5 - this.pageX,
      y = Math.floor(n / this.cols) + 0.5 - this.pageY;
    return x >= pad && x <= this.nx - pad && y >= pad && y <= this.ny - pad;
  }
  layout(w, h) {
    const mobile = !!this.shortPortrait || w / h < 1;
    const { nx, ny, typeColumns, typeRows } = mobile
      ? portraitGrid(h / w)
      : this.compact
        ? landscapeGrid
        : desktopGrid;
    if (nx !== this.nx || ny !== this.ny) {
      const centerX = this.pageX + this.nx / 2,
        centerY = this.pageY + this.ny / 2;
      const keepSelection = this.selected && this.visible(this.path.at(-1));
      this.nx = nx;
      this.ny = ny;
      this.setPosition(centerX - nx / 2, centerY - ny / 2);
      if (keepSelection && !this.visible(this.path.at(-1), 0.6)) this.centerOn(this.path.at(-1));
      this.pointer = null;
    }
    const side = w * (mobile ? 0.038 : 0.032),
      top = h * (mobile ? 0.191 : 0.195),
      bottom = h * 0.759,
      width = w - side * 2,
      height = bottom - top;
    return {
      w,
      h,
      nx,
      ny,
      side,
      top,
      bottom,
      cw: width / nx,
      ch: height / ny,
      font: Math.min((width / typeColumns) * 0.655, (height / typeRows) * 0.743) * (2 / 3),
      bw: width / 5,
      mobile,
    };
  }

  binAt(x, y, l) {
    if (y < l.h * 0.779 || y > l.h * 0.933 || x < l.side - 3 || x > l.w - l.side + 3) return -1;
    return clamp(Math.floor((x - l.side) / l.bw), 0, 4);
  }
  tileAt(x, y, l) {
    if (x < l.side || x >= l.w - l.side || y < l.top || y >= l.bottom) return -1;
    return (
      Math.floor(this.pageY + (y - l.top) / l.ch) * this.cols + Math.floor(this.pageX + (x - l.side) / l.cw)
    );
  }
  move(x, y, l) {
    this.pointer = { x, y };
    return this.binAt(x, y, l);
  }
  tap(x, y, l, now) {
    if (this.ready || this.busy) return;
    const b = this.binAt(x, y, l);
    if (b >= 0) {
      this.submit(b, now);
      return;
    }
    let n = this.tileAt(x, y, l);
    if (n >= 0) {
      this.cursor = null;
      this.pick(n, now);
    }
  }
  // Keep transient feedback (such as a wrong bin) intact when switching languages.
  message(zh, en) {
    this.lastMessage = [zh, en];
    this.refreshMessage();
  }
  refreshMessage() {
    if (this.lastMessage) this.notify(t(...this.lastMessage));
  }
  guide() {
    if (this.ready || !this.hints) {
      this.message('', '');
      return;
    }
    const n = this.path.length;
    if (this.path.some((p, i) => this.digits[p] !== this.goal[i])) {
      const chosen = this.path.map((i) => this.digits[i]).join(' ');
      this.message(
        `已選 ${chosen}　·　上方橘色數字表示不符，可退回重選`,
        `Selected ${chosen} · Orange marks errors.`,
      );
      return;
    }
    if (this.completePath) {
      const bin = binName(this.target);
      this.message(`點 ${bin} 號箱提交，或點已選數字退回`, `File in Bin ${bin} or tap a digit to undo.`);
      return;
    }
    if (n)
      this.message(
        `下一顆請選相鄰的 ${this.goal[n]}　·　再點一次可退回`,
        `Pick an adjacent ${this.goal[n]}. Tap again to undo.`,
      );
    else this.message('拖黑球到邊緣可平移，也能直接拖曳數字區', 'Drag the grid or roll to the edge to pan.');
  }
  pick(n, now = performance.now()) {
    if (this.ready || this.busy || !Number.isInteger(n) || n < 0 || n >= this.digits.length) return false;
    this.report = null;
    this.tipUntil = 0;
    this.hintTile = -1;
    const j = this.path.indexOf(n);
    if (j >= 0) {
      this.path.splice(j);
      this.sound('key');
      this.guide();
      return true;
    }
    if (this.completePath) {
      this.guide();
      return false;
    }
    if (this.selected && !adjacent(this.path.at(-1), n, this.cols)) {
      this.sound('key');
      this.denied = { n, until: now + 350 };
      this.message('只能接在上一顆的上、下、左、右', 'Move one step up, down, left or right.');
      return false;
    }
    this.path.push(n);
    this.sound('select');
    this.guide();
    return true;
  }
  undo() {
    if (!this.busy) {
      this.path.pop();
      this.tipUntil = 0;
      this.report = null;
      this.guide();
      this.sound('key');
    }
  }
  clear() {
    if (this.busy) return;
    this.path = [];
    this.report = null;
    this.pointer = null;
    this.cursor = null;
    this.tipUntil = 0;
    this.guide();
  }
  hint(now) {
    if (!this.hints || this.busy || this.ready) return;
    if (this.matches) {
      this.guide();
      return;
    }
    const onTrail = this.path.every((n, j) => n === this.solution[j]);
    if (!onTrail) this.clear();
    this.report = null;
    this.hintTile = this.solution[this.path.length];
    if (!this.solution.every((n) => this.visible(n, 0.65))) this.centerOn(this.hintTile);
    this.tipUntil = now + 2600;
    if (onTrail) this.message('找找看閃著底線的數字', 'Look for the flashing underline.');
    else this.message('已清除原本的選取，從閃著底線的數字開始', 'Cleared. Start at the flashing underline.');
    this.sound('key');
  }
  submit(bin, now) {
    if (this.busy || this.ready || !Number.isInteger(bin) || bin < 0 || bin > 4) return;
    if (!this.completePath) {
      if (!this.selected) this.report = { bin, until: now + 1300 };
      const left = this.goal.length - this.path.length;
      this.message(
        `還要選 ${left} 顆，依序連成一組`,
        `Pick ${left} more ${left === 1 ? 'digit' : 'digits'} in order.`,
      );
      return;
    }
    const valid = this.matches;
    this.flight = {
      bin,
      start: now,
      item: { tiles: this.path.slice(), code: this.code },
      correct: this.target === bin && valid,
      valid,
    };
    this.tipUntil = 0;
    this.report = null;
    this.cursor = null;
    this.sound('key');
  }
  incorrect(valid, returned) {
    const bin = binName(this.target);
    if (!valid) this.message('順序不符，請重新選取', 'Wrong order. Try again.');
    else if (returned) this.message(`數字正確，請改投 ${bin} 號箱`, `Correct digits. Use Bin ${bin}.`);
    else this.message(`分類錯誤，請改投 ${bin} 號箱`, `Wrong bin. Use Bin ${bin}.`);
  }
  tick(now) {
    if (this.report && this.report.until < now) this.report = null;
    if (this.denied && this.denied.until < now) this.denied = null;
    if (this.tipUntil && now > this.tipUntil) {
      this.tipUntil = 0;
      this.guide();
    }
    const fly = this.flight;
    if (!fly) return;
    const age = now - fly.start;
    if (age >= 490 && !fly.played) {
      fly.played = true;
      if (!fly.correct) {
        this.sound('error');
        this.incorrect(fly.valid, false);
      }
    }
    if (age < (fly.correct ? 680 : 1220)) return;
    this.flight = null;
    if (!fly.correct) {
      if (!fly.valid) this.path = [];
      this.incorrect(fly.valid, true);
      return;
    }
    this.data.refined.push(fly.item.code);
    fly.item.tiles.forEach((n, i) => (this.base[n] = (this.digits[n] + i + 2) % 10));
    this.refocus();
    this.arrange(true);
    if (this.ready) this.archive.grant();
    else this.archive.save();
    this.update();
    this.report = { bin: fly.bin, until: now + 970 };
    if (this.ready) {
      this.sound('complete');
      this.finish();
      return;
    }
    this.sound('submit');
    const found = milestones[this.data.refined.length];
    if (found) this.milestone(this.data.refined.length, found);
    const bin = binName(fly.bin),
      temper = tempers[fly.item.code % 4],
      next = this.goal.join(' ');
    this.message(`${bin} 號箱已收錄 ${temper}　·　下一組 ${next}`, `${temper} filed in Bin ${bin} · Next ${next}`);
  }
  point(n, l, t) {
    const a = this.angles[n],
      s = this.speeds[n],
      f = this.reduced ? 0.22 : 1;
    const dx = (Math.sin(t * s + a) * 0.087 + Math.cos(t * 1.18 + a * 4) * 0.038) * f;
    const dy = (Math.cos(t * (s + 0.34) + a * 1.81) * 0.105 + Math.sin(t * 0.87 + a * 3) * 0.045) * f;
    return [
      l.side + ((n % this.cols) + 0.5 + dx - this.pageX) * l.cw,
      l.top + (Math.floor(n / this.cols) + 0.5 + dy - this.pageY) * l.ch,
    ];
  }
  draw(c, w, h, time = 0, mini = false) {
    const l = this.layout(w, h);
    const { side, top, bottom, cw, ch, bw, mobile, font } = l;
    const mono = 'ui-monospace, "SFMono-Regular", "Liberation Mono", Consolas, monospace';
    const ink = '#a2dcff',
      strong = '#d7f7ff',
      locked = '#f0fdff',
      dim = '#78aed6',
      back = '#051b34';
    const text = (s, x, y, size, color = ink, align = 'center', weight = '500') => {
      c.fillStyle = color;
      c.font = weight + ' ' + size + 'px ' + mono;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(s, x, y);
    };
    const line = (x, y, x2, y2, color = ink, d = 1.5) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.lineWidth = d;
      c.strokeStyle = color;
      c.stroke();
    };
    const rect = (x, y, a, b, color = ink, d = 2) => {
      c.lineWidth = d;
      c.strokeStyle = color;
      c.strokeRect(x, y, a, b);
    };
    const unit = mobile ? Math.min(w / 690, h / 714) : w / (this.compact ? 1090 : 1280);
    c.save();
    let g = c.createRadialGradient(w * 0.52, h * 0.5, 0, w * 0.48, h * 0.49, Math.max(w, h) * 0.78);
    g.addColorStop(0, '#0b3157');
    g.addColorStop(0.5, '#062544');
    g.addColorStop(1, '#010f22');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    let barX = side,
      barY = h * 0.05,
      barW = w - side * 2 - w * (mobile ? 0.146 : 0.124),
      barH = h * 0.048;
    rect(barX, barY, barW, barH, ink, 2.4 * unit);
    c.fillStyle = '#437d9b';
    c.fillRect(barX + 3 * unit, barY + 3 * unit, ((barW - 6 * unit) * this.percent) / 100, barH - 6 * unit);
    text(
      this.filename,
      barX + 13 * unit,
      barY + barH * 0.545,
      (mobile ? 26 : 30) * unit,
      strong,
      'left',
      '600',
    );
    text(
      t(`完成 ${this.percent}%`, `${this.percent}% Complete`),
      barX + barW - 13 * unit,
      barY + barH * 0.545,
      (mobile ? 21 : 27) * unit,
      strong,
      'right',
    );
    logo(
      c,
      w - side - w * (mobile ? 0.06 : 0.052),
      barY + barH * 0.56,
      w * (mobile ? 0.136 : Math.min(0.108, (h / w) * 0.154)),
      ink,
    );
    for (let y of [top - h * 0.014, bottom + h * 0.014]) {
      line(side * 0.72, y, w - side * 0.72, y, ink, 2.1 * unit);
      line(side * 0.72, y + 5 * unit, w - side * 0.72, y + 5 * unit, dim, 1.3 * unit);
    }
    const seconds = time / 1000,
      fly = this.flight,
      selected = this.selected,
      fg = fly ? Math.max(0, time - fly.start) : 0;
    const pos = (n) => this.point(n, l, seconds);
    if (!this.ready) {
      const mid = h * (mobile ? 0.144 : 0.15),
        left = side + 4 * unit,
        right = w - side - 4 * unit;
      const u = mobile ? Math.min(1, h / w / 1.2) : 1;
      const sz = (mobile ? 25 : 27) * unit * u;
      text(
        tempers[this.code % 4] + '  ' + String(this.data.refined.length + 1).padStart(2, '0') + '/20',
        left,
        mid,
        sz * 0.84,
        dim,
        'left',
      );
      const bin = binName(this.target);
      text(t(`${bin} 號箱`, `BIN ${bin}`), right, mid, sz, ink, 'right', '600');
      const step = (mobile ? 48 : 55) * unit;
      const start = w / 2 - ((this.goal.length - 1) * step) / 2;
      if (!mobile) text(t('目標', 'TARGET'), start - step * 0.88, mid, 21 * unit, ink, 'right');
      for (let j = 0; j < this.goal.length; j++) {
        const x = start + j * step,
          y = mid;
        const entered = j < this.path.length,
          mismatch = entered && this.hints && this.digits[this.path[j]] !== this.goal[j];
        const next = j === this.path.length;
        if (entered) {
          c.shadowBlur = 9 * unit;
          c.shadowColor = mismatch ? '#ff974e' : '#6ed3ff';
        }
        if (next && this.hints) {
          line(x - step * 0.36, y + sz * 0.82, x + step * 0.36, y + sz * 0.82, strong, 3 * unit);
        }
        text(
          this.goal[j],
          x,
          y + 1,
          sz * (entered ? 1.4 : 1.26),
          mismatch ? '#ffbd80' : entered ? locked : next && this.hints ? strong : ink,
          'center',
          '700',
        );
        c.shadowBlur = 0;
      }
    }
    const px = Math.min(cw, ch);
    const pulse = (1 + Math.sin(3.02 * seconds)) * 0.5;
    const elapsed = Math.max(0, time - this.started);
    const clue = this.reduced ? 0.17 : Math.min(0.34, 0.11 + 0.022 * (elapsed / 1000));
    const last = this.path.at(-1);
    c.save();
    c.beginPath();
    c.rect(side, top, w - 2 * side, bottom - top);
    c.clip();
    const optics = !mini && !this.ready;
    if (optics) {
      this.lens.begin(time, l, this.reduced);
      this.lens.light(c, px);
    }
    const hovered = this.pointer && !mini && !fly ? this.tileAt(this.pointer.x, this.pointer.y, l) : -1;
    const x0 = Math.floor(this.pageX),
      y0 = Math.floor(this.pageY);
    const xmax = Math.min(this.cols, Math.ceil(this.pageX + this.nx)),
      ymax = Math.min(this.rows, Math.ceil(this.pageY + this.ny));
    for (let row = y0; row < ymax; row++)
      for (let col = x0; col < xmax; col++) {
        const n = row * this.cols + col;
        const picked = this.path.includes(n);
        if (picked && fly) continue;
        let [x, y] = pos(n);
        // Keep tracking the real lens under a selection so undo immediately restores its current gain.
        const lensFocus = optics ? this.lens.strength(n, x, y, cw, ch) : 0;
        const focus = picked ? 1 : lensFocus;
        // Attenuate the drift under the lens to keep neighboring glyphs in their own hit areas.
        if (focus) {
          x += (side + (col + 0.5 - this.pageX) * cw - x) * focus * 0.68;
          y += (top + (row + 0.5 - this.pageY) * ch - y) * focus * 0.78;
        }
        const edge = Math.min((x - side) / cw, (w - side - x) / cw, (y - top) / ch, (bottom - y) / ch);
        c.globalAlpha = clamp(2.65 * edge, 0, 1);
        const part = this.members.has(n);
        const accent =
          this.hints &&
          !mini &&
          part &&
          ((this.data.refined.length < 2 && this.archive.index === 0) ||
            elapsed > (this.goal.length - 3) * 2100 + 800) &&
          (!selected || this.path.every((d, i) => d === this.solution[i]));
        const lit = this.hints && !mini && this.tipUntil > time && this.hintTile === n;
        const selectedNeighbor = this.hints && selected && !this.completePath && adjacent(last, n, this.cols);
        const emphasis = accent ? clue * (0.22 + 0.78 * pulse) : 0;
        const scale = 1 + Math.min(0.81, 0.78 * focus + emphasis * (1 - focus) + (lit ? 0.24 : 0));
        // Leave room for two adjacent selected rows to drift on short screens.
        const size = picked ? Math.min(font * scale, ch * 1.1) : font * scale;
        const light = !mini && (lit || accent || selectedNeighbor || focus > 0.22 || n === hovered);
        if (!picked && (lit || this.cursor === n || this.denied?.n === n)) {
          if (lit) {
            line(x - 0.35 * px, y + 0.42 * px, x + 0.35 * px, y + 0.42 * px, strong, (4 + 2 * pulse) * unit);
          } else {
            const square = px * (0.835 + 0.12 * focus);
            rect(
              x - square / 2,
              y - square / 2,
              square,
              square,
              this.denied?.n === n ? '#ffc89b' : strong,
              2 * unit,
            );
          }
        }
        if (lit || (accent && pulse > 0.52) || focus > 0.35) {
          c.shadowBlur = (picked ? 12 : lit ? 15 : 6 + focus * 4) * unit;
          c.shadowColor = '#6ed3ff';
        }
        text(
          this.digits[n],
          x,
          y + 1,
          size,
          picked ? locked : light ? strong : selected ? '#7dafd2' : ink,
          'center',
          picked || lit || mini || accent || focus > 0.45 ? '600' : '500',
        );
        c.shadowBlur = 0;
      }
    c.restore();
    const hover = this.pointer ? this.binAt(this.pointer.x, this.pointer.y, l) : -1;
    const score = this.scores,
      boxY = h * 0.807,
      boxH = h * 0.055;
    for (let b = 0; b < 5; b++) {
      let bx = side + bw * b,
        x = bx + bw * 0.08,
        boxW = bw * 0.84,
        cx = bx + bw / 2;
      let active = this.hints && this.completePath && b === this.target,
        over = b === hover,
        open = fly && fly.bin === b;
      let col = active || over ? strong : ink;
      if (active || over) {
        c.fillStyle = active ? 'rgba(171,230,255,' + (0.65 + 0.28 * Math.sin(seconds * 5)) + ')' : '#9adeff2f';
        c.fillRect(x, boxY, boxW, boxH);
      }
      const stroke = active ? 3.2 : 2;
      line(x, boxY, x, boxY + boxH, col, stroke * unit);
      line(x, boxY + boxH, x + boxW, boxY + boxH, col, stroke * unit);
      line(x + boxW, boxY + boxH, x + boxW, boxY, col, stroke * unit);
      if (open) {
        let angle = clamp(fg / 180) * 1.2;
        for (let k of [1, -1])
          line(
            cx - k * boxW * 0.5,
            boxY,
            cx - k * (1 - Math.cos(angle)) * boxW * 0.5,
            boxY - Math.sin(angle) * boxW * 0.28,
            col,
            2.5 * unit,
          );
      } else line(x, boxY, x + boxW, boxY, col, stroke * unit);
      text(
        binName(b),
        cx,
        boxY + boxH * 0.53,
        (mobile ? 30 : 33) * unit,
        active ? back : col,
        'center',
        '600',
      );
      const prY = h * 0.875,
        prH = h * 0.038;
      rect(x, prY, boxW, prH, col, 2 * unit);
      c.fillStyle = '#52889f';
      c.fillRect(x + 2 * unit, prY + 2 * unit, ((boxW - 4 * unit) * score[b]) / 100, prH - 4 * unit);
      text(score[b] + '%', cx, prY + prH * 0.56, 25 * unit, strong);
    }
    if (fly) {
      const x2 = side + (fly.bin + 0.5) * bw;
      fly.item.tiles.forEach((n, i) => {
        const [ox, oy] = pos(n),
          x1 = clamp(ox, side, w - side),
          y1 = clamp(oy, top, bottom);
        let k = clamp((fg - 55 - i * 25) / 425);
        if (!fly.correct && fg > 670) k = 1 - clamp((fg - 670 - i * 22) / 397);
        const x = x1 + (x2 - x1) * k + (i - 2) * cw * Math.sin(k * Math.PI) * 0.38;
        const y = y1 + (boxY - y1) * k - Math.min(h * 0.21, y1 * 0.46) * Math.sin(k * Math.PI);
        if (k < 1) text(this.digits[n], x, y, font * (1.5 - 0.85 * k), strong, 'center', '700');
      });
      if (!fly.correct && fg > 520 && fg < 1120) {
        c.fillStyle = back;
        c.fillRect(w * 0.38, h * 0.395, w * 0.24, h * 0.092);
        rect(w * 0.38, h * 0.395, w * 0.24, h * 0.092, ink, 3 * unit);
        text(t('錯誤', 'Nope.'), w * 0.5, h * 0.445, 40 * unit, strong);
      }
    }
    if (this.report && !fly) {
      const b = this.report.bin,
        rw = bw * 1.38,
        rh = h * 0.216,
        x = clamp(side + (b + 0.5) * bw - rw / 2, side, w - side - rw),
        y = boxY - rh - h * 0.018;
      c.fillStyle = back;
      c.fillRect(x, y, rw, rh);
      rect(x, y, rw, rh, ink, 2 * unit);
      for (let i = 0; i < 4; i++) {
        let yy = y + rh * (0.2 + i * 0.205);
        text(tempers[i], x + rw * 0.18, yy, (mobile ? 21 : 25) * unit, strong);
        const tx = x + rw * 0.32;
        rect(tx, yy - rh * 0.047, rw * 0.56, rh * 0.094, ink, 1.5 * unit);
        if (this.data.refined.includes(b * 4 + i)) {
          c.fillStyle = ink;
          c.fillRect(tx, yy - rh * 0.047, rw * 0.56, rh * 0.094);
        }
      }
    }
    let number = (n) => '0x' + ((n >>> 0) & 0xffffff).toString(16).toUpperCase().padStart(6, '0');

    text(
      number(0x132056 + Math.floor(this.pageX * 16)) + ' : ' + number(0x09832e + Math.floor(this.pageY * 16)),
      w / 2,
      h * 0.955,
      23 * unit,
      dim,
    );
    if (!mini) {
      // Rail ticks show the width and position of the visible slice of the field.
      const x0 = side,
        span = w - 2 * side;
      line(
        x0 + (this.pageX / this.cols) * span,
        bottom + h * 0.019,
        x0 + ((this.pageX + this.nx) / this.cols) * span,
        bottom + h * 0.019,
        strong,
        3 * unit,
      );
      const y = side * 0.67;
      for (const x of [y, w - y]) {
        line(x, top, x, bottom, '#5487aa80', unit);
        line(
          x,
          top + (this.pageY / this.rows) * (bottom - top),
          x,
          top + ((this.pageY + this.ny) / this.rows) * (bottom - top),
          ink,
          2.6 * unit,
        );
      }
      if (this.hints && !this.ready && !fly && !this.completePath) {
        const n = this.solution[this.path.length] ?? this.solution[0];
        const x = (n % this.cols) + 0.5 - this.pageX,
          y = Math.floor(n / this.cols) + 0.5 - this.pageY;
        if (!this.visible(n, 0.35)) {
          const dx = x - this.nx / 2,
            dy = y - this.ny / 2;
          const k = Math.min(this.nx / 2 / Math.abs(dx), this.ny / 2 / Math.abs(dy));
          const fx = clamp(w / 2 + dx * cw * k, side, w - side),
            fy = clamp((top + bottom) / 2 + dy * ch * k, top, bottom);
          c.save();
          c.translate(fx, fy);
          c.rotate(Math.atan2(dy * ch, dx * cw));
          const r = px * 0.37;
          c.globalAlpha = 0.72 + pulse * 0.26;
          c.shadowColor = '#64ceff';
          c.shadowBlur = 7 * unit;
          c.beginPath();
          c.moveTo(r * 0.9, 0);
          c.lineTo(-r * 0.55, -r * 0.72);
          c.lineTo(-r * 0.55, r * 0.72);
          c.fillStyle = strong;
          c.fill();
          c.restore();
        }
      }
    }
    c.fillStyle = 'rgba(0,5,20,.118)';
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.4);
    if (mini) {
      c.save();
      c.fillStyle = gradient(c, 0, 0, w * 0.4, h * 0.23, ['#e1f9ff23', '#e5f7ff08', '#ffffff00']);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w * 0.74, 0);
      c.quadraticCurveTo(w * 0.43, h * 0.11, 0, h * 0.42);
      c.fill();
      c.fillStyle = gradient(c, 0, 0, w * 0.27, h * 0.13, ['#efffff18', '#e8ffff02', '#ffffff00']);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w * 0.57, 0);
      c.quadraticCurveTo(w * 0.28, h * 0.049, 0, h * 0.31);
      c.fill();
      c.restore();
    }
    c.fillStyle = gradient(c, 0, 0, w * 0.6, h, ['#bbe6ff16', '#9fdbff00', '#9fdbff00']);
    c.fillRect(0, 0, w, h);
    c.restore();
  }
}
