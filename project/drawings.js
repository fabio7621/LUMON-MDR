export function surface(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  if (paint) paint(c.getContext('2d'), w, h);
  return c;
}
export function random(seed = 93) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function logo(c, x, y, w, color = '#b1e7ff') {
  c.save();
  c.translate(x, y);
  c.scale(w / 200, w / 200);
  c.lineWidth = 3.3;
  c.fillStyle = c.strokeStyle = color;
  for (const r of [86, 56, 27]) {
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) c.scale(1, -1);
      c.beginPath();
      let a = Math.asin(19 / 52);
      c.ellipse(0, 0, r, 52, 0, a, Math.PI - a);
      c.stroke();
      c.restore();
    }
  }
  for (let i of [-1, 1])
    for (let j of [20, 35]) {
      let u = Math.sqrt(1 - (j / 52) ** 2) * 86;
      c.beginPath();
      c.moveTo(-u, i * j);
      c.lineTo(u, i * j);
      c.stroke();
    }
  c.font = '900 37px Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  [...'LUMON'].forEach((a, i) => {
    c.fillText(a, (i - 2) * 37, 13);
  });
  c.beginPath();
  c.moveTo(0, -71);
  c.bezierCurveTo(-3, -64, -12, -57, -12, -51);
  c.arc(0, -51, 12, Math.PI, 0, true);
  c.bezierCurveTo(12, -58, 4, -65, 0, -71);
  c.fill();
  c.restore();
}
export function gradient(c, x0, y0, x1, y1, colors) {
  let g = c.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
  return g;
}
export function noise(c, w, h, scale, seed = 452) {
  const pixels = c.getImageData(0, 0, w, h),
    arr = pixels.data,
    rng = random(seed);
  for (let i = 0; i < arr.length; i += 4) {
    let light = (rng() + rng() - 1) * scale;
    arr[i] += light;
    arr[i + 1] += light;
    arr[i + 2] += light;
  }
  c.putImageData(pixels, 0, 0);
}
export function landscape(c, w, h) {
  const rng = random();
  c.fillStyle = gradient(c, 0, 0, 0, h * 0.65, ['#6491a2', '#b2ccc9', '#feecd0']);
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#fffae5';
  c.beginPath();
  c.arc(705, 161, 47, 0, Math.PI * 2);
  c.fill();
  for (let j = 0; j < 6; j++) {
    const y0 = 200 + j * 54,
      xphase = j * 4.1;
    c.fillStyle = ['#9ab1b6', '#809ea5', '#5c858f', '#446e7f', '#2c5362', '#193a45'][j];
    c.beginPath();
    c.moveTo(0, h);
    let b = 0;
    for (let i = 0; i <= w; i += 2) {
      b = b * 0.92 + (rng() - 0.5) * 10;
      let y =
        y0 +
        Math.sin(i * 0.008 + xphase) * 55 +
        Math.sin(i * 0.021 + xphase * 0.9) * 14 +
        b -
        (i / w - 0.5) ** 2 * 390;
      c.lineTo(i, y);
      if (j > 2 && rng() > 0.45) {
        c.lineTo(i + 1, y - rng() * j * 2.5);
        c.lineTo(i + 3, y);
      }
    }
    c.lineTo(w, h);
    c.fill();
  }
  c.fillStyle = gradient(c, 0, 411, 0, h, ['#ccdbce', '#779daa', '#416378']);
  c.fillRect(0, 411, w, h - 411);
  for (let i = 0; i < 2100; i++) {
    let x = rng() * w,
      y = 411 + rng() * (h - 411);
    c.fillStyle =
      Math.abs(x - 703) < 25 + rng() * 112 ? '#fbead961' : rng() > 0.5 ? '#25445939' : '#d4e7de49';
    c.fillRect(x, y, 1 + rng() * 70, rng() * 2);
  }
  for (let j = 0; j < 2; j++) {
    c.fillStyle = j ? '#0c2331' : '#234658';
    for (let i = 0; i < 450; i++) {
      let x = rng() * w,
        y = 690 - (j ? 720 : 1170) * (x / w - 0.56) ** 2 - 60 * (1 - j) + Math.sin(i) * 5;
      let d = 15 + rng() * Math.abs(0.53 - x / w) * 260;
      c.fillRect(x, y, 5, 300);
      c.fillRect(x, y - d, 1.6, d);
      for (let a = 0; a < 14; a++) {
        c.beginPath();
        c.moveTo(x, y - d + (a * d) / 14);
        c.lineTo(x - a * d * 0.008, y - 0.9 * d + (a * d) / 14 + rng() * 6);
        c.lineTo(x + a * d * 0.008, y - 0.9 * d + (a * d) / 14);
        c.fill();
      }
    }
  }
  noise(c, w, h, 23);
}
