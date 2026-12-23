// The optics live in display coordinates. The data behind them can scroll independently.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export class Magnifier {
  constructor(size) {
    this.gain = new Float32Array(size);
    this.seen = new Uint32Array(size);
    this.reset();
  }

  reset() {
    this.x = this.y = this.drawX = this.drawY = 0.5;
    this.lastTime = null;
    this.frame = 0;
    this.gain.fill(0);
    this.seen.fill(0);
  }

  move(dx, dy, nx, ny) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    const x = clamp(this.x + dx / nx, 0.36 / nx, 1 - 0.36 / nx);
    const y = clamp(this.y + dy / ny, 0.36 / ny, 1 - 0.36 / ny);
    if (x === this.x && y === this.y) return false;
    this.x = x;
    this.y = y;
    return true;
  }

  begin(time, layout, reduced) {
    const dt = this.lastTime === null ? 16 : clamp(time - this.lastTime, 0, 160);
    this.lastTime = time;
    this.frame++;
    const follow = reduced ? 1 : 1 - Math.exp(-dt / 48);
    this.drawX += (this.x - this.drawX) * follow;
    this.drawY += (this.y - this.drawY) * follow;
    this.rise = reduced ? 1 : 1 - Math.exp(-dt / 108);
    this.fall = reduced ? 1 : 1 - Math.exp(-dt / 146);
    this.cx = layout.side + this.drawX * (layout.w - 2 * layout.side);
    this.cy = layout.top + this.drawY * (layout.bottom - layout.top);
    this.radius = layout.mobile ? 2.34 : 2.68;
  }

  // A digit remembers its own enlargement for a short time as the lens passes it.
  strength(n, x, y, cw, ch) {
    const dx = (x - this.cx) / cw,
      dy = (y - this.cy) / ch;
    const t = Math.max(0, 1 - (dx * dx + dy * dy) / (this.radius * this.radius));
    const target = t * t;
    const previous = this.seen[n] === this.frame - 1 ? this.gain[n] : 0;
    const strength = previous + (target - previous) * (target > previous ? this.rise : this.fall);
    this.seen[n] = this.frame;
    this.gain[n] = strength < 0.0005 ? 0 : strength;
    return this.gain[n];
  }

  light(c, cellSize) {
    const r = cellSize * this.radius * 1.17;
    const tint = c.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, r);
    tint.addColorStop(0, 'rgba(82,185,243,.185)');
    tint.addColorStop(0.55, 'rgba(63,156,232,.078)');
    tint.addColorStop(1, 'rgba(38,134,210,0)');
    c.fillStyle = tint;
    c.fillRect(this.cx - r, this.cy - r, 2 * r, 2 * r);
  }
}
