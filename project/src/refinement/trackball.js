// The enlarged keyboard and the physical roller share the same control surface.
// Rotation uses actual 3D points, with a fixed light reflected in polished resin.
import { Vector3, Quaternion } from 'three';

function ballRenderer(canvas) {
  const c = canvas.getContext('2d'),
    r = canvas.width / 2;
  const points = Array.from({ length: 232 }, (_, i) => {
    const a = i * 2.399963,
      y = i / 116 - 1,
      s = Math.sqrt(1 - y * y);
    return new Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
  });
  const q = new Quaternion(),
    rot = new Quaternion(),
    axis = new Vector3(),
    p = new Vector3();
  function shade(x, y, radius, stops) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    stops.forEach(([n, col]) => g.addColorStop(n, col));
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
  }
  return (x, y) => {
    if (x || y) {
      axis.set(y, x, 0).normalize();
      q.premultiply(rot.setFromAxisAngle(axis, Math.hypot(x, y) * 0.23)).normalize();
    }
    c.clearRect(0, 0, r * 2, r * 2);
    c.save();
    c.translate(r, r);
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.clip();
    shade(-r * 0.22, -r * 0.42, 1.47 * r, [
      [0, '#3b5166'],
      [0.3, '#162839'],
      [0.68, '#050b14'],
      [0.91, '#102438'],
      [1, '#4c7992'],
    ]);
    for (let i = 0; i < points.length; i++) {
      p.copy(points[i]).applyQuaternion(q);
      if (p.z <= 0) continue;
      c.globalAlpha = (i % 13 ? 0.21 : 0.52) * p.z;
      c.fillStyle = '#a6c9dc';
      c.beginPath();
      c.arc(p.x * r, -p.y * r, i % 13 ? 0.95 : 1.9, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    shade(-r * 0.31, -r * 0.42, r * 0.35, [
      [0, '#ffffffed'],
      [0.29, '#fbffff99'],
      [0.67, '#bbecff20'],
      [1, '#92deff00'],
    ]);
    shade(r * 0.61, -r * 0.25, r * 0.23, [
      [0, '#e4f8ff60'],
      [0.48, '#97c9ec1e'],
      [1, '#79d2fe00'],
    ]);
    c.rotate(0.37);
    c.fillStyle = '#b2daee4f';
    c.fillRect(-r * 0.09, -r * 0.79, r * 0.28, r * 0.044);
    c.restore();
    return q;
  };
}
// Starting near a phone's bottom or right edge leaves less travel.
// Adjust the gain only on the constrained axes, keeping it equal on reversal.
export function ballRate(touch, start, extent, cells) {
  const room = Math.max(26, Math.min(start, extent - start) - 12);
  return Math.min(0.56, Math.max(touch ? 0.095 : 0.065, (cells * 0.52) / room));
}
export function trackball(session, motion, onRotate) {
  const button = document.getElementById('roller');
  const draw = ballRenderer(document.getElementById('orb'));
  let active = null;
  function stop() {
    motion.endRoll();
    active = null;
    button.classList.remove('rolling');
  }
  function down(e) {
    if (e.button !== 0 || active || session.busy || session.ready) return;
    motion.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    button.classList.add('rolling');
    const touch = e.pointerType === 'touch';
    active = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      rx: ballRate(touch, e.clientX, innerWidth, session.nx),
      ry: ballRate(touch, e.clientY, innerHeight, session.ny),
    };
    session.pointer = null;
  }
  function move(e) {
    if (!active || e.pointerId !== active.id) return;
    const dx = (e.clientX - active.x) * active.rx,
      dy = (e.clientY - active.y) * active.ry;
    active.x = e.clientX;
    active.y = e.clientY;
    if (!dx && !dy) return;
    motion.roll(dx, dy, performance.now());
    onRotate(draw(dx, dy));
  }
  function up(e) {
    if (active?.id !== e.pointerId) return;
    // Some touch devices deliver the last part of a drag with pointerup.
    move(e);
    stop();
    document.getElementById('grid').focus({ preventScroll: true });
  }
  draw(0, 0);
  Object.assign(button, {
    onpointerdown: down,
    onpointermove: move,
    onpointerup: up,
    onpointercancel: stop,
    onlostpointercapture: (e) => {
      if (active?.id === e.pointerId) stop();
    },
    onkeydown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat)
          session.moveLens((0.5 - session.lens.x) * session.nx, (0.5 - session.lens.y) * session.ny);
      }
    },
  });
  return {
    stop,
    down,
    move,
    up,
    get held() {
      return !!active;
    },
  };
}
