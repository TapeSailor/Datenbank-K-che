import { html, useMemo, useState } from '../../vendor/preact-htm.js';
import { useStore, findLocation, addExtra } from '../store.js';
import { norm, byName, isLow, isExpiring, daysUntil, lsGet, lsSet, plural, isStandalone } from '../util.js';
import { toast } from '../ui.js';
import { ItemRow, EmptyState } from './common.js';
import { IconSearch, IconX, IconPlus, IconClock } from './icons.js';
import { openItemForm, openItemDetail } from './items.js';
import { InstallHint } from './more.js';

function haystack(item, s) {
  const cat = s.categories.find((c) => c.id === item.categoryId);
  const loc = s.locations.find((l) => l.id === item.locationId);
  const comp = loc && loc.compartments.find((c) => c.id === item.compartmentId);
  return norm([item.name, item.note, cat && cat.name, loc && loc.name, comp && comp.name].filter(Boolean).join(' '));
}

export function InventoryView() {
  const s = useStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [groupBy, setGroupByState] = useState(lsGet('groupBy', 'category'));
  const [hintHidden, setHintHidden] = useState(() => isStandalone() || lsGet('installHintHidden', false));
  const setGroupBy = (g) => {
    setGroupByState(g);
    lsSet('groupBy', g);
  };

  const lowCount = s.items.filter(isLow).length;
  const expCount = s.items.filter(isExpiring).length;
  const expiredCount = s.items.filter((i) => daysUntil(i.expiry) !== null && daysUntil(i.expiry) < 0).length;
  const expiryText = [
    expiredCount && `${expiredCount} abgelaufen`,
    expCount - expiredCount && `${expCount - expiredCount} ${expCount - expiredCount === 1 ? 'läuft' : 'laufen'} bald ab`,
  ]
    .filter(Boolean)
    .join(' · ');
  const catCounts = useMemo(() => {
    const m = new Map();
    for (const i of s.items) m.set(i.categoryId, (m.get(i.categoryId) || 0) + 1);
    return m;
  }, [s.items]);

  // Wenn der gewählte Filter nichts mehr enthält, auf "Alle" zurückfallen
  let activeFilter = filter;
  if (filter === 'low' && !lowCount) activeFilter = 'all';
  else if (filter === 'expiring' && !expCount) activeFilter = 'all';
  else if (!['all', 'low', 'expiring'].includes(filter) && !catCounts.get(filter)) activeFilter = 'all';

  const q = norm(query);
  const words = q.split(/\s+/).filter(Boolean);
  const visible = s.items.filter((i) => {
    if (activeFilter === 'low' && !isLow(i)) return false;
    if (activeFilter === 'expiring' && !isExpiring(i)) return false;
    if (!['all', 'low', 'expiring'].includes(activeFilter) && i.categoryId !== activeFilter) return false;
    if (words.length) {
      const hay = haystack(i, s);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  const groups = useMemo(() => {
    const out = [];
    if (groupBy === 'location') {
      for (const loc of [...s.locations, null]) {
        const order = new Map((loc ? loc.compartments : []).map((c, idx) => [c.id, idx]));
        const items = visible
          .filter((i) => (loc ? i.locationId === loc.id : !findLocation(i.locationId)))
          .sort((a, b) => (order.get(a.compartmentId) ?? 999) - (order.get(b.compartmentId) ?? 999) || byName(a, b));
        if (items.length)
          out.push({
            key: loc ? loc.id : 'none',
            title: loc ? `${loc.icon} ${loc.name}` : 'Ohne Ort',
            items,
            sub: (i) => {
              const comp = loc && loc.compartments.find((c) => c.id === i.compartmentId);
              return comp ? comp.name : '';
            },
          });
      }
    } else {
      const known = new Set(s.categories.map((c) => c.id));
      for (const cat of [...s.categories, null]) {
        const items = visible
          .filter((i) => (cat ? i.categoryId === cat.id : !known.has(i.categoryId)))
          .sort(byName);
        if (items.length) out.push({ key: cat ? cat.id : 'none', title: cat ? `${cat.icon} ${cat.name}` : 'Ohne Kategorie', items });
      }
    }
    return out;
  }, [visible, groupBy, s.locations, s.categories]);

  const chip = (key, label, count) => html`
    <button class=${'chip' + (activeFilter === key ? ' active' : '')} onClick=${() => setFilter(key)}>
      ${label}${count != null && html`<span class="chip-count">${count}</span>`}
    </button>
  `;

  const addToList = async () => {
    await addExtra(query.trim());
    toast(`„${query.trim()}“ steht jetzt auf der Einkaufsliste`);
    setQuery('');
  };

  return html`
    <div class="view-inner">
      <header class="large-head">
        <h1>Vorrat</h1>
        <span class="head-sub">${plural(s.items.length, 'Produkt', 'Produkte')}</span>
      </header>

      ${!hintHidden &&
      html`<${InstallHint}
        onClose=${() => {
          setHintHidden(true);
          lsSet('installHintHidden', true);
        }}
      />`}

      <div class="search-bar">
        <label class="search">
          <${IconSearch} size="18" />
          <input
            type="search"
            placeholder="Suchen, z. B. Zimt"
            value=${query}
            onInput=${(e) => setQuery(e.currentTarget.value)}
            enterkeyhint="search"
            autocomplete="off"
            aria-label="Produkte durchsuchen"
          />
          ${query &&
          html`<button class="search-clear" onClick=${() => setQuery('')} aria-label="Suche löschen"><${IconX} size="16" /></button>`}
        </label>
      </div>

      ${s.items.length > 0 &&
      html`
        <div class="chips" role="toolbar" aria-label="Filter">
          ${chip('all', 'Alle', s.items.length)} ${lowCount > 0 && chip('low', '🛒 Niedrig', lowCount)}
          ${expCount > 0 && chip('expiring', '⏰ Läuft ab', expCount)}
          ${s.categories.filter((c) => catCounts.get(c.id)).map((c) => chip(c.id, `${c.icon} ${c.name}`, catCounts.get(c.id)))}
        </div>

        ${expCount > 0 &&
        activeFilter === 'all' &&
        !q &&
        html`<button class="banner warn" onClick=${() => setFilter('expiring')}>
          <${IconClock} size="20" />
          <span>Haltbarkeit: ${expiryText}</span>
        </button>`}

        <div class="segmented" role="tablist" aria-label="Sortierung">
          <button role="tab" aria-selected=${groupBy === 'category'} class=${groupBy === 'category' ? 'active' : ''} onClick=${() => setGroupBy('category')}>
            Nach Kategorie
          </button>
          <button role="tab" aria-selected=${groupBy === 'location'} class=${groupBy === 'location' ? 'active' : ''} onClick=${() => setGroupBy('location')}>
            Nach Ort
          </button>
        </div>
      `}

      ${groups.map(
        (g) => html`
          <section class="list-section" key=${g.key}>
            <h3 class="section-title">${g.title}<span class="section-count">${g.items.length}</span></h3>
            <div class="group list">
              ${g.items.map(
                (i) =>
                  html`<${ItemRow}
                    key=${i.id}
                    item=${i}
                    onOpen=${openItemDetail}
                    sub=${g.sub ? g.sub(i) : undefined}
                    showPlace=${!g.sub}
                  />`,
              )}
            </div>
          </section>
        `,
      )}

      ${s.items.length === 0 &&
      html`<${EmptyState}
        icon="🫙"
        title="Deine Küche ist noch leer"
        text="Lege dein erstes Produkt an, mit Foto, Füllstand und dem Ort, wo es steht."
      >
        <button class="btn primary" onClick=${() => openItemForm()}><${IconPlus} size="18" /> Erstes Produkt anlegen</button>
      <//>`}

      ${s.items.length > 0 &&
      visible.length === 0 &&
      html`<${EmptyState}
        icon="🔍"
        title=${q ? `Nichts gefunden für „${query.trim()}“` : 'Keine Treffer'}
        text=${q ? 'Das hast du anscheinend nicht in der Küche.' : ''}
      >
        ${q &&
        html`<div class="empty-actions">
          <button class="btn primary" onClick=${addToList}>🛒 Auf die Einkaufsliste</button>
          <button class="btn secondary" onClick=${() => openItemForm(null, { name: query.trim() })}>Als Produkt anlegen</button>
          ${activeFilter !== 'all' && html`<button class="btn plain" onClick=${() => setFilter('all')}>In allen Kategorien suchen</button>`}
        </div>`}
      <//>`}

      <button class="fab" onClick=${() => openItemForm()} aria-label="Produkt hinzufügen"><${IconPlus} size="28" /></button>
    </div>
  `;
}
