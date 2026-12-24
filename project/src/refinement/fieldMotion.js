import { getLanguage, t } from '../shared/i18n.js';

// Keep wheel, direct manipulation and key motion on the same bounded field.
export const arrows = {
  ArrowLeft: [-1, 0],
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowDown: [0, 1],
};

export class FieldMotion {
  constructor(session, reduced) {
    this.session = session;
    this.reduced = reduced;
    this.stop();
  }
  stop() {
    this.target = null;
    this.hold = null;
    this.endRoll();
  }
  endRoll() {
    this.edge = null;
  }
  // While the ball is held, spend movement on the lens first. Keep a little
  // space around its centre for reading incoming digits at the viewport edge.
  roll(dx, dy, time) {
    const s = this.session;
    if (s.ready || s.busy || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    this.target = this.hold = null;
    const split = (delta, lens, size, page, limit, held) => {
      if (!delta) return [0, 0, held];
      const sign = Math.sign(delta);
      const distance = (delta > 0 ? 1 - lens : lens) * size;
      const excess = Math.max(0, Math.abs(delta) - Math.max(0, distance - 1.15));
      const available = delta > 0 ? limit - page : page;
      const pan = sign * Math.min(available, excess);
      return [delta - pan, pan, excess > 0 && available > excess ? sign : 0];
    };
    const [lx, px, ex] = split(dx, s.lens.x, s.nx, s.pageX, s.cols - s.nx, this.edge?.x || 0);
    const [ly, py, ey] = split(dy, s.lens.y, s.ny, s.pageY, s.rows - s.ny, this.edge?.y || 0);
    s.moveLens(lx, ly);
    if (px || py) s.pan(px, py);
    if (!ex && !ey) this.endRoll();
    else if (this.edge?.x !== ex || this.edge?.y !== ey) this.edge = { x: ex, y: ey, last: time + 115 };
  }
  wheel(e, time) {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const s = this.session;
    if (s.ready || s.busy || this.hold || this.edge) return;
    // DOM deltaMode 0 is pixels, 1 lines and 2 pages.
    const scale = (size) => (e.deltaMode === 2 ? size * 0.8 : e.deltaMode === 1 ? 1 : 1 / 36);
    const horizontal = e.shiftKey && !e.deltaX;
    const x = (horizontal ? e.deltaY : e.deltaX) * scale(s.nx);
    const y = horizontal ? 0 : e.deltaY * scale(s.ny);
    if ((x || y) && Number.isFinite(x) && Number.isFinite(y)) this.nudge(x, y, time);
  }
  nudge(dx, dy, time) {
    const s = this.session;
    if (s.ready || s.busy) return;
    this.endRoll();
    if (this.reduced) return s.shift(dx, dy);
    if (!this.target) {
      this.target = { x: s.pageX, y: s.pageY };
      this.time = time;
    }
    this.target.x = Math.max(0, Math.min(s.cols - s.nx, this.target.x + dx));
    this.target.y = Math.max(0, Math.min(s.rows - s.ny, this.target.y + dy));
  }
  press(e, dx, dy) {
    if (e.button !== 0 || this.session.busy || this.hold) return false;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = performance.now();
    this.hold = { dx, dy, next: now + 270, id: e.pointerId };
    this.nudge(dx, dy, now);
    return true;
  }
  release(e) {
    if (this.hold?.id !== e.pointerId) return false;
    this.hold = null;
    return true;
  }
  tick(now) {
    const s = this.session;
    if (s.busy || s.ready) return this.stop();
    if (this.edge && now > this.edge.last) {
      const { x, y, last } = this.edge;
      const distance = (Math.min(65, now - last) * 0.009) / Math.hypot(x, y);
      this.edge.last = now;
      if (!s.pan(x * distance, y * distance)) this.endRoll();
    }
    if (this.hold && now >= this.hold.next) {
      const h = this.hold;
      const steps = Math.min(4, 1 + Math.floor((now - h.next) / 72));
      this.nudge(h.dx * steps, h.dy * steps, h.next);
      h.next = Math.max(now + 1, h.next + steps * 72);
    }
    if (!this.target) return;
    const amount = 1 - Math.exp(-Math.max(0, now - this.time) / 44);
    this.time = now;
    const dx = this.target.x - s.pageX,
      dy = this.target.y - s.pageY;
    if (Math.hypot(dx, dy) < 0.035) {
      s.shift(dx, dy);
      this.target = null;
    } else {
      s.shift(dx * amount, dy * amount);
    }
  }
}

export function positionMonitor(session, map, win, button) {
  let page = '',
    lens = '';
  return () => {
    const { pageX: x, pageY: y, cols, rows, nx, ny } = session;
    const language = getLanguage();
    const key = [x, y, nx, ny, language].join(',');
    if (key !== page) {
      page = key;
      Object.assign(win.style, {
        width: (100 * nx) / cols + '%',
        height: (100 * ny) / rows + '%',
        left: (100 * x) / cols + '%',
        top: (100 * y) / rows + '%',
      });
      const col = Math.floor(x) + 1,
        row = Math.floor(y) + 1;
      map.setAttribute(
        'aria-label',
        t(
          `目前視野 X ${col} / ${cols}，Y ${row} / ${rows}`,
          `View starts at column ${col} of ${cols}, row ${row} of ${rows}`,
        ),
      );
    }
    const horizontal = Math.round(session.lens.x * 100),
      vertical = Math.round(session.lens.y * 100);
    const point = `${horizontal},${vertical},${language}`;
    if (point !== lens) {
      lens = point;
      button.setAttribute(
        'aria-description',
        t(
          `放大鏡水平 ${horizontal}%，垂直 ${vertical}%，按 Enter 置中`,
          `Lens at ${horizontal}% across, ${vertical}% down. Press Enter to center.`,
        ),
      );
    }
  };
}
