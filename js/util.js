// Kleine Helfer, die überall gebraucht werden.

export const LEVELS = [
  { value: 3, label: 'Voll', cls: 'l3' },
  { value: 2, label: 'Halb voll', cls: 'l2' },
  { value: 1, label: 'Fast leer', cls: 'l1' },
  { value: 0, label: 'Leer', cls: 'l0' },
];

export const levelInfo = (v) => LEVELS.find((l) => l.value === v) || LEVELS[0];

// Ab diesem Füllstand (und darunter) landet ein Produkt automatisch auf der Einkaufsliste.
export const LOW_LEVEL = 1;

// So viele Tage vor dem Ablauf gilt ein Produkt als "läuft bald ab".
export const EXPIRY_WARN_DAYS = 7;

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// Für die Suche: Kleinschreibung, Umlaute/Akzente ignorieren, ß → ss.
export function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

export const byName = (a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' });

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function daysUntil(iso) {
  if (!iso) return null;
  return Math.round((parseDate(iso) - todayStart()) / 86400000);
}

export function formatDate(iso) {
  if (!iso) return '';
  return parseDate(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Liefert { state: 'expired' | 'soon' | 'ok', text } oder null, wenn kein Datum gesetzt ist.
export function expiryStatus(iso) {
  const d = daysUntil(iso);
  if (d === null) return null;
  if (d < 0) return { state: 'expired', text: d === -1 ? 'seit gestern abgelaufen' : `seit ${-d} Tagen abgelaufen` };
  if (d === 0) return { state: 'soon', text: 'läuft heute ab' };
  if (d === 1) return { state: 'soon', text: 'läuft morgen ab' };
  if (d <= EXPIRY_WARN_DAYS) return { state: 'soon', text: `läuft in ${d} Tagen ab` };
  return { state: 'ok', text: `haltbar bis ${formatDate(iso)}` };
}

export const isExpiring = (item) => {
  const s = expiryStatus(item.expiry);
  return !!s && s.state !== 'ok';
};

export const isLow = (item) => item.level <= LOW_LEVEL;

export const onShoppingList = (item) => isLow(item) || !!item.onList;

export function formatBytes(n) {
  if (!n && n !== 0) return '–';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

export const isStandalone = () =>
  window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

export function lsGet(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* privater Modus o. ä. – egal */
  }
}
