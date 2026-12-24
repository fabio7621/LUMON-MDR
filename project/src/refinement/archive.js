import { t } from '../shared/i18n.js';

// Each folder has an independent work record. Finished rounds remain in the collection.
export const files = [
  ['Cold Harbor', '冷港', 'harbor'],
  ['Siena', '錫耶納', 'towers'],
  ['Montauk', '蒙托克', 'light'],
  ['Tumwater', '圖姆沃特', 'forest'],
  ['Dranesville', '德蘭斯維爾', 'bridge'],
  ['Bellingham', '貝靈厄姆', 'peak'],
  ['Kier', '基爾', 'factory'],
  ['Allentown', '艾倫鎮', 'city'],
];
const legacyNames = [
  'Cold Harbor',
  'Siena',
  'Dranesville',
  'Tumwater',
  'Bellingham',
  'Kier',
  'Montauk',
  'Allentown',
];
export const giftNames = () =>
  t(['最佳員工鋼筆', '最佳員工肖像相框', '最佳員工肖像杯'], ['Fountain pen', 'Portrait frame', 'Portrait mug']);
export const levelNames = () => t(['初階', '進階', '高階'], ['Beginner', 'Intermediate', 'Advanced']);
export const milestones = {
  get 2() {
    return t('橡皮擦', 'Eraser');
  },
  get 5() {
    return t('編織指套', 'Finger trap');
  },
  get 15() {
    return t('音樂舞蹈體驗', 'Music Dance Experience');
  },
};
const key = 'mdr.workstation.v4';
const valid = (v, len) => Number.isInteger(v) && v >= 0 && v < len;
function clean(codes) {
  return [...new Set(Array.isArray(codes) ? codes.filter((v) => valid(v, 20)) : [])];
}
function empty() {
  return { current: 0, records: files.map(() => ({ refined: [], round: 0 })), collection: [], display: -1 };
}
export class Archive {
  constructor(storage) {
    let book = empty();
    this.persisted = true;
    try {
      this.storage = storage || globalThis.localStorage;
      const saved = JSON.parse(this.storage?.getItem(key) || 'null');
      if (saved && Array.isArray(saved.records)) {
        if (valid(saved.current, files.length)) book.current = saved.current;
        for (let i = 0; i < files.length; i++) {
          let r = saved.records[i];
          if (r) book.records[i] = { refined: clean(r.refined), round: valid(r.round, 1e7) ? r.round : 0 };
        }
        book.collection = (Array.isArray(saved.collection) ? saved.collection : []).filter(
          (a) => a && valid(a.type, 3) && valid(a.file, files.length) && valid(a.round, 1e7),
        );
        book.display = valid(saved.display, book.collection.length)
          ? saved.display
          : book.collection.length - 1;
      } else {
        const old = JSON.parse(this.storage?.getItem('mdr.workstation.v3') || 'null');
        if (old && valid(old.serial, 1e7)) {
          const i = files.findIndex((f) => f[0] === legacyNames[old.serial % legacyNames.length]);
          book.current = i;
          book.records[i].refined = clean(old.refined);
        }
      }
    } catch {
      this.persisted = false;
    }
    this.book = book;
    // Migrate a completed legacy file once and recover an interrupted final save.
    for (let i = 0; i < files.length; i++)
      if (this.record(i).refined.length === 20 && !this.earned(i)) this.grant(i);
  }
  get index() {
    return this.book.current;
  }
  get awards() {
    return this.book.collection;
  }
  get display() {
    return this.awards[this.book.display];
  }
  // Small prizes stay unlocked across folders and repeat play.
  get best() {
    return this.awards.length ? 20 : Math.max(...this.book.records.map((r) => r.refined.length));
  }
  record(i = this.index) {
    return this.book.records[i];
  }
  earned(i = this.index) {
    return this.awards.find((a) => a.file === i && a.round === this.record(i).round);
  }
  gift(i = this.index) {
    return (i + this.record(i).round) % 3;
  }
  select(i) {
    if (valid(i, files.length)) {
      this.book.current = i;
      this.save();
    }
  }
  replay(i = this.index) {
    const r = this.record(i);
    if (r.refined.length !== 20 || !this.earned(i)) return false;
    this.book.records[i] = { refined: [], round: r.round + 1 };
    this.save();
    return true;
  }
  grant(i = this.index) {
    if (this.record(i).refined.length !== 20) return null;
    const existing = this.earned(i);
    if (existing) return existing;
    const prize = { type: this.gift(i), file: i, round: this.record(i).round };
    this.awards.push(prize);
    this.book.display = this.awards.length - 1;
    this.save();
    return prize;
  }
  exhibit(i) {
    if (valid(i, this.awards.length)) {
      this.book.display = i;
      this.save();
    }
  }
  save() {
    try {
      this.storage.setItem(key, JSON.stringify(this.book));
      this.persisted = true;
    } catch {
      this.persisted = false;
    }
  }
}
