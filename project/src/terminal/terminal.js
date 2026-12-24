import { logo, random, gradient } from '../shared/drawings.js';
import { t } from '../shared/i18n.js';

// Original six-colour pixel landscapes, drawn at the resolution of the file thumbnails.
export function landscapeCard(c, index, kind) {
  const w = 240,
    h = 150,
    rand = random((index + 7) * 54321);
  const palette = ['#051c34', '#0c3353', '#1d5177', '#377ba2', '#70b3d4', '#b3e3f8', '#dbfaff'];
  const rect = (x, y, w, h, i) => {
    c.fillStyle = palette[i];
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const path = (x, y, X, Y, i, s = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))));
    for (let j = 0; j <= n; j++) rect(x + ((X - x) * j) / n, y + ((Y - y) * j) / n, s, s, i);
  };
  const disk = (x, y, r, i) => {
    for (let v = -r; v <= r; v++) {
      let a = Math.round(Math.sqrt(r * r - v * v));
      rect(x - a, y + v, 2 * a + 1, 1, i);
    }
  };
  const peak = (x, y, width, dy, i) => {
    for (let k = 0; k <= dy; k++) rect(x - (width * k) / dy, y + k, ((width * k) / dy) * 2 + 1, 1, i);
  };
  const pine = (x, y, d, i) => {
    rect(x - 1, y - d, 2, d, i);
    for (let j = 0; j < 4; j++) peak(x, y - d + j * d * 0.16, d * (0.09 + 0.019 * j), d * 0.36, i);
  };
  const treeLine = (x0, x1, y, d, i) => {
    for (let x = x0; x < x1; x += 3) pine(x, y + Math.floor(rand() * 7), d * (0.3 + rand() * 0.72), i);
  };
  for (let y = 0; y < h; y++) {
    const base = 1 + y / 26;
    for (let x = 0; x < w; x++)
      rect(x, y, 1, 1, Math.min(5, Math.floor(base + (((x + y) % 2) * 0.35 + rand() * 0.67))));
  }
  const moon = index % 2 ? 58 : 170;
  disk(moon, 38, 18, 5);
  disk(moon, 38, 16, 6);
  for (let j = 0; j < 86; j++) {
    let x = rand() * w,
      y = rand() * 58;
    if (Math.hypot(x - moon, y - 38) > 21) rect(x, y, 1, 1, rand() > 0.82 ? 6 : 4);
  }
  for (let j = 0; j < 9; j++) {
    const x = rand() * w,
      y = 20 + rand() * 42;
    for (let i = 0; i < 9; i++) rect(x + rand() * 25, y - rand() * 3, 5 + rand() * 30, 1, 4);
  }
  for (let j = 0; j < 3; j++) {
    let offset = 0;
    for (let x = 0; x < w; x++) {
      offset = offset * 0.935 + (rand() - 0.5) * 2;
      const y =
        73 + j * 11 + Math.cos(x * 0.035 + j + index) * 11 + Math.cos(x * 0.082 + index + j * 3) * 5 + offset;
      rect(x, y, 1, h - y, 3 - j);
    }
  }
  if (kind === 'peak') {
    for (let i = -80; i < 80; i++) {
      let low = Math.abs(i) * 0.89 + rand() * 4;
      rect(120 + i, 14 + low, 1, 109 - low, i < 0 ? 3 : 1);
      if (low < 39) rect(120 + i, 14 + low, 1, (39 - low) * (0.16 + rand() * 0.53), i < 0 ? 6 : 4);
    }
  }
  if (kind === 'forest') {
    treeLine(0, 240, 106, 71, 1);
    treeLine(0, 100, 107, 44, 0);
    treeLine(165, 240, 112, 58, 0);
  }
  if (['towers', 'city', 'factory'].includes(kind)) {
    for (let j = 0; j < 32; j++) {
      let x = rand() * 236,
        wide = 9 + rand() * 12,
        y = kind === 'city' ? 43 + rand() * 44 : 69 + rand() * 19;
      if (kind === 'towers' && j % 8 === 0) y = 22 + j;
      if (kind === 'factory' && j % 6 === 0) {
        y = 24 + rand() * 12;
        wide = 6;
      }
      rect(x, y, wide, 106 - y, 1);
      rect(x + wide * 0.78, y, wide * 0.25, 107 - y, 0);
      if (kind === 'towers') {
        peak(x + wide / 2, y - 9, wide * 0.65, 9, 1);
        rect(x - 1, y, wide + 2, 2, 0);
      }
      for (let i = y + 4; i < 95; i += 6)
        for (let u = 3; u < wide * 0.76; u += 5) if (rand() > 0.36) rect(x + u, i, 2, 3, 4);
    }
  }
  rect(0, 103, w, 47, 2);
  for (let j = 0; j < 460; j++) {
    const x = rand() * w,
      y = 103 + rand() * 47;
    rect(x, y, 2 + rand() * 14, 1, Math.abs(x - moon) < rand() * 32 ? 5 : rand() > 0.5 ? 3 : 1);
  }
  if (kind === 'bridge') {
    for (let x = 0; x < w; x++) path(x, 95, x, 95, 0, 4);
    for (let p of [58, 182]) {
      rect(p - 5, 42, 10, 69, 1);
      rect(p - 5, 42, 3, 69, 0);
      rect(p - 6, 41, 12, 3, 4);
      rect(p - 9, 106, 18, 6, 0);
    }
    for (let x = 0; x < w; x++) {
      const y =
        x < 58
          ? 74 - x * 0.53
          : x > 182
            ? 44 + (x - 182) * 0.53
            : 44 + 36 * Math.sin(((x - 58) / 124) * Math.PI);
      rect(x, y, 1, 2, 0);
      if (x % 6 === 0) rect(x, y, 1, 95 - y, 1);
    }
  }
  if (kind === 'light' || kind === 'harbor') {
    for (let x = 0; x < 115; x++) rect(x, 96 + x * 0.19 + rand() * 6, 1, 16, 0);
    const a = 62;
    for (let j = 0; j < 48; j++) {
      let wid = 6 + j * 0.09;
      rect(a - wid, 48 + j, wid * 2, 1, 5);
      rect(a - wid, 48 + j, wid * 0.63, 1, 2);
    }
    rect(a - 11, 47, 22, 3, 0);
    rect(a - 7, 36, 14, 11, 0);
    rect(a - 4, 38, 8, 7, 6);
    peak(a, 28, 10, 8, 0);
    rect(a, 24, 1, 6, 0);
    rect(a - 2, 82, 4, 14, 0);
    rect(26, 83, 27, 12, 2);
    peak(39, 74, 17, 9, 0);
    rect(32, 86, 5, 4, 5);
    for (let i = 0; i < 7; i++) path(70, 41, 121, 36 + i * 2, 5);
    if (kind === 'harbor') {
      path(129, 108, 172, 108, 0, 4);
      rect(134, 111, 34, 3, 0);
      path(151, 74, 151, 109, 0);
      for (let y = 0; y < 28; y++) rect(149 - y * 0.62, 77 + y, y * 0.62, 1, 5);
      for (let y = 0; y < 19; y++) rect(153, 86 + y, y * 0.7, 1, 4);
    }
  }
  for (let x = 0; x < w; x++) {
    let y = 146 + Math.sin(x * 0.042 + index) * 6 + rand() * 3;
    rect(x, y, 1, 22, 0);
  }
  for (let i of [0, w - 1]) {
    for (let j = 0; j < 44; j++) {
      const a = Math.abs(i - j),
        y = 111 + Math.sqrt(j) * 5;
      rect(a, y, 1, 150 - y, 0);
    }
    if (index !== 2 || i > 0)
      for (let j = 0; j < 10; j++)
        pine(Math.abs(i - (j * 4 + 1)), 131 + j * 0.8, Math.max(11, 76 - j * 8 + rand() * 14), 0);
  }
  for (let j = 0; j < 4; j++) {
    const x = (moon > 120 ? 98 : 132) + rand() * 35,
      y = 20 + rand() * 24;
    path(x - 4, y, x, y + 2, 1);
    path(x, y + 2, x + 3, y - 1, 1);
  }
}
const bootZh = [
  'LUMON / 系統  4.01',
  '檢查記憶體 ............................ 正常',
  '初始化螢幕 ............................ 正常',
  '連接軌跡球 ............................ 正常',
  '掛載檔案庫  /MDR',
  '載入精算程式',
  '驗證情緒索引  WO FC DR MA',
  '檢查分類箱  01 02 03 04 05',
  '驗證身分  /分離樓層',
  '連線成功',
  '就緒_',
];
const bootEn = [
  'LUMON / SYSTEM  4.01',
  'MEMORY CHECK .......................... OK',
  'INITIALIZE DISPLAY .................... OK',
  'CONNECT ROLLERBALL .................... OK',
  'MOUNT ARCHIVE  /MDR',
  'LOAD REFINEMENT PROGRAM',
  'VERIFY TEMPER INDEX  WO FC DR MA',
  'CHECK BINS  01 02 03 04 05',
  'AUTHENTICATE  /SEVERED FLOOR',
  'SESSION ESTABLISHED',
  'READY_',
];
export function bootFrame(c, w, h, elapsed, reduce = false) {
  const seconds = elapsed / 1000,
    unit = Math.min(w / 1100, h / 680);
  c.save();
  c.fillStyle = gradient(c, 0, 0, 0, h, ['#03162e', '#062744', '#02162b']);
  c.fillRect(0, 0, w, h);
  const commands = t(bootZh, bootEn);
  const v = reduce ? 1 : Math.min(1, Math.max(0, (seconds - 0.68) / 0.85));
  c.fillStyle = '#aadfff';
  c.font = '500 ' + unit * 27 + 'px monospace';
  if (!reduce && seconds < 0.88) {
    c.globalAlpha = Math.min(1, (0.88 - seconds) * 5);
    commands
      .slice(0, 1 + Math.floor(seconds * 16))
      .forEach((s, i) => c.fillText(s, w * 0.072, h * 0.108 + i * unit * 37));
    c.globalAlpha = 1;
  }
  if (v > 0) {
    c.save();
    c.translate(w * 0.5, h * 0.475);
    const turn = 1 - (1 - v) ** 3;
    const rot = (1 - turn) * Math.PI * 2;
    c.scale((0.25 + turn * 0.75) * Math.cos(rot), 0.4 + 0.6 * turn);
    c.globalAlpha = v < 0.4 ? v * 2.5 : 1;
    c.shadowColor = '#7cceff';
    c.shadowBlur = 10 * unit;
    logo(c, 0, 0, Math.min(w * 0.62, h * 0.73), '#c2ecff');
    c.restore();
  }
  if (v > 0.66) {
    c.textAlign = 'center';
    c.font = '600 ' + unit * 23 + 'px monospace';
    c.fillText(t('巨 量 資 料 精 算 部', 'M A C R O D A T A   R E F I N E M E N T'), w / 2, h * 0.767);
    const total = 26,
      n = reduce ? total : Math.floor(Math.min(1, Math.max(0, (seconds - 1.18) / 1.05)) * total);
    for (let i = 0; i < total; i++) {
      c.fillStyle = i < n ? '#afe5ff' : '#245376';
      c.fillRect(w / 2 + (i - 13) * unit * 14, h * 0.825, unit * 11, unit * 6);
    }
  }
  c.restore();
}
