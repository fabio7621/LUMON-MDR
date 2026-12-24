import { arrows, FieldMotion, positionMonitor } from '../refinement/fieldMotion.js';
import { files, giftNames, levelNames, milestones, Archive } from '../refinement/archive.js';
import { FileSession } from '../refinement/refinement.js';
import { landscapeCard, bootFrame } from './terminal.js';
import { paintAward } from '../desk/deskPrizes.js';
import { trackball } from '../refinement/trackball.js';
import { play } from '../shared/audio.js';
import { t } from '../shared/i18n.js';

export function workstation({ onExit, onDisplay, reduce, mirror, setPhysical, onRotate, mapDesk }) {
  const $ = (id) => document.getElementById(id);
  const board = $('grid'),
    c = board.getContext('2d'),
    catalog = $('catalog'),
    archive = new Archive(),
    gallery = $('gallery');
  let stage = 'off',
    index = archive.index,
    layout,
    raf = 0,
    startTime = 0,
    drawTime = -Infinity,
    pointer = null,
    timeout = 0,
    perkStep,
    gesture,
    physical = false;
  const preferKey = 'mdr.hints.enabled';
  let hints = true;
  try {
    hints = localStorage.getItem(preferKey) !== 'off';
  } catch {}
  const messages = (s) => {
    $('message').textContent = s;
  };
  const session = new FileSession({
    archive,
    notify: messages,
    finish: celebrate,
    sound: play,
    reduced: reduce,
    milestone: perk,
    update: describe,
  });

  const motion = new FieldMotion(session, reduce);
  const roller = trackball(session, motion, onRotate);
  const showPosition = positionMonitor(session, $('locator'), $('scope'), $('roller'));
  function labelButton(button, text) {
    button.querySelector('span').textContent = text;
    button.title = text;
    button.setAttribute('aria-label', text);
  }
  function toolbarLabels() {
    const backToFiles = stage === 'work' || stage === 'complete';
    labelButton($('back'), backToFiles ? t('檔案索引', 'Files') : t('返回座位', 'Back to desk'));
    labelButton($('perspective'), physical ? t('放大螢幕', 'Zoom in') : t('桌面操作', 'Desk view'));
    $('hints').title = hints ? t('關閉提示', 'Turn hints off') : t('開啟提示', 'Turn hints on');
  }
  function refreshLanguage() {
    toolbarLabels();
    if (stage === 'boot') describeBoot();
    if (stage === 'catalog') describeFile();
    if (stage === 'work') {
      describe();
      session.refreshMessage();
      if (!$('perks').hidden) describePerk();
    }
    if (stage === 'complete') describeAward();
    if (gallery.open) renderCollection();
  }
  function configureHints() {
    session.setHints(hints);
    document.body.classList.toggle('quiet', !hints);
    $('hints').setAttribute('aria-pressed', String(hints));
    $('tip').hidden = !hints;
    toolbarLabels();
    if (stage === 'catalog') describeFile();
    else if (stage === 'boot') describeBoot();
  }
  configureHints();
  $('hints').onclick = () => {
    hints = !hints;
    configureHints();
    play('key');
    try {
      localStorage.setItem(preferKey, hints ? 'on' : 'off');
    } catch {}
    if (stage === 'work') board.focus({ preventScroll: true });
  };
  const togglePhysical = (enabled) => {
    physical = enabled;
    document.body.classList.toggle('physical', physical);
    toolbarLabels();
    $('perspective')
      .querySelector('use')
      .setAttribute('href', physical ? '#i-seat' : '#i-table');
    setPhysical(physical);
    cancel();
    if (stage === 'work') {
      resize();
      board.focus({ preventScroll: true });
      session.guide();
    }
  };
  $('perspective').onclick = () => {
    if (stage === 'work') {
      togglePhysical(!physical);
      play('key');
    }
  };
  const active = () => stage !== 'off';
  const blocked = () => $('manual').open || gallery.open;
  const unlocked = (i) => archive.awards.filter((a) => a.type === i);
  function syncDisplay() {
    const a = archive.display;
    if (a) paintAward($('deskAward'), a.type, archive.book.display + 1);
    onDisplay(a, archive.book.display + 1, archive.best);
  }
  function describePerk() {
    const name = milestones[perkStep];
    $('perks').querySelector('span').textContent =
      perkStep === 15 ? t('解鎖 ' + name, name + ' unlocked') : t(name + '已放上桌', name + ' added to desk');
  }
  function perk(n) {
    syncDisplay();
    perkStep = n;
    const banner = $('perks');
    banner.querySelector('use').setAttribute('href', '#i-' + { 2: 'eraser', 5: 'trap', 15: 'music' }[n]);
    banner.querySelector('b').textContent = n * 5 + '%  /  LUMON';
    describePerk();
    play(n === 15 ? 'dance' : 'reward');
    banner.hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => (banner.hidden = true), 1750);
  }
  function page(next) {
    stage = next;
    if (physical) togglePhysical(false);
    document.body.dataset.stage = next;
    $('keydeck').hidden = $('perspective').hidden = stage !== 'work';
    cancel();
    board.hidden = !['boot', 'work'].includes(next);
    catalog.hidden = next !== 'catalog';
    $('complete').hidden = next !== 'complete';
    $('terminal').dataset.stage = next;
    $('perks').hidden = true;

    toolbarLabels();
    pointer = null;
    gesture = null;
    messages('');
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    drawTime = -Infinity;
  }
  function resize() {
    if (board.hidden || !active()) return;
    const w = Math.max(1, board.clientWidth),
      h = Math.max(1, board.clientHeight);
    // Choose cell density in CSS pixels, independently of canvas resolution.
    session.compact = !physical && (w < 440 || h < 375);
    session.shortPortrait = !physical && w < 490 && innerWidth < innerHeight;
    board.width = !physical && (w < h || session.shortPortrait) ? 720 : 1280;
    board.height = physical ? 960 : Math.round(board.width * Math.min(1.76, Math.max(0.53, h / w)));
    if (stage === 'work') layout = session.layout(board.width, board.height);
  }
  function draw(now) {
    raf = 0;
    if (!active() || board.hidden) return;
    if (!blocked() && now - drawTime > (reduce ? 48 : 26)) {
      if (stage === 'boot') {
        const passed = now - startTime;
        if (passed > (reduce ? 1020 : 2450)) {
          browse(archive.index);
          return;
        }
        bootFrame(c, board.width, board.height, passed, reduce);
      } else if (stage === 'work') {
        motion.tick(now);
        showPosition();
        session.tick(now);
        if (stage !== 'work') return;
        session.draw(c, board.width, board.height, now);
        if (physical) mirror(board);
        $('undo').disabled = !session.selected || session.busy;
        $('tip').disabled = session.busy;
      }
      drawTime = now;
    }
    if (active() && !board.hidden) raf = requestAnimationFrame(draw);
  }
  function describeBoot() {
    messages(t('點一下可略過開機', 'Tap to skip startup'));
    board.setAttribute(
      'aria-label',
      t('路曼工業開機中，點一下略過', 'Lumon Industries is starting up. Tap to skip.'),
    );
  }
  function boot() {
    page('boot');
    startTime = performance.now();
    resize();
    describeBoot();
    play('boot');
    board.focus({ preventScroll: true });
    draw(startTime);
  }
  const tabs = files.map(([label], i) => {
    const el = document.createElement('button');
    el.title = label;
    el.onclick = () => flip(i - index);
    return el;
  });
  $('tabs').replaceChildren(...tabs);
  function describeFile() {
    const [name, place] = files[index];
    const rec = archive.record(index);
    const finished = rec.refined.length === 20;
    const level = levelNames()[index % 3];
    const gifts = giftNames();
    const gift = archive.gift(index);
    $('location').textContent = t(place + '　／　' + level, level);
    $('incentive').querySelector('span').textContent = finished
      ? t('下次獎品・', 'Next · ') + gifts[(gift + 1) % gifts.length]
      : gifts[gift];
    const action = finished
      ? t('再次挑戰', 'Replay')
      : rec.refined.length
        ? t('繼續精算', 'Resume')
        : t('開啟檔案', 'Open file');
    $('enterFile').textContent = action;
    $('openFile').setAttribute('aria-label', action + ' ' + name + t('，' + place + '，', ', ') + level);
    tabs.forEach((el) => el.setAttribute('aria-label', t('翻到 ', 'Go to ') + el.title));
    messages(
      finished
        ? t('本檔已完成，再次挑戰可獲得新一件獎品', 'File complete. Replay to earn another prize.')
        : t('上下滑動或用方向鍵翻頁，點資料夾進入工作', 'Swipe or use arrow keys. Tap a folder to open it.'),
    );
  }
  function showFile(direction = 0) {
    const [name, , art] = files[index];
    const percent = archive.record(index).refined.length * 5 + '%';
    const num = (n) => String(n).padStart(2, '0');
    $('fileNum').textContent = num(index + 1) + ' / ' + num(files.length);
    $('tabName').textContent = 'MDR–' + num(index + 1);
    $('fileName').textContent = name;
    $('filePercent').textContent = percent;
    $('meter').firstElementChild.style.width = percent;
    landscapeCard($('thumbnail').getContext('2d'), index, art);
    tabs.forEach((el, i) => el.setAttribute('aria-current', String(i === index)));
    describeFile();
    $('openFile').classList.remove('flip', 'reverse');
    if (direction) {
      void $('openFile').offsetWidth;
      $('openFile').classList.add('flip');
      if (direction < 0) $('openFile').classList.add('reverse');
    }
  }
  function browse(n) {
    if (session.busy) {
      session.tick(session.flight.start + 1600);
      if (stage === 'complete') return;
    }
    page('catalog');
    index = n;
    showFile();
    play('folder');
    $('openFile').focus({ preventScroll: true });
  }
  function flip(dir) {
    if (stage !== 'catalog' || !dir) return;
    index = (index + dir + files.length) % files.length;
    showFile(dir);
    play('folder');
  }
  function describe() {
    if (session.ready) return;
    const goal = session.goal.join(' ');
    const bin = session.target + 1;
    board.setAttribute(
      'aria-label',
      t(
        `目標 ${goal}，第 ${bin} 號箱。逐顆點擊上下左右相鄰數字。`,
        `Target ${goal}, Bin 0${bin}. Select adjacent digits in order, moving up, down, left or right.`,
      ),
    );
  }
  function startFile() {
    if (stage !== 'catalog') return;
    archive.replay(index);
    session.open(index);
    page('work');
    resize();
    session.guide();
    play('enter');
    describe();
    board.focus({ preventScroll: true });
    draw(performance.now());
  }
  function describeAward() {
    const a = archive.earned(),
      edition = archive.awards.indexOf(a) + 1;
    $('fileComplete').textContent = session.filename + t('  /  完成 100%', '  /  100% Complete');
    $('won').textContent = giftNames()[a.type] + '　№ ' + String(edition).padStart(4, '0');
    paintAward($('winner'), a.type, edition);
  }
  function celebrate() {
    syncDisplay();
    if (!active()) return;
    page('complete');
    describeAward();
    $('complete')
      .querySelector('.stars')
      .replaceChildren(
        ...Array.from({ length: 64 }, (_, i) => {
          const el = document.createElement('i');
          el.style.cssText =
            'left:' +
            ((i * 47 + 5) % 99) +
            '%;top:' +
            ((i * i * 17 + 7 * i + 2) % 97) +
            '%;animation-delay:-' +
            ((i * 0.13) % 1.4) +
            's';
          return el;
        }),
      );
    $('exhibit').focus({ preventScroll: true });
    setTimeout(() => {
      if (stage === 'complete') play('reward');
    }, 390);
  }
  function leave() {
    if (session.busy) session.tick(session.flight.start + 1650);
    page('off');
    session.clear();
  }
  function back() {
    if (stage === 'work' || stage === 'complete') browse(archive.index);
    else onExit();
  }
  function collection() {
    if (gallery.open) return;
    cancel();
    play('folder');
    gallery.showModal();
    renderCollection();
  }
  function renderCollection() {
    const gifts = giftNames();
    const labels = t(['鋼筆', '肖像相框', '肖像杯'], ['Pen', 'Frame', 'Mug']);
    const counts = gifts.map((_, i) => unlocked(i).length);
    $('galleryTitle').textContent =
      t('最佳員工收藏　', 'Top Employee Awards · ') + counts.filter(Boolean).length + ' / 3';
    gallery.querySelector('.awardsRow').replaceChildren(
      ...labels.map((label, i) => {
        const el = document.createElement('div'),
          cv = document.createElement('canvas');
        cv.width = 600;
        cv.height = 500;
        const entry = unlocked(i).at(-1);
        paintAward(cv, i, entry ? archive.awards.indexOf(entry) + 1 : 0);
        if (!entry) el.className = 'locked';
        el.append(cv, document.createTextNode(label + ' × ' + counts[i]));
        return el;
      }),
    );
    const total = archive.awards.length;
    $('collectionNote').textContent = total
      ? t(
          `已完成 ${total} 份檔案。點選獎品放上桌，點桌上的獎品可近看。`,
          `${total} ${total === 1 ? 'file' : 'files'} complete. Pick a prize, then tap it on your desk for a closer look.`,
        )
      : t(
          '每份檔案有 20 組數字，完成後就能領取資料夾上標示的獎品。',
          'File all 20 groups to earn the prize shown on the folder.',
        );
    $('list').replaceChildren(
      ...archive.awards
        .map((a, i) => {
          const b = document.createElement('button'),
            caption = document.createElement('span'),
            small = document.createElement('small'),
            tag = document.createElement('b');
          small.textContent = '№ ' + String(i + 1).padStart(4, '0') + ' · ' + files[a.file][0];
          caption.append(gifts[a.type], small);
          tag.textContent = i === archive.book.display ? t('展示中', 'On display') : t('放上桌', 'Display');
          b.append(caption, tag);
          b.onclick = () => {
            archive.exhibit(i);
            syncDisplay();
            gallery.close();
            play('select');
            onExit(true);
          };
          return b;
        })
        .reverse(),
    );
  }
  $('collection').onclick = collection;
  $('returnButton').onclick = $('closeGallery').onclick = () => gallery.close();
  gallery.onclick = (e) => {
    if (e.target === gallery) gallery.close();
  };
  $('prevFile').onclick = () => flip(-1);
  $('nextFile').onclick = () => flip(1);
  let suppressTap = 0;
  catalog.addEventListener(
    'click',
    (e) => {
      if (e.detail && performance.now() < suppressTap) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  $('openFile').onclick = startFile;
  catalog.addEventListener('pointerdown', (e) => {
    gesture = [e.clientX, e.clientY];
  });
  catalog.addEventListener('pointerup', (e) => {
    if (!gesture) return;
    const dx = e.clientX - gesture[0],
      dy = e.clientY - gesture[1];
    gesture = null;
    const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(d) > 33) {
      suppressTap = performance.now() + 300;
      flip(d > 0 ? -1 : 1);
    }
  });
  catalog.addEventListener('pointercancel', () => (gesture = null));
  let wheelTime = 0;
  catalog.onwheel = (e) => {
    e.preventDefault();
    if (performance.now() - wheelTime > 330 && Math.abs(e.deltaY) > 6) {
      wheelTime = performance.now();
      flip(Math.sign(e.deltaY));
    }
  };
  $('next').onclick = () => browse((archive.index + 1) % files.length);
  $('exhibit').onclick = () => onExit(true);
  $('undo').onclick = () => {
    cancel();
    session.undo();
    board.focus({ preventScroll: true });
  };
  $('tip').onclick = () => {
    cancel();
    session.hint(performance.now());
    board.focus({ preventScroll: true });
  };

  function cancel() {
    pointer = gesture = null;
    board.style.cursor = '';
    motion.stop();
    roller.stop();
    session.pointer = null;
  }
  function local(e) {
    if (physical) return mapDesk(e);
    const r = board.getBoundingClientRect();
    return [((e.clientX - r.left) * board.width) / r.width, ((e.clientY - r.top) * board.height) / r.height];
  }
  function down(e) {
    if (!active() || e.button !== 0 || pointer || session.busy || roller.held || blocked()) return;
    const p = local(e);
    board.focus({ preventScroll: true });
    roller.stop();
    if (p === 'ball') {
      roller.down(e);
      return;
    }
    if (typeof p === 'string' && arrows[p]) {
      if (motion.press(e, ...arrows[p])) play('key');
      return;
    }
    if (!Array.isArray(p)) return;
    motion.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, stage };
    if (stage === 'work' && session.tileAt(...p, layout) >= 0) pointer.last = p;
  }
  // A tap picks one digit. A drag moves the paper without selecting or filing.
  function dragBoard(e, p) {
    if (!pointer || pointer.id !== e.pointerId || pointer.stage !== 'work') return false;
    if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > (e.pointerType === 'touch' ? 8 : 5))
      pointer.moved = true;
    if (!pointer.moved || !pointer.last) return false;
    if (Array.isArray(p)) {
      session.pan((pointer.last[0] - p[0]) / layout.cw, (pointer.last[1] - p[1]) / layout.ch);
      pointer.last = p;
    }
    session.pointer = null;
    if (!physical) board.style.cursor = 'grabbing';
    return true;
  }
  function move(e) {
    if (stage !== 'work') return;
    if (roller.held) {
      roller.move(e);
      return;
    }
    const p = local(e);
    if (physical) e.currentTarget.style.cursor = p === 'ball' ? 'grab' : p ? 'pointer' : 'default';
    if (dragBoard(e, p)) return;
    if (Array.isArray(p) && e.pointerType !== 'touch') session.move(...p, layout);
    else session.pointer = null;
  }
  function up(e) {
    if (motion.release(e)) return;
    if (roller.held) {
      roller.up(e);
      return;
    }
    const p = pointer;
    if (!p || p.id !== e.pointerId) return;
    if (stage === 'work') dragBoard(e, local(e));
    board.style.cursor = '';
    pointer = null;
    if (p.stage !== stage || p.moved || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    if (stage === 'boot') {
      browse(archive.index);
      return;
    }
    if (stage !== 'work') return;
    const pt = local(e);
    if (!Array.isArray(pt)) return;
    $('perks').hidden = true;
    session.tap(...pt, layout, performance.now());
    if (e.pointerType === 'touch') session.pointer = null;
  }
  board.onpointerdown = down;
  board.onpointermove = move;
  board.onpointerup = up;
  board.onpointercancel = cancel;
  board.onpointerleave = () => (session.pointer = null);
  function wheel(e) {
    if (stage !== 'work' || blocked() || pointer || roller.held) return;
    motion.wheel(e, performance.now());
  }
  board.addEventListener('wheel', wheel, { passive: false });
  $('keydeck').addEventListener('wheel', wheel, { passive: false });
  for (const key of $('arrows').children) {
    const dx = Number(key.dataset.dx),
      dy = Number(key.dataset.dy);
    key.onpointerdown = (e) => {
      if (stage === 'work' && motion.press(e, dx, dy)) play('key');
    };
    key.onpointerup = key.onpointercancel = key.onlostpointercapture = (e) => motion.release(e);
    key.onclick = (e) => {
      if (!e.detail) {
        motion.nudge(dx, dy, performance.now());
        play('key');
      }
      board.focus({ preventScroll: true });
    };
  }
  function lensTile() {
    const { pageX, pageY, lens, nx, ny, cols } = session;
    return Math.floor(pageY + ny * lens.y) * cols + Math.floor(pageX + nx * lens.x);
  }
  function moveCursor(dx, dy) {
    let from = session.cursor ?? session.path.at(-1) ?? lensTile();
    const x = (from % session.cols) + dx,
      y = Math.floor(from / session.cols) + dy;
    const to = x >= 0 && x < session.cols && y >= 0 && y < session.rows ? y * session.cols + x : from;
    if (!session.visible(to, 0.75)) session.centerOn(to);
    session.cursor = to;
    session.pointer = null;
  }

  function key(e) {
    if (!active() || blocked()) return;
    let k = e.key;
    if (k === 'Escape') {
      if (stage === 'work' && session.selected && !session.busy) session.clear();
      else back();
      return;
    }
    if ((k === 'Enter' || k === ' ') && (e.target.tagName === 'BUTTON' || e.target.tagName === 'A')) return;
    const delta = arrows[k];
    if (delta || k === 'Enter' || k === ' ' || k === 'Backspace') e.preventDefault();
    if (stage === 'boot') {
      if (k === 'Enter' || k === ' ') browse(archive.index);
      return;
    }
    if (stage === 'catalog') {
      if (delta) flip(delta[0] + delta[1]);
      else if (k === 'Enter' || k === ' ') startFile();
      else if (/^[a-z]$/i.test(k)) {
        let i = files.findIndex(([n]) => n.toLowerCase().startsWith(k.toLowerCase()));
        if (i >= 0) flip(i - index);
      }
      return;
    }
    if (stage !== 'work' || session.busy) return;
    if (/^[1-5]$/.test(k)) {
      session.submit(+k - 1, performance.now());
      return;
    }
    if (k === 'Backspace' || k === 'Delete') {
      session.undo();
      return;
    }

    if (delta) {
      if (e.shiftKey) {
        motion.stop();
        moveCursor(...delta);
      } else motion.nudge(...delta, performance.now());
      if (!e.repeat) play('key');
      return;
    }
    if (k === ' ' || k === 'Enter') {
      if (e.repeat) return;
      motion.stop();
      if (k === 'Enter' && session.completePath) session.submit(session.target, performance.now());
      else session.pick(session.cursor ?? lensTile());
    }
  }
  return {
    boot,
    leave,
    back,
    resize,
    key,
    session,
    archive,
    refreshLanguage,
    collection,
    syncDisplay,
    blocked,
    cancel,
    desk: { down, move, up, wheel },
    get physical() {
      return physical;
    },
    get stage() {
      return stage;
    },
  };
}
