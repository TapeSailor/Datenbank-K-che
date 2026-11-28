import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { useStore, saveCategory, deleteCategory } from '../store.js';
import { isLow, isExpiring, onShoppingList, formatBytes, plural, isStandalone } from '../util.js';
import { openModal, closeModal, confirmDialog, toast } from '../ui.js';
import { Sheet, NavRow, EmojiPicker } from './common.js';
import { IconPlus, IconTrash, IconShare } from './icons.js';

const CATEGORY_ICONS = ['🌶️', '🌿', '🫒', '🥫', '🍝', '🧁', '🧀', '🥩', '🥕', '🍯', '🍫', '🥤', '📦', '🍞', '🥚', '🐟', '🍚', '☕', '🍵', '🥜', '🫘', '🧂', '🍷', '🧴'];

export const APP_VERSION = '1.0.0';

export function InstallHint({ onClose }) {
  return html`
    <div class="install-hint">
      <div class="install-hint-head">
        <strong>Als App installieren</strong>
        ${onClose && html`<button class="link-btn small" onClick=${onClose}>Ausblenden</button>`}
      </div>
      <p>
        Tippe in Safari unten auf <span class="kbd"><${IconShare} size="15" /> Teilen</span> und dann auf
        <span class="kbd">Zum Home-Bildschirm</span>. Danach startest du die Küche wie eine normale App, auch offline.
      </p>
      <p class="muted">Wichtig: Trage deine Produkte erst in der installierten App ein. Safari und die App haben getrennte Speicher.</p>
    </div>
  `;
}

export function MoreView() {
  const s = useStore();
  const [storage, setStorage] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
        const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
        setStorage({ usage: est ? est.usage : null, persisted });
      } catch {
        setStorage({ usage: null, persisted: null });
      }
    })();
  }, [s.items]);

  const catCount = (id) => s.items.filter((i) => i.categoryId === id).length;

  return html`
    <div class="view-inner">
      <header class="large-head">
        <h1>Mehr</h1>
      </header>

      ${!isStandalone() && html`<${InstallHint} />`}

      <h4 class="group-title">Überblick</h4>
      <div class="group stats">
        <div class="stat"><span class="stat-num">${s.items.length}</span><span class="stat-label">Produkte</span></div>
        <div class="stat"><span class="stat-num">${s.items.filter(isLow).length}</span><span class="stat-label">fast leer / leer</span></div>
        <div class="stat"><span class="stat-num">${s.items.filter(isExpiring).length}</span><span class="stat-label">laufen ab</span></div>
        <div class="stat">
          <span class="stat-num">${s.items.filter(onShoppingList).length + s.extras.length}</span><span class="stat-label">auf der Liste</span>
        </div>
      </div>

      <h4 class="group-title">Kategorien</h4>
      <div class="group list">
        ${s.categories.map(
          (c) => html`<${NavRow}
            key=${c.id}
            icon=${c.icon}
            title=${c.name}
            sub=${plural(catCount(c.id), 'Produkt', 'Produkte')}
            onClick=${() => openModal(CategoryEditSheet, { category: c })}
          />`,
        )}
        <button class="row add-row" onClick=${() => openModal(CategoryEditSheet, {})}><${IconPlus} size="18" /> Kategorie hinzufügen</button>
      </div>

      <h4 class="group-title">Speicher</h4>
      <div class="group">
        <div class="info-row"><span class="info-text">Daten & Fotos auf diesem Gerät</span><span class="muted">${storage ? formatBytes(storage.usage) : '…'}</span></div>
        <div class="info-row">
          <span class="info-text">Dauerhaft gespeichert</span>
          <span class="muted">${storage ? (storage.persisted ? 'Ja' : storage.persisted === false ? 'Nein' : 'Unbekannt') : '…'}</span>
        </div>
      </div>
      <p class="footnote">
        Alle Daten bleiben nur auf deinem iPhone. Es gibt kein Konto und keine Cloud. Wenn du die App vom Home-Bildschirm löschst,
        werden auch die Daten gelöscht.
      </p>
      <p class="footnote center">Küche · Version ${APP_VERSION}</p>
    </div>
  `;
}

function CategoryEditSheet({ id, closing, category }) {
  const s = useStore();
  const isNew = !category;
  const [name, setName] = useState(category?.name || '');
  const [icon, setIcon] = useState(category?.icon || '📦');

  const save = async () => {
    if (!name.trim()) return;
    await saveCategory({ ...(category || {}), name: name.trim(), icon });
    closeModal(id);
  };

  const remove = async () => {
    const used = s.items.filter((i) => i.categoryId === category.id).length;
    const ok = await confirmDialog({
      title: `„${category.name}“ löschen?`,
      message: used ? `${plural(used, 'Produkt bleibt', 'Produkte bleiben')} erhalten, aber ohne Kategorie.` : '',
      confirmLabel: 'Löschen',
      destructive: true,
    });
    if (!ok) return;
    await deleteCategory(category.id);
    closeModal(id);
    toast(`„${category.name}“ gelöscht`);
  };

  return html`
    <${Sheet}
      title=${isNew ? 'Neue Kategorie' : 'Kategorie bearbeiten'}
      closing=${closing}
      onClose=${() => closeModal(id)}
      left=${html`<button class="link-btn" onClick=${() => closeModal(id)}>Abbrechen</button>`}
      right=${html`<button class="link-btn strong" disabled=${!name.trim()} onClick=${save}>Sichern</button>`}
    >
      <div class="form">
        <div class="group">
          <label class="field">
            <span class="field-label">Name</span>
            <input class="input" value=${name} placeholder="z. B. Tee" onInput=${(e) => setName(e.currentTarget.value)} />
          </label>
        </div>
        <h4 class="group-title">Symbol</h4>
        <${EmojiPicker} value=${icon} onChange=${setIcon} presets=${CATEGORY_ICONS} />
        <div class="form-actions">
          <button class="btn primary" disabled=${!name.trim()} onClick=${save}>Speichern</button>
          ${!isNew && html`<button class="btn danger-outline" onClick=${remove}><${IconTrash} size="18" /> Kategorie löschen</button>`}
        </div>
      </div>
    <//>
  `;
}
