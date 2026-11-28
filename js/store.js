// Zentraler Zustand der App. Alles wird beim Start aus IndexedDB geladen und im Speicher
// gehalten; jede Änderung wird sofort in die Datenbank geschrieben.

import * as db from './db.js';
import { createSubscription } from './subscribe.js';
import { forgetImage } from './images.js';
import { uid, isLow } from './util.js';

export const state = {
  ready: false,
  error: null,
  items: [],
  locations: [],
  categories: [],
  extras: [],
};

const sub = createSubscription();

function set(patch) {
  Object.assign(state, patch);
  sub.emit();
}

export function useStore() {
  sub.useSubscription();
  return state;
}

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

// ---------- Start & Beispieldaten ----------

const DEFAULT_LOCATIONS = [
  ['🧊', 'Kühlschrank', ['Oberes Fach', 'Mittleres Fach', 'Unteres Fach', 'Gemüsefach', 'Tür']],
  ['❄️', 'Gefrierschrank', ['Schublade 1', 'Schublade 2', 'Schublade 3']],
  ['🗄️', 'Vorratsschrank', ['Oben', 'Mitte', 'Unten']],
  ['🫙', 'Gewürzregal', ['Reihe 1', 'Reihe 2']],
  ['🚪', 'Unterschrank', ['Links', 'Rechts']],
];

const DEFAULT_CATEGORIES = [
  ['🌶️', 'Gewürze'],
  ['🌿', 'Kräuter'],
  ['🫒', 'Öle & Essig'],
  ['🥫', 'Konserven & Saucen'],
  ['🍝', 'Nudeln, Reis & Getreide'],
  ['🧁', 'Backen'],
  ['🧀', 'Milchprodukte'],
  ['🥩', 'Fleisch & Fisch'],
  ['🥕', 'Obst & Gemüse'],
  ['🍯', 'Aufstriche'],
  ['🍫', 'Süßes & Snacks'],
  ['🥤', 'Getränke'],
  ['📦', 'Sonstiges'],
];

async function seedDefaults() {
  const ops = [];
  DEFAULT_LOCATIONS.forEach(([icon, name, comps], i) =>
    ops.push({
      store: 'locations',
      put: { id: uid(), icon, name, order: i, compartments: comps.map((c) => ({ id: uid(), name: c })) },
    }),
  );
  DEFAULT_CATEGORIES.forEach(([icon, name], i) =>
    ops.push({ store: 'categories', put: { id: uid(), icon, name, order: i } }),
  );
  ops.push({ store: 'meta', put: { key: 'seeded', value: true } });
  await db.write(ops);
}

export async function init() {
  try {
    const seeded = await db.get('meta', 'seeded');
    if (!seeded) await seedDefaults();
    const [items, locations, categories, extras] = await Promise.all([
      db.getAll('items'),
      db.getAll('locations'),
      db.getAll('categories'),
      db.getAll('extras'),
    ]);
    set({
      ready: true,
      items,
      locations: locations.sort(byOrder),
      categories: categories.sort(byOrder),
      extras: extras.sort((a, b) => a.createdAt - b.createdAt),
    });
  } catch (err) {
    console.error(err);
    set({ ready: true, error: err.message || String(err) });
  }
}

// ---------- Produkte ----------

function replaceItem(item) {
  const exists = state.items.some((i) => i.id === item.id);
  set({ items: exists ? state.items.map((i) => (i.id === item.id ? item : i)) : [...state.items, item] });
}

/**
 * Legt ein Produkt an oder aktualisiert es.
 * image: undefined = Foto unverändert, null = Foto entfernen, { full, thumb } = neues Foto
 */
export async function saveItem(data, image) {
  const now = Date.now();
  const prev = data.id ? state.items.find((i) => i.id === data.id) : null;
  const item = {
    onList: false,
    listChecked: false,
    thumb: null,
    imgV: 0,
    createdAt: now,
    ...prev,
    ...data,
    id: data.id || uid(),
    updatedAt: now,
  };
  normalizeListFlags(item, prev);

  const ops = [];
  if (image === null) {
    item.thumb = null;
    item.imgV = 0;
    ops.push({ store: 'images', del: item.id });
    forgetImage(item.id);
  } else if (image) {
    item.thumb = image.thumb;
    item.imgV = now;
    ops.push({ store: 'images', put: { id: item.id, full: image.full } });
  }
  ops.push({ store: 'items', put: item });
  await db.write(ops);
  replaceItem(item);
  return item;
}

// Wird ein Produkt wieder aufgefüllt (halb oder voll), verschwindet es von der Einkaufsliste.
function normalizeListFlags(item, prev) {
  if (prev && item.level > prev.level && !isLow(item)) {
    item.onList = false;
    item.listChecked = false;
  }
  if (!isLow(item) && !item.onList) item.listChecked = false;
}

async function patchItem(id, patch) {
  const prev = state.items.find((i) => i.id === id);
  if (!prev) return;
  const item = { ...prev, ...patch, updatedAt: Date.now() };
  normalizeListFlags(item, prev);
  await db.put('items', item);
  replaceItem(item);
}

export const setLevel = (id, level) => patchItem(id, { level });

export function toggleOnList(id) {
  const item = state.items.find((i) => i.id === id);
  return patchItem(id, { onList: !item.onList, listChecked: false });
}

export function toggleChecked(id) {
  const item = state.items.find((i) => i.id === id);
  return patchItem(id, { listChecked: !item.listChecked });
}

export async function deleteItem(id) {
  await db.write([
    { store: 'items', del: id },
    { store: 'images', del: id },
  ]);
  forgetImage(id);
  forgetImage(id + ':full');
  set({ items: state.items.filter((i) => i.id !== id) });
}

export async function loadFullImage(id) {
  const rec = await db.get('images', id);
  return rec ? rec.full : null;
}

// ---------- Einkaufsliste: freie Einträge ----------

export async function addExtra(name) {
  const extra = { id: uid(), name: name.trim(), checked: false, createdAt: Date.now() };
  await db.put('extras', extra);
  set({ extras: [...state.extras, extra] });
}

export async function toggleExtra(id) {
  const extra = state.extras.find((e) => e.id === id);
  const next = { ...extra, checked: !extra.checked };
  await db.put('extras', next);
  set({ extras: state.extras.map((e) => (e.id === id ? next : e)) });
}

export async function deleteExtra(id) {
  await db.del('extras', id);
  set({ extras: state.extras.filter((e) => e.id !== id) });
}

/**
 * Abgehakte Produkte werden wieder auf "voll" gesetzt, abgehakte freie Einträge gelöscht.
 * Gibt eine Funktion zum Rückgängigmachen zurück.
 */
export async function finishShopping() {
  const now = Date.now();
  const boughtItems = state.items.filter((i) => i.listChecked);
  const boughtExtras = state.extras.filter((e) => e.checked);
  const updated = boughtItems.map((i) => ({ ...i, level: 3, onList: false, listChecked: false, updatedAt: now }));

  await db.write([
    ...updated.map((i) => ({ store: 'items', put: i })),
    ...boughtExtras.map((e) => ({ store: 'extras', del: e.id })),
  ]);
  const map = new Map(updated.map((i) => [i.id, i]));
  set({
    items: state.items.map((i) => map.get(i.id) || i),
    extras: state.extras.filter((e) => !e.checked),
  });

  const count = boughtItems.length + boughtExtras.length;
  const undo = async () => {
    await db.write([
      ...boughtItems.map((i) => ({ store: 'items', put: i })),
      ...boughtExtras.map((e) => ({ store: 'extras', put: e })),
    ]);
    const restore = new Map(boughtItems.map((i) => [i.id, i]));
    set({
      items: state.items.map((i) => restore.get(i.id) || i),
      extras: [...state.extras, ...boughtExtras].sort((a, b) => a.createdAt - b.createdAt),
    });
  };
  return { count, undo };
}

// ---------- Orte ----------

export async function saveLocation(loc) {
  const next = { compartments: [], order: state.locations.length, ...loc, id: loc.id || uid() };
  // Produkte, deren Fach gelöscht wurde, behalten den Ort, aber verlieren das Fach.
  const compIds = new Set(next.compartments.map((c) => c.id));
  const orphaned = state.items
    .filter((i) => i.locationId === next.id && i.compartmentId && !compIds.has(i.compartmentId))
    .map((i) => ({ ...i, compartmentId: null }));

  await db.write([
    { store: 'locations', put: next },
    ...orphaned.map((i) => ({ store: 'items', put: i })),
  ]);
  const exists = state.locations.some((l) => l.id === next.id);
  const map = new Map(orphaned.map((i) => [i.id, i]));
  set({
    locations: exists ? state.locations.map((l) => (l.id === next.id ? next : l)) : [...state.locations, next],
    items: state.items.map((i) => map.get(i.id) || i),
  });
  return next;
}

export async function deleteLocation(id) {
  const affected = state.items
    .filter((i) => i.locationId === id)
    .map((i) => ({ ...i, locationId: null, compartmentId: null }));
  await db.write([{ store: 'locations', del: id }, ...affected.map((i) => ({ store: 'items', put: i }))]);
  const map = new Map(affected.map((i) => [i.id, i]));
  set({
    locations: state.locations.filter((l) => l.id !== id),
    items: state.items.map((i) => map.get(i.id) || i),
  });
}

// ---------- Kategorien ----------

export async function saveCategory(cat) {
  const next = { order: state.categories.length, ...cat, id: cat.id || uid() };
  await db.put('categories', next);
  const exists = state.categories.some((c) => c.id === next.id);
  set({ categories: exists ? state.categories.map((c) => (c.id === next.id ? next : c)) : [...state.categories, next] });
  return next;
}

export async function deleteCategory(id) {
  const affected = state.items.filter((i) => i.categoryId === id).map((i) => ({ ...i, categoryId: null }));
  await db.write([{ store: 'categories', del: id }, ...affected.map((i) => ({ store: 'items', put: i }))]);
  const map = new Map(affected.map((i) => [i.id, i]));
  set({
    categories: state.categories.filter((c) => c.id !== id),
    items: state.items.map((i) => map.get(i.id) || i),
  });
}

// ---------- Nachschlagen ----------

export const findLocation = (id) => state.locations.find((l) => l.id === id) || null;
export const findCategory = (id) => state.categories.find((c) => c.id === id) || null;

export function placeText(item) {
  const loc = findLocation(item.locationId);
  if (!loc) return '';
  const comp = loc.compartments.find((c) => c.id === item.compartmentId);
  return comp ? `${loc.name} · ${comp.name}` : loc.name;
}
