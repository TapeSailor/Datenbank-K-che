import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { useStore, saveLocation, deleteLocation } from '../store.js';
import { byName, plural, uid } from '../util.js';
import { openModal, closeModal, confirmDialog, toast } from '../ui.js';
import { Sheet, ItemRow, NavRow, EmptyState, EmojiPicker } from './common.js';
import { IconPlus, IconTrash, IconArrowUp, IconArrowDown } from './icons.js';
import { openItemDetail, openItemForm } from './items.js';

const LOCATION_ICONS = ['🧊', '❄️', '🗄️', '🫙', '🚪', '🧺', '📦', '🍷', '🥖', '🍎', '🧂', '🏠'];

export function LocationsView() {
  const s = useStore();
  const homeless = s.items.filter((i) => !s.locations.some((l) => l.id === i.locationId));

  return html`
    <div class="view-inner">
      <header class="large-head">
        <h1>Orte</h1>
        <span class="head-sub">Wo steht was in deiner Küche?</span>
      </header>

      <div class="group list">
        ${s.locations.map((loc) => {
          const count = s.items.filter((i) => i.locationId === loc.id).length;
          return html`<${NavRow}
            key=${loc.id}
            icon=${loc.icon}
            title=${loc.name}
            sub=${`${plural(count, 'Produkt', 'Produkte')} · ${plural(loc.compartments.length, 'Fach', 'Fächer')}`}
            onClick=${() => openModal(LocationSheet, { locationId: loc.id })}
          />`;
        })}
        ${homeless.length > 0 &&
        html`<${NavRow}
          icon="❔"
          title="Ohne Ort"
          sub=${plural(homeless.length, 'Produkt', 'Produkte')}
          onClick=${() => openModal(LocationSheet, { locationId: null })}
        />`}
      </div>

      <button class="btn secondary block" onClick=${() => openModal(LocationEditSheet, {})}>
        <${IconPlus} size="18" /> Ort hinzufügen
      </button>
    </div>
  `;
}

// Inhalt eines Orts, gruppiert nach Fächern
export function LocationSheet({ id, closing, locationId }) {
  const s = useStore();
  const loc = s.locations.find((l) => l.id === locationId) || null;
  const gone = !!locationId && !loc;
  useEffect(() => {
    if (gone) closeModal(id);
  }, [gone]);
  if (gone) return null;

  const items = loc
    ? s.items.filter((i) => i.locationId === loc.id)
    : s.items.filter((i) => !s.locations.some((l) => l.id === i.locationId));

  const sections = [];
  if (loc) {
    for (const comp of loc.compartments) {
      sections.push({ key: comp.id, title: comp.name, items: items.filter((i) => i.compartmentId === comp.id).sort(byName), comp });
    }
    const loose = items.filter((i) => !loc.compartments.some((c) => c.id === i.compartmentId)).sort(byName);
    if (loose.length) sections.push({ key: 'loose', title: 'Ohne Fach', items: loose });
  } else {
    sections.push({ key: 'all', title: 'Produkte ohne Ort', items: [...items].sort(byName) });
  }

  return html`
    <${Sheet}
      title=${loc ? `${loc.icon} ${loc.name}` : 'Ohne Ort'}
      closing=${closing}
      onClose=${() => closeModal(id)}
      left=${loc && html`<button class="link-btn" onClick=${() => openModal(LocationEditSheet, { location: loc })}>Bearbeiten</button>`}
      right=${html`<button class="link-btn strong" onClick=${() => closeModal(id)}>Fertig</button>`}
    >
      ${sections.map(
        (sec) => html`
          <section class="list-section" key=${sec.key}>
            <h3 class="section-title">${sec.title}<span class="section-count">${sec.items.length}</span></h3>
            ${sec.items.length > 0
              ? html`<div class="group list">
                  ${sec.items.map((i) => html`<${ItemRow} key=${i.id} item=${i} onOpen=${openItemDetail} showPlace=${false} showCategory=${true} />`)}
                </div>`
              : html`<button
                  class="empty-slot"
                  onClick=${() => openItemForm(null, { locationId: loc.id, compartmentId: sec.comp ? sec.comp.id : null })}
                >
                  Leer – Produkt hier anlegen
                </button>`}
          </section>
        `,
      )}
      ${loc &&
      html`<button class="btn secondary block" onClick=${() => openItemForm(null, { locationId: loc.id })}>
        <${IconPlus} size="18" /> Produkt in ${loc.name} anlegen
      </button>`}
      ${!loc && items.length === 0 && html`<${EmptyState} icon="✅" title="Alles hat seinen Platz" />`}
    <//>
  `;
}

// Ort anlegen / bearbeiten
function LocationEditSheet({ id, closing, location }) {
  const s = useStore();
  const isNew = !location;
  const [name, setName] = useState(location?.name || '');
  const [icon, setIcon] = useState(location?.icon || '📦');
  const [comps, setComps] = useState(location ? location.compartments.map((c) => ({ ...c })) : []);

  const setComp = (idx, patch) => setComps(comps.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  const move = (idx, dir) => {
    const next = [...comps];
    const [c] = next.splice(idx, 1);
    next.splice(idx + dir, 0, c);
    setComps(next);
  };

  const removeComp = async (idx) => {
    const c = comps[idx];
    const used = location ? s.items.filter((i) => i.locationId === location.id && i.compartmentId === c.id).length : 0;
    if (
      used &&
      !(await confirmDialog({
        title: `Fach „${c.name || 'ohne Namen'}“ löschen?`,
        message: `${plural(used, 'Produkt bleibt', 'Produkte bleiben')} im Ort, aber ohne Fach.`,
        confirmLabel: 'Löschen',
        destructive: true,
      }))
    )
      return;
    setComps(comps.filter((_, i) => i !== idx));
  };

  const save = async () => {
    if (!name.trim()) return;
    const compartments = comps.filter((c) => c.name.trim()).map((c) => ({ id: c.id, name: c.name.trim() }));
    await saveLocation({ ...(location || {}), name: name.trim(), icon, compartments });
    closeModal(id);
  };

  const remove = async () => {
    const used = s.items.filter((i) => i.locationId === location.id).length;
    const ok = await confirmDialog({
      title: `„${location.name}“ löschen?`,
      message: used ? `${plural(used, 'Produkt bleibt', 'Produkte bleiben')} erhalten, aber ohne Ort.` : '',
      confirmLabel: 'Löschen',
      destructive: true,
    });
    if (!ok) return;
    await deleteLocation(location.id);
    closeModal(id);
    toast(`„${location.name}“ gelöscht`);
  };

  return html`
    <${Sheet}
      title=${isNew ? 'Neuer Ort' : 'Ort bearbeiten'}
      closing=${closing}
      onClose=${() => closeModal(id)}
      left=${html`<button class="link-btn" onClick=${() => closeModal(id)}>Abbrechen</button>`}
      right=${html`<button class="link-btn strong" disabled=${!name.trim()} onClick=${save}>Sichern</button>`}
    >
      <div class="form">
        <div class="group">
          <label class="field">
            <span class="field-label">Name</span>
            <input class="input" value=${name} placeholder="z. B. Speisekammer" onInput=${(e) => setName(e.currentTarget.value)} />
          </label>
        </div>

        <h4 class="group-title">Symbol</h4>
        <${EmojiPicker} value=${icon} onChange=${setIcon} presets=${LOCATION_ICONS} />

        <h4 class="group-title">Fächer</h4>
        <div class="group">
          ${comps.length === 0 && html`<p class="group-empty">Noch keine Fächer. Fächer sind optional, z. B. „Oberes Fach“ oder „Tür“.</p>`}
          ${comps.map(
            (c, idx) => html`
              <div class="comp-row" key=${c.id}>
                <input class="input" value=${c.name} placeholder="Name des Fachs" onInput=${(e) => setComp(idx, { name: e.currentTarget.value })} />
                <button class="icon-btn subtle" disabled=${idx === 0} onClick=${() => move(idx, -1)} aria-label="Nach oben"><${IconArrowUp} size="18" /></button>
                <button class="icon-btn subtle" disabled=${idx === comps.length - 1} onClick=${() => move(idx, 1)} aria-label="Nach unten"><${IconArrowDown} size="18" /></button>
                <button class="icon-btn danger" onClick=${() => removeComp(idx)} aria-label="Fach löschen"><${IconTrash} size="18" /></button>
              </div>
            `,
          )}
          <button class="row add-row" onClick=${() => setComps([...comps, { id: uid(), name: '' }])}>
            <${IconPlus} size="18" /> Fach hinzufügen
          </button>
        </div>

        <div class="form-actions">
          <button class="btn primary" disabled=${!name.trim()} onClick=${save}>Speichern</button>
          ${!isNew && html`<button class="btn danger-outline" onClick=${remove}><${IconTrash} size="18" /> Ort löschen</button>`}
        </div>
      </div>
    <//>
  `;
}
