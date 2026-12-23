// All three sets of arrow keys feed the same bounded field animation.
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
  }
  nudge(dx, dy, time) {
    const s = this.session;
    if (s.ready || s.busy) return;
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
    const key = [x, y, nx, ny].join(',');
    if (key !== page) {
      page = key;
      Object.assign(win.style, {
        width: (100 * nx) / cols + '%',
        height: (100 * ny) / rows + '%',
        left: (100 * x) / cols + '%',
        top: (100 * y) / rows + '%',
      });
      map.setAttribute(
        'aria-label',
        '目前視野 X ' + (Math.floor(x) + 1) + ' / ' + cols + '，Y ' + (Math.floor(y) + 1) + ' / ' + rows,
      );
    }
    const point = Math.round(session.lens.x * 100) + '%，垂直 ' + Math.round(session.lens.y * 100) + '%';
    if (point !== lens) {
      lens = point;
      button.setAttribute('aria-description', '放大鏡水平 ' + point + '，按 Enter 置中');
    }
  };
}
