import * as THREE from 'three';
import { pose, applyCamera, room, projectKeyboard, DESK_X, DESK_Z, ROOM_X, ROOM_Z } from './scene/model.js';
import { FileSession } from './refinement/refinement.js';
import { workstation } from './terminal/console.js';
import { makeDisplay, spot } from './desk/deskPrizes.js';
import { deskPlay } from './desk/deskPlay.js';
import { logo } from './shared/drawings.js';
import { setSound, play } from './shared/audio.js';
import { bindPage, getLanguage, setLanguage, t } from './shared/i18n.js';
import { setupProfile } from './shared/profile.js';

const $ = (id) => document.getElementById(id);
const translatePage = bindPage();
translatePage();
setupProfile($('author'), $('github'), $('profile'));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const viewport = $('viewport'),
  world = $('world'),
  still = $('still'),
  feed = $('feed'),
  photo = $('photo');
const terminal = $('terminal'),
  help = $('manual');
let mode = 'desk',
  lamp = true,
  sound = true,
  focusAward = false,
  env,
  gl,
  frame,
  animation;
let zoom = 1,
  yaw = 0,
  pitch = 0,
  drag,
  panning = { x: 0, y: 0 },
  alternate = false,
  booted = false;
let cssWidth = 0,
  cssHeight = 0,
  updateModel,
  showToken = 0;
let timer = 0;
const fcam = new THREE.PerspectiveCamera(42, 1, 0.016, 36);
const desktop = deskPlay(still, reduced, () => {
  if (!animation) animation = requestAnimationFrame(render);
});
for (const id of ['mark', 'company']) {
  const canvas = $(id);
  logo(
    canvas.getContext('2d'),
    canvas.width / 2,
    canvas.height * 0.57,
    canvas.width * 0.98,
    id === 'mark' ? '#f7fff9' : '#163e5b',
  );
}

let physical = false,
  feedRatio = 1;
const screenRay = new THREE.Raycaster();
const keyLight = document.createElement('span');
keyLight.style.cssText =
  'position:absolute;pointer-events:none;opacity:0;border-radius:3px;background:#a9eeff66;box-shadow:inset 0 0 3px #efffff,0 0 8px #9bdfff99';
viewport.append(keyLight);
function keyboardHit(e) {
  const points = projectKeyboard(env ? env.camera : fcam, (env ? world : still).getBoundingClientRect());
  const { ArrowUp: up, ArrowDown: down, ArrowRight: right, ball } = points;
  const w = right.x - down.x,
    h = down.y - up.y;
  if (w <= 0 || h <= 0) return null;
  const x = e.clientX,
    y = e.clientY;
  // Follow the skew of the key rows; keep the gap below the roller distinct on small screens.
  const row = (y - up.y) / h;
  const dx = x - up.x - (down.x - up.x) * clamp(row, 0, 1);
  const pad = Math.max(w * 0.55, 13);
  let key;
  if (row >= -0.6 && row < 0.5 && Math.abs(dx) < pad) key = 'ArrowUp';
  else if (row >= 0.35 && y < down.y + Math.max(0.7 * h, 16) && Math.abs(dx) < w + pad) {
    key = dx < -0.5 * w ? 'ArrowLeft' : dx > 0.5 * w ? 'ArrowRight' : 'ArrowDown';
  }
  if (!key) return Math.hypot(x - ball.x, y - ball.y) < Math.max(24, w * 1.15) ? 'ball' : null;
  if (e.type === 'pointerdown') {
    Object.assign(keyLight.style, {
      left: points[key].x + 'px',
      top: points[key].y + 'px',
      width: w * 0.87 + 'px',
      height: h * 0.84 + 'px',
      transform: 'translate(-50%,-50%) skewX(' + Math.atan2(down.x - up.x, h) + 'rad)',
    });
    if (!reduced) keyLight.animate([{ opacity: 1 }, { opacity: 0 }], 200);
  }
  return key;
}
function mapDesk(e) {
  const key = keyboardHit(e);
  if (key) return key;
  const x = e.clientX,
    y = e.clientY;
  if (env) {
    screenRay.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, env.camera);
    const hits = screenRay.intersectObjects([env.screenMesh, env.ballMesh], false);
    if (!hits.length) return null;
    const hit = hits[0];
    return hit.object === env.ballMesh ? 'ball' : [hit.uv.x * feed.width, (1 - hit.uv.y) * feed.height];
  }
  const a = feed.getBoundingClientRect();
  // Invert the trapezoid used by the projected screen.
  const v = (y - a.top) / a.height,
    u = v / (feedRatio - (feedRatio - 1) * v);
  const sx = 0.5 + (((x - a.left) / a.width - 0.5) * (1 + (feedRatio - 1) * u)) / Math.min(1, feedRatio);
  return sx >= 0 && sx <= 1 && u >= 0 && u <= 1 ? [sx * feed.width, u * feed.height] : null;
}
const terminalApp = workstation({
  mapDesk,
  mirror: (board) => {
    feed.getContext('2d').drawImage(board, 0, 0, feed.width, feed.height);
    if (env) {
      env.display.map.needsUpdate = true;
      if (!animation) dirty();
    }
  },
  setPhysical: (enabled) => {
    physical = enabled;
    deskPress = null;
    viewport.style.cursor = enabled ? 'default' : 'grab';
    if (mode === 'work') transition(reduced ? 0 : 410);
  },
  onRotate: (q) => {
    if (env) env.ballMesh.quaternion.copy(q);
  },
  onExit: (focus = false) => {
    if (mode === 'desk') {
      focusAward = focus;
      zoom = 1;
      pitch = yaw = 0;
      roomControls();
      transition(reduced ? 0 : 540);
    } else go('desk', focus);
  },
  onDisplay: (item, number, best) => {
    desktop.sync(best);
    if (updateModel) updateModel(item, number);
    if (mode === 'desk' || physical) {
      if (env) dirty();
      else stillLayout();
    }
  },
  reduce: reduced,
});

let preview;
function redrawScreen(time = 0) {
  if (!time || !preview) preview = new FileSession({ archive: terminalApp.archive, reduced });
  preview.hints = terminalApp.session.hints;
  preview.draw(feed.getContext('2d'), feed.width, feed.height, time, true);
  if (env) env.display.map.needsUpdate = true;
}
function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = 'assets/' + src;
  });
}
function ratio() {
  return innerWidth / innerHeight;
}
function tall() {
  return ratio() < 0.916 && !focusAward;
}
function project(x, y, z) {
  let q = new THREE.Vector3(x + DESK_X, y, z + DESK_Z).project(fcam);
  return [((q.x + 1) * cssWidth) / 2, ((1 - q.y) * cssHeight) / 2];
}
function stillLayout() {
  if (env) return;
  const portrait = tall(),
    roomView = mode === 'room';
  const ar = portrait ? (roomView ? 5 / 12 : 2 / 3) : 2.2;
  cssHeight = Math.max(innerWidth / (portrait ? 5 / 12 : ar), innerHeight);
  // On wider portrait tablets, keep the front of the desk in the crop.
  if (portrait && !roomView && mode === 'desk')
    cssHeight = Math.max(innerWidth / ar, Math.min(cssHeight, innerHeight * 1.38));
  cssWidth = cssHeight * ar;
  still.style.width = cssWidth + 'px';
  still.style.height = cssHeight + 'px';
  const type = roomView ? (alternate ? 'roomleft' : 'room') : lamp ? 'desk' : 'deskoff';
  const src = 'assets/' + type + (portrait ? '-tall' : '') + '.webp';
  if (photo.getAttribute('src') !== src) photo.src = src;
  applyCamera(
    fcam,
    pose(portrait ? 5 / 12 : ar, roomView ? 'room' : 'desk', alternate ? -1.44 : 0, alternate ? 0.24 : 0),
    ar,
  );

  feed.hidden = roomView;
  desktop.layout(project, roomView);
  const prize = $('deskAward');
  prize.hidden = roomView || !terminalApp.archive.display;
  if (!prize.hidden) {
    const [x, y] = project(spot.x, 0, spot.z);
    let width = project(spot.x + 0.093, 0, spot.z)[0] - project(spot.x - 0.093, 0, spot.z)[0];
    if (terminalApp.archive.display.type === 2) width *= 0.83;
    Object.assign(prize.style, {
      left: x - width / 2 + 'px',
      top: y - (width * 466) / 600 + 'px',
      width: width + 'px',
      height: (width * 500) / 600 + 'px',
    });
    if (focusAward) {
      panning.x = (cssWidth / 2 - x) * 1.58;
      panning.y = (cssHeight / 2 - y + width * 0.32) * 1.58;
    }
  }

  if (!roomView) {
    const [l, t] = project(-0.205, 0.456, -0.029),
      [ll, b] = project(-0.205, 0.151, 0.003);
    let q = (cssWidth - 2 * l) / (cssWidth - 2 * ll),
      h = b - t;
    feedRatio = q;
    Object.assign(feed.style, {
      left: l + 'px',
      top: t + 'px',
      width: cssWidth - 2 * l + 'px',
      height: h + 'px',
      transformOrigin: '50% 0',
      transform: 'matrix3d(1,0,0,0,0,' + q + ',0,' + (q - 1) / h + ',0,0,1,0,0,0,0,1)',
    });
  }
  adjustStill();
}
function adjustStill() {
  const scale = physical
    ? tall()
      ? 1.3
      : 1.04
    : mode === 'work'
      ? tall()
        ? 2.15
        : 2.37
      : focusAward
        ? 1.58
        : 1 / Math.min(zoom, 1);
  let mx = Math.max(0, cssWidth * scale - innerWidth) / 2,
    my = Math.max(0, cssHeight * scale - innerHeight) / 2;
  panning.x = clamp(panning.x, -mx, mx);
  panning.y = clamp(panning.y, -my, my);
  const offset =
    mode === 'desk' && !focusAward && terminalApp.archive.display
      ? tall()
        ? Math.min(innerWidth * 0.14, cssHeight * 0.059)
        : cssHeight * 0.141 * clamp((1.33 - ratio()) / 0.36, 0, 1)
      : 0;
  const x = mode === 'work' ? 0 : clamp(panning.x + offset, -mx, mx),
    y = mode === 'work' && !physical ? cssHeight * 0.124 * scale : panning.y;
  still.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
}
function poseForView() {
  if (physical) return pose(ratio(), 'desk', 0, 0, ratio() < 0.916 ? 0.81 : 0.96);
  if (focusAward && mode === 'desk')
    return {
      pos: new THREE.Vector3(DESK_X + spot.x + 0.115, 0.229, DESK_Z + spot.z + 0.37),
      at: new THREE.Vector3(DESK_X + spot.x, 0.074, DESK_Z + spot.z),
      fov: Math.max(35, (2 * Math.atan(0.338 / ratio()) * 180) / Math.PI),
    };
  const hasPerks = mode === 'desk' && terminalApp.archive.best >= 2;
  const frame = pose(ratio(), mode, yaw, pitch, zoom * (hasPerks ? 1.08 : 1));
  if (mode === 'desk' && terminalApp.archive.display) {
    const offset = 0.112 * clamp((1.33 - ratio()) / 0.36, 0, 1);
    frame.pos.x -= offset;
    frame.at.x -= offset;
  }
  return frame;
}
function paintScene() {
  if (!env) return;
  applyCamera(env.camera, frame, ratio());
  gl.render(env.scene, env.camera);
}
function render(now) {
  animation = 0;
  if (!env) return;
  if (tween) {
    let u = clamp((now - tween.start) / tween.length, 0, 1);
    let k = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    frame = {
      pos: tween.a.pos.clone().lerp(tween.b.pos, k),
      at: tween.a.at.clone().lerp(tween.b.at, k),
      fov: tween.a.fov + (tween.b.fov - tween.a.fov) * k,
    };
    if (tween.rise) frame.pos.y += Math.sin(k * Math.PI) * tween.rise;
    if (u < 1) animation = requestAnimationFrame(render);
    else tween = null;
  } else frame = poseForView();
  if (desktop.tick(now) && !animation) animation = requestAnimationFrame(render);
  paintScene();
}
function dirty() {
  tween = null;
  if (!animation) animation = requestAnimationFrame(render);
}
let tween = null;
function transition(duration) {
  if (!env) {
    still.style.transitionDuration = duration + 'ms';
    stillLayout();
    return;
  }
  env.seat.visible = mode === 'room';
  if (!frame || !duration) {
    dirty();
    return;
  }
  tween = {
    a: frame,
    b: poseForView(),
    start: performance.now(),
    length: duration,
    rise: frame.pos.z < 0.9 && frame.pos.length() > 2 ? Math.min(1.12, Math.max(0, 2.39 - frame.pos.y)) : 0,
  };
  if (!animation) animation = requestAnimationFrame(render);
}
function fallback() {
  env = null;
  updateModel = null;
  desktop.attach(null);
  world.hidden = true;
  still.hidden = false;
  stillLayout();
  roomControls();
}
async function initWorld() {
  let context;
  try {
    context = world.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {}
  if (!context) {
    fallback();
    return;
  }
  try {
    const images = {};
    await Promise.all(
      ['wall', 'floor', 'desk'].map(async (n) => (images[n] = await load('ao-' + n + '.png'))),
    );
    gl = new THREE.WebGLRenderer({ canvas: world, context, antialias: true, alpha: false });
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth > 1750 ? 1.3 : 2));
    gl.setSize(innerWidth, innerHeight, false);
    env = room(gl, feed, images);
    updateModel = makeDisplay(env.scene);
    desktop.attach(env);
    terminalApp.syncDisplay();
    env.setLamp(lamp);
    env.seat.visible = mode === 'room';
    frame = poseForView();
    paintScene();
    world.hidden = false;
    still.hidden = true;
    dirty();
    roomControls();
    world.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      fallback();
    });
    world.addEventListener('webglcontextrestored', () => location.reload());
  } catch (err) {
    console.warn('改用相容檢視', err);
    fallback();
  }
}
function roomControls() {
  $('overhead').hidden = mode !== 'room';
  $('overhead').querySelector('span').textContent = alternate ? t('斜角視野', 'Side view') : t('俯視座位', 'Top view');
  $('view').querySelector('span').textContent = mode === 'room' ? t('回到座位', 'Back to desk') : t('全室視角', 'Room view');
  $('view')
    .querySelector('use')
    .setAttribute('href', mode === 'room' ? '#i-seat' : '#i-room');
  // Leave both earned objects in front of the keyboard clear of the main button.
  const short =
    !focusAward &&
    mode === 'desk' &&
    terminalApp.archive.best >= 2 &&
    (innerHeight < 740 || innerWidth < 980) &&
    ratio() >= 0.81;
  $('start').classList.toggle('short', short);
  $('start').querySelector('span').textContent = focusAward
    ? t('返回座位', 'Back to desk')
    : mode === 'room'
      ? t('回座位工作', 'Back to work')
      : short
        ? t('開機', 'Start')
        : t('點擊電腦開機', 'Power on');
  $('dragLabel').textContent = mode === 'room' && !env
    ? t('左右滑動換視角', 'Swipe to turn')
    : env ? t('拖曳環視', 'Drag to look around') : t('拖曳查看', 'Drag to pan');
}
function go(next, focus = false) {
  if (next === mode) return;
  const last = mode;
  showToken++;
  const token = showToken;
  focusAward = focus;
  points.clear();
  pinch = null;
  mode = next;

  drag = null;
  clearTimeout(timer);
  hideHover();
  if (last === 'work') {
    terminalApp.leave();
    redrawScreen();
    play('exit');
  }
  yaw = 0;
  pitch = 0;
  zoom = 1;
  panning.x = panning.y = 0;
  alternate = false;
  const speed = reduced ? 0 : next === 'room' || last === 'room' ? 930 : 640;
  if (next === 'work') {
    terminal.hidden = false;
    terminal.style.transitionDelay = reduced ? '0ms' : last === 'room' ? '340ms' : '170ms';

    terminalApp.boot();
    terminal.getBoundingClientRect();
  } else {
    terminal.style.transitionDelay = '0ms';
    if (last === 'work')
      timer = setTimeout(
        () => {
          if (token === showToken) terminal.hidden = true;
        },
        reduced ? 0 : 370,
      );
    else play('key');
  }
  document.body.dataset.mode = mode;
  roomControls();
  transition(speed);
}
function helpOpen() {
  hideHover();
  $('resume').textContent = mode === 'work' ? t('繼續操作', 'Resume') : t('啟動電腦', 'Power on');
  terminalApp.cancel();
  $('saveNote').textContent = terminalApp.archive.persisted
    ? t('進度儲存在此瀏覽器。回座位後，試著點點筆筒、相框或獎品。',
        'Progress is saved in this browser. Back at your desk, try clicking the pencils, photo or a prize.')
    : t('瀏覽器未能儲存進度，關閉此分頁後可能會遺失。',
        'This browser couldn’t save your progress. Closing this tab may erase it.');
  help.showModal();
}
function soundUnlock() {
  if (sound && !booted) {
    setSound(true);
    booted = true;
  }
}
document.addEventListener('pointerdown', soundUnlock, { capture: true });
document.addEventListener('keydown', soundUnlock, { capture: true });
function setIcon(button, icon, label) {
  button.querySelector('use').setAttribute('href', '#i-' + icon);
  button.title = label;
  button.setAttribute('aria-label', label);
}
function soundLabel() {
  setIcon($('sound'), sound ? 'sound' : 'mute', sound ? t('關閉音效', 'Mute sound') : t('開啟音效', 'Enable sound'));
}
$('sound').onclick = () => {
  sound = !sound;
  setSound(sound);
  booted = sound;
  if (sound) play('key');
  $('sound').setAttribute('aria-pressed', String(sound));
  soundLabel();
};
$('help').onclick = helpOpen;
$('close').onclick = () => help.close();
help.onclick = (e) => {
  if (e.target === help) help.close();
};
$('resume').onclick = () => {
  help.close();
  if (mode !== 'work') go('work');
};
function overhead() {
  if (mode !== 'room') return;
  alternate = !alternate;
  yaw = alternate ? -1.44 : 0;
  pitch = alternate ? 0.24 : 0;
  zoom = 1;
  panning.x = panning.y = 0;
  roomControls();
  play('key');
  transition(reduced ? 0 : 640);
}
$('overhead').onclick = overhead;
$('view').onclick = () => go(mode === 'room' ? 'desk' : 'room');

$('back').onclick = () => terminalApp.back();
$('start').onclick = () => {
  if (focusAward) unfocus();
  else go('work');
};
function unfocus() {
  focusAward = false;
  yaw = pitch = 0;
  zoom = 1;
  panning.x = panning.y = 0;
  roomControls();
  transition(reduced ? 0 : 510);
}
if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) $('full').hidden = true;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('full').hidden = true;
  }
};
function fullscreenLabel() {
  const f = !!document.fullscreenElement;
  setIcon($('full'), f ? 'shrink' : 'expand', f ? t('離開全螢幕', 'Exit full screen') : t('全螢幕', 'Full screen'));
}
document.addEventListener('fullscreenchange', fullscreenLabel);
for (const button of $('languages').children) {
  button.onclick = (event) => {
    const language = button.dataset.language;
    if (language === getLanguage()) return;
    setLanguage(language);
    translatePage();
    soundLabel();
    fullscreenLabel();
    $('hover').hidden = true;
    roomControls();
    terminalApp.refreshLanguage();
    if (mode !== 'work') redrawScreen();
    terminalApp.syncDisplay();
    if (event.detail && terminalApp.stage === 'work') $('grid').focus({ preventScroll: true });
  };
}
function screenHit(e) {
  if (env) return env.pick(e.clientX / innerWidth, e.clientY / innerHeight);
  if (mode === 'room') {
    const bounds = still.getBoundingClientRect();
    const point = new THREE.Vector2(
      ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - (2 * (e.clientY - bounds.top)) / bounds.height,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(point, fcam);
    const desks = new THREE.Box3(
      new THREE.Vector3(ROOM_X - 2.2, -0.74, ROOM_Z - 2.2),
      new THREE.Vector3(ROOM_X + 2.2, 0.575, ROOM_Z + 2.2),
    );
    return ray.ray.intersectsBox(desks) ? 'seat' : undefined;
  }
  const smallPrize = desktop.hit(e);
  if (smallPrize) return smallPrize;
  if (!$('deskAward').hidden) {
    const award = $('deskAward').getBoundingClientRect();
    if (
      e.clientX >= award.left &&
      e.clientX <= award.right &&
      e.clientY >= award.top &&
      e.clientY <= award.bottom
    )
      return 'award';
  }
  const r = still.getBoundingClientRect(),
    x = ((e.clientX - r.left) * cssWidth) / r.width,
    y = ((e.clientY - r.top) * cssHeight) / r.height;
  const within = (a, b, c, d) => x >= a[0] && x <= b[0] && y >= c[1] && y <= d[1];
  const p = project;
  if (within(p(-0.445, 0.09, 0.084), p(-0.309, 0.09, 0.084), p(0, 0.206, 0.084), p(0, 0, 0.13)))
    return 'pens';
  if (within(p(0.35, 0.09, -0.205), p(0.59, 0.09, -0.11), p(0, 0.19, -0.2), p(0, 0, -0.1))) return 'photo';
  if (within(p(0.55, 0, -0.01), p(0.7, 0, 0.15), p(0, 0.066, -0.016), p(0, 0, 0.15))) return 'tray';
  if (
    within(p(-0.259, 0.46, 0), p(0.259, 0.46, 0), p(0, 0.51, -0.04), p(0, 0.002, -0.005)) ||
    within(p(-0.265, 0, 0.32), p(0.265, 0, 0.32), p(0, 0.045, 0.14), p(0, 0, 0.34))
  )
    return 'screen';
  if (within(p(-0.69, 0.32, 0), p(-0.318, 0.32, 0), p(0, 0.41, -0.11), p(0, 0.001, 0))) return 'lamp';
  if (within(p(0.29, 0, 0.052), p(0.59, 0, 0.31), p(0, 0.024, 0.026), p(0, 0, 0.356))) return 'manual';
}
function hideHover() {
  $('hover').hidden = true;
  viewport.style.cursor = 'grab';
}
const points = new Map();
let pinch, deskPress;
viewport.onpointerdown = (e) => {
  if (physical) {
    if (e.button !== 0 || deskPress) return;
    // In the seated view only intercept a prop outside the CRT and keyboard.
    const hit = screenHit(e);
    if ((desktop.label(hit) || hit === 'lamp' || hit === 'manual') && !mapDesk(e)) {
      viewport.setPointerCapture(e.pointerId);
      deskPress = { id: e.pointerId, x: e.clientX, y: e.clientY, hit };
      return;
    }
    return terminalApp.desk.down(e);
  }
  if (e.button !== 0) return;
  viewport.setPointerCapture(e.pointerId);
  points.set(e.pointerId, [e.clientX, e.clientY]);
  hideHover();
  viewport.style.cursor = 'grabbing';
  if (points.size === 1)
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, px: panning.x, py: panning.y, moved: false };
  if (points.size === 2) {
    const [a, b] = [...points.values()];
    pinch = { z: zoom, dist: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    drag = null;
  }
};
function changeZoom(z) {
  if (focusAward) {
    unfocus();
    return;
  }
  zoom = clamp(z, env ? (mode === 'room' ? 0.77 : 0.73) : 0.61, env ? 1.22 : 1);
  if (env) dirty();
  else {
    still.style.transitionDuration = '60ms';
    adjustStill();
  }
}
viewport.onwheel = (e) => {
  if (physical) return terminalApp.desk.wheel(e);
  e.preventDefault();
  changeZoom(zoom * Math.exp(clamp(e.deltaY, -200, 200) * 0.0012));
};
viewport.onpointermove = (e) => {
  if (deskPress?.id === e.pointerId) return;
  if (physical) return terminalApp.desk.move(e);
  if (points.has(e.pointerId)) points.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && points.size === 2) {
    const [a, b] = [...points.values()];
    changeZoom((pinch.z * pinch.dist) / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])));
    return;
  }
  if (!drag) {
    if (e.pointerType === 'touch' || tween) return;
    const hit = screenHit(e);
    viewport.style.cursor = hit ? 'pointer' : 'grab';
    const label =
      mode === 'room'
        ? hit === 'seat' || hit === 'screen'
          ? t('回座位工作', 'Back to work')
          : t('回到座位', 'Back to desk')
        : hit === 'manual'
          ? t('精算員手冊', 'Refiner’s Manual')
          : hit === 'lamp'
            ? lamp
              ? t('關閉桌燈', 'Turn lamp off')
              : t('開啟桌燈', 'Turn lamp on')
            : hit === 'award' && focusAward
              ? t('輕轉獎品', 'Spin prize')
              : desktop.label(hit);
    if (!hit || !label) {
      $('hover').hidden = true;
      return;
    }
    if ($('hover').textContent !== label) $('hover').textContent = label;
    $('hover').hidden = false;
    $('hover').style.left = clamp(e.clientX + 12, 12, innerWidth - $('hover').offsetWidth - 12) + 'px';
    $('hover').style.top = Math.max(3, e.clientY - 47) + 'px';
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 5) drag.moved = true;
  if (!drag.moved) return;
  if (focusAward) {
    unfocus();
    return;
  }
  if (env) {
    let u = dx / innerWidth,
      v = dy / innerHeight;
    yaw = mode === 'room' ? drag.yaw - u * 4 : clamp(drag.yaw - u * 1.95, -0.745, 0.745);
    pitch =
      mode === 'room'
        ? clamp(drag.pitch + v * 0.45, -0.018, 0.24)
        : clamp(drag.pitch + v * 0.82, -0.28, 0.52);
    dirty();
  } else {
    still.style.transitionDuration = '0ms';
    if (
      zoom === 1 &&
      mode !== 'room' &&
      ((Math.abs(dx) > 16 && cssWidth - innerWidth < 100) ||
        (Math.abs(dy) > 16 && cssHeight - innerHeight < 100))
    )
      zoom = 0.9;
    panning.x = drag.px + dx;
    panning.y = drag.py + dy;
    adjustStill();
  }
};
viewport.onpointerup = (e) => {
  if (deskPress?.id === e.pointerId) {
    const d = deskPress;
    deskPress = null;
    if (physical && Math.hypot(d.x - e.clientX, d.y - e.clientY) < 9 && screenHit(e) === d.hit)
      activateProp(d.hit, e);
    return;
  }
  if (physical) return terminalApp.desk.up(e);
  const start = drag;
  drag = null;
  pinch = null;
  points.delete(e.pointerId);
  hideHover();
  if (!start) return;
  if (start.moved) {
    if (!env && mode === 'room' && Math.abs(e.clientX - start.x) > 48) {
      overhead();
    }
    return;
  }
  const hit = screenHit(e);
  if (mode === 'room' && hit) {
    go(hit === 'screen' || hit === 'seat' ? 'work' : 'desk');
    return;
  }
  if (hit === 'screen' || hit === 'seat') {
    if (focusAward) unfocus();
    else go('work');
  } else activateProp(hit, e);
};
function activateProp(hit, e) {
  if (hit === 'lamp') {
    lamp = !lamp;
    play('lamp');
    env?.setLamp(lamp);
    if (env) dirty();
    else stillLayout();
  } else if (hit === 'manual') helpOpen();
  else if (hit === 'award' && !physical && !focusAward) {
    focusAward = true;
    play('select');
    roomControls();
    transition(reduced ? 0 : 510);
  } else desktop.touch(hit, e);
}
viewport.onpointercancel = (e) => {
  deskPress = null;
  if (physical) return terminalApp.cancel();
  drag = pinch = null;
  points.delete(e.pointerId);
  hideHover();
};
viewport.onpointerleave = () => {
  if (physical) {
    terminalApp.session.pointer = null;
    return;
  }
  if (!drag) hideHover();
};

window.addEventListener('keydown', (e) => {
  if (terminalApp.blocked() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '?') {
    helpOpen();
    return;
  }
  if (mode === 'work') {
    terminalApp.key(e);
    return;
  }
  if (e.key === 'Escape') {
    if (mode === 'room') go('desk');
    else unfocus();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') {
    e.preventDefault();
    if (focusAward) unfocus();
    else go('work');
  }
});
addEventListener('resize', () => {
  if (mode === 'desk') roomControls();
  if (mode === 'work') {
    terminalApp.cancel();
    terminalApp.resize();
    deskPress = null;
  }
  if (!env) stillLayout();
  else {
    gl.setSize(innerWidth, innerHeight, false);
    dirty();
  }
});
addEventListener('blur', () => {
  points.clear();
  pinch = drag = deskPress = null;
  terminalApp.cancel();
  hideHover();
});
soundLabel();
fullscreenLabel();
redrawScreen();
terminalApp.syncDisplay();
fallback();
initWorld();
// Lower refresh rate when viewing the small in-world CRT. Stop drawing it while working.
if (!reduced)
  setInterval(() => {
    if (mode !== 'desk' || focusAward || document.hidden || terminalApp.blocked() || tween || drag) return;
    redrawScreen(performance.now());
    if (env && !animation) dirty();
  }, 110);
