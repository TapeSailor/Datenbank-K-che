import { html, useEffect, useMemo, useRef, useState } from '../../vendor/preact-htm.js';
import {
  useStore,
  saveItem,
  deleteItem,
  setLevel,
  toggleOnList,
  loadFullImage,
  findCategory,
  findLocation,
  saveLocation,
  saveCategory,
  placeText,
} from '../store.js';
import { processImage, imageUrl, forgetImage } from '../images.js';
import { openModal, closeModal, toast, confirmDialog, promptDialog } from '../ui.js';
import { norm, isLow, levelInfo, lsGet, lsSet, uid } from '../util.js';
import { Sheet, LevelPicker, ExpiryBadge } from './common.js';
import { IconCamera, IconTrash, IconCart, IconChevron } from './icons.js';
import { LocationSheet } from './locations.js';

const NEW = '__new';

// ======================================================================
// Produkt anlegen / bearbeiten
// ======================================================================

export function openItemForm(item = null, preset = {}) {
  openModal(ItemForm, { item, preset });
}

function ItemForm({ id, closing, item, preset }) {
  const s = useStore();
  const isNew = !item;
  const last = lsGet('lastPlace', {});

  const initial = useMemo(
    () => ({
      name: item?.name ?? preset.name ?? '',
      level: item?.level ?? 3,
      locationId: item?.locationId ?? preset.locationId ?? last.locationId ?? null,
      compartmentId: item?.compartmentId ?? preset.compartmentId ?? (preset.locationId ? null : last.compartmentId) ?? null,
      categoryId: item?.categoryId ?? preset.categoryId ?? last.categoryId ?? null,
      expiry: item?.expiry ?? '',
      note: item?.note ?? '',
    }),
    [],
  );

  const [f, setF] = useState(initial);
  // undefined = unverändert, null = entfernt, { full, thumb } = neu
  const [photo, setPhoto] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [fullUrl, setFullUrl] = useState(null);
  const fileInput = useRef(null);
  const nameInput = useRef(null);

  const update = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const location = s.locations.find((l) => l.id === f.locationId) || null;
  // Falls Ort, Fach oder Kategorie inzwischen gelöscht wurden, nicht mehr darauf verweisen
  const locationId = location ? location.id : null;
  const compartmentId =
    location && location.compartments.some((c) => c.id === f.compartmentId) ? f.compartmentId : null;
  const categoryId = s.categories.some((c) => c.id === f.categoryId) ? f.categoryId : null;

  useEffect(() => {
    if (isNew) setTimeout(() => nameInput.current && nameInput.current.focus(), 350);
    if (item?.imgV) {
      loadFullImage(item.id).then((buf) => buf && setFullUrl(imageUrl(item.id + ':full', buf)));
    }
    return () => forgetImage('preview:' + id);
  }, []);

  const dirty = JSON.stringify(f) !== JSON.stringify(initial) || photo !== undefined;

  const cancel = async () => {
    if (dirty && !(await confirmDialog({ title: 'Änderungen verwerfen?', confirmLabel: 'Verwerfen', destructive: true })))
      return;
    closeModal(id);
  };

  const pickPhoto = async (e) => {
    const file = e.currentTarget.files && e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (!file) return;
    setBusy(true);
    try {
      setPhoto(await processImage(file));
    } catch (err) {
      toast(err.message || 'Foto konnte nicht geladen werden');
    } finally {
      setBusy(false);
    }
  };

  let previewUrl = null;
  if (photo) previewUrl = imageUrl('preview:' + id, photo.full);
  else if (photo === undefined && item?.thumb) previewUrl = fullUrl || imageUrl(item.id, item.thumb);

  const duplicates = useMemo(() => {
    if (!isNew) return [];
    const q = norm(f.name);
    if (q.length < 2) return [];
    return s.items.filter((i) => norm(i.name).includes(q) || q.includes(norm(i.name))).slice(0, 3);
  }, [f.name, s.items]);

  const save = async (andNext = false) => {
    if (!f.name.trim() || busy) return;
    setBusy(true);
    try {
      const data = {
        ...(item ? { id: item.id } : {}),
        ...f,
        locationId,
        compartmentId,
        categoryId,
        name: f.name.trim(),
        note: f.note.trim(),
        expiry: f.expiry || null,
      };
      await saveItem(data, photo);
      lsSet('lastPlace', { locationId, compartmentId, categoryId });
      if (andNext) {
        toast(`„${data.name}“ gespeichert`);
        setF({ ...f, name: '', expiry: '', note: '', level: 3 });
        setPhoto(undefined);
        forgetImage('preview:' + id);
        nameInput.current && nameInput.current.focus();
      } else {
        closeModal(id);
      }
    } catch (err) {
      toast('Speichern fehlgeschlagen: ' + (err.message || err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirmDialog({
      title: `„${item.name}“ löschen?`,
      message: 'Das Produkt und sein Foto werden entfernt.',
      confirmLabel: 'Löschen',
      destructive: true,
    });
    if (!ok) return;
    await deleteItem(item.id);
    closeModal(id);
    toast(`„${item.name}“ gelöscht`);
  };

  // --- Auswahlfelder mit "Neu anlegen …" ---

  const onLocation = async (e) => {
    const v = e.currentTarget.value;
    if (v !== NEW) return update({ locationId: v || null, compartmentId: null });
    const name = await promptDialog({ title: 'Neuer Ort', placeholder: 'z. B. Speisekammer', confirmLabel: 'Anlegen' });
    if (!name) return (e.target.value = locationId || '');
    const loc = await saveLocation({ name, icon: '📦', compartments: [] });
    update({ locationId: loc.id, compartmentId: null });
  };

  const onCompartment = async (e) => {
    const v = e.currentTarget.value;
    if (v !== NEW) return update({ compartmentId: v || null });
    const name = await promptDialog({
      title: `Neues Fach in „${location.name}“`,
      placeholder: 'z. B. Oberes Fach',
      confirmLabel: 'Anlegen',
    });
    if (!name) return (e.target.value = compartmentId || '');
    const comp = { id: uid(), name };
    await saveLocation({ ...location, compartments: [...location.compartments, comp] });
    update({ compartmentId: comp.id });
  };

  const onCategory = async (e) => {
    const v = e.currentTarget.value;
    if (v !== NEW) return update({ categoryId: v || null });
    const name = await promptDialog({ title: 'Neue Kategorie', placeholder: 'z. B. Tee', confirmLabel: 'Anlegen' });
    if (!name) return (e.target.value = categoryId || '');
    const cat = await saveCategory({ name, icon: '📦' });
    update({ categoryId: cat.id });
  };

  const category = findCategory(categoryId);

  return html`
    <${Sheet}
      title=${isNew ? 'Neues Produkt' : 'Bearbeiten'}
      closing=${closing}
      onClose=${cancel}
      left=${html`<button class="link-btn" onClick=${cancel}>Abbrechen</button>`}
      right=${html`<button class="link-btn strong" disabled=${!f.name.trim() || busy} onClick=${() => save()}>
        Sichern
      </button>`}
    >
      <form
        class="form"
        onSubmit=${(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div class="photo-field">
          <button type="button" class="photo-box" onClick=${() => fileInput.current.click()} aria-label="Foto aufnehmen oder auswählen">
            ${previewUrl
              ? html`<img src=${previewUrl} alt="Produktfoto" />`
              : html`<span class="photo-placeholder">
                  <span class="photo-emoji">${category ? category.icon : '🫙'}</span>
                  <span class="photo-hint"><${IconCamera} size="18" /> Foto hinzufügen</span>
                </span>`}
            ${busy && html`<span class="photo-busy"><span class="spinner"></span></span>`}
          </button>
          ${previewUrl &&
          html`<div class="photo-actions">
            <button type="button" class="pill-btn" onClick=${() => fileInput.current.click()}>
              <${IconCamera} size="16" /> Neues Foto
            </button>
            <button type="button" class="pill-btn danger" onClick=${() => setPhoto(null)}>
              <${IconTrash} size="16" /> Entfernen
            </button>
          </div>`}
          <input ref=${fileInput} type="file" accept="image/*" hidden onChange=${pickPhoto} data-testid="photo-input" />
        </div>

        <div class="group">
          <label class="field">
            <span class="field-label">Name</span>
            <input
              ref=${nameInput}
              class="input"
              name="name"
              value=${f.name}
              placeholder="z. B. Paprika edelsüß"
              autocomplete="off"
              autocapitalize="sentences"
              enterkeyhint="done"
              onInput=${(e) => update({ name: e.currentTarget.value })}
            />
          </label>
        </div>
        ${duplicates.length > 0 &&
        html`<div class="hint">
          Schon vorhanden:
          ${duplicates.map(
            (d, i) =>
              html`${i > 0 ? ', ' : ' '}<strong>${d.name}</strong> (${levelInfo(d.level).label}${placeText(d)
                  ? ', ' + placeText(d)
                  : ''})`,
          )}
        </div>`}

        <h4 class="group-title">Füllstand</h4>
        <${LevelPicker} value=${f.level} onChange=${(level) => update({ level })} />

        <h4 class="group-title">Wo steht es?</h4>
        <div class="group">
          <label class="field select-field">
            <span class="field-label">Ort</span>
            <select class="select" name="location" value=${locationId || ''} onChange=${onLocation}>
              <option value="">Kein Ort</option>
              ${s.locations.map((l) => html`<option value=${l.id}>${l.icon} ${l.name}</option>`)}
              <option value=${NEW}>＋ Neuer Ort …</option>
            </select>
          </label>
          ${location &&
          html`<label class="field select-field">
            <span class="field-label">Fach</span>
            <select class="select" name="compartment" value=${compartmentId || ''} onChange=${onCompartment}>
              <option value="">Kein Fach</option>
              ${location.compartments.map((c) => html`<option value=${c.id}>${c.name}</option>`)}
              <option value=${NEW}>＋ Neues Fach …</option>
            </select>
          </label>`}
        </div>

        <h4 class="group-title">Details</h4>
        <div class="group">
          <label class="field select-field">
            <span class="field-label">Kategorie</span>
            <select class="select" name="category" value=${categoryId || ''} onChange=${onCategory}>
              <option value="">Keine</option>
              ${s.categories.map((c) => html`<option value=${c.id}>${c.icon} ${c.name}</option>`)}
              <option value=${NEW}>＋ Neue Kategorie …</option>
            </select>
          </label>
          <label class="field">
            <span class="field-label">Haltbar bis</span>
            <span class="date-wrap">
              <input
                class="input date"
                type="date"
                name="expiry"
                value=${f.expiry}
                onInput=${(e) => update({ expiry: e.currentTarget.value })}
                onChange=${(e) => update({ expiry: e.currentTarget.value })}
              />
              ${f.expiry &&
              html`<button type="button" class="clear-btn" onClick=${() => update({ expiry: '' })} aria-label="Datum entfernen">
                ×
              </button>`}
            </span>
          </label>
          <label class="field stacked">
            <span class="field-label">Notiz</span>
            <textarea
              class="input textarea"
              name="note"
              rows="2"
              value=${f.note}
              placeholder="z. B. Marke, Sorte, Nachfüllpack …"
              onInput=${(e) => update({ note: e.currentTarget.value })}
            ></textarea>
          </label>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn primary" disabled=${!f.name.trim() || busy}>Speichern</button>
          ${isNew &&
          html`<button type="button" class="btn secondary" disabled=${!f.name.trim() || busy} onClick=${() => save(true)}>
            Speichern & nächstes Produkt
          </button>`}
          ${!isNew &&
          html`<button type="button" class="btn danger-outline" onClick=${remove}>
            <${IconTrash} size="18" /> Produkt löschen
          </button>`}
        </div>
      </form>
    <//>
  `;
}

// ======================================================================
// Detailansicht
// ======================================================================

export function openItemDetail(item) {
  openModal(ItemDetail, { itemId: item.id });
}

function ItemDetail({ id, closing, itemId }) {
  const s = useStore();
  const item = s.items.find((i) => i.id === itemId);
  const [fullUrl, setFullUrl] = useState(null);

  useEffect(() => {
    if (!item) closeModal(id);
  }, [!item]);

  const imgV = item?.imgV;
  useEffect(() => {
    setFullUrl(null);
    if (imgV) loadFullImage(itemId).then((buf) => buf && setFullUrl(imageUrl(itemId + ':full', buf)));
  }, [imgV]);

  if (!item) return null;

  const cat = findCategory(item.categoryId);
  const loc = findLocation(item.locationId);
  const comp = loc && loc.compartments.find((c) => c.id === item.compartmentId);
  const low = isLow(item);
  const imgSrc = fullUrl || (item.thumb ? imageUrl(item.id, item.thumb) : null);

  return html`
    <${Sheet}
      title=${item.name}
      closing=${closing}
      onClose=${() => closeModal(id)}
      left=${html`<button class="link-btn" onClick=${() => openItemForm(item)}>Bearbeiten</button>`}
      right=${html`<button class="link-btn strong" onClick=${() => closeModal(id)}>Fertig</button>`}
    >
      <div class="detail">
        <div class="detail-photo">
          ${imgSrc
            ? html`<img src=${imgSrc} alt=${item.name} />`
            : html`<button class="detail-photo-empty" onClick=${() => openItemForm(item)}>
                <span class="photo-emoji">${cat ? cat.icon : '🫙'}</span>
                <span class="photo-hint"><${IconCamera} size="18" /> Foto hinzufügen</span>
              </button>`}
        </div>

        <div class="detail-head">
          <h1>${item.name}</h1>
          ${cat && html`<span class="chip static">${cat.icon} ${cat.name}</span>`}
        </div>

        <button class="where-card" disabled=${!loc} onClick=${() => loc && openModal(LocationSheet, { locationId: loc.id })}>
          <span class="where-icon">${loc ? loc.icon : '❔'}</span>
          <span class="where-text">
            <span class="where-label">Wo steht es?</span>
            <span class="where-place">
              ${loc ? html`${loc.name}${comp && html` <span class="where-arrow">→</span> ${comp.name}`}` : 'Kein Ort angegeben'}
            </span>
          </span>
          ${loc && html`<${IconChevron} class="chev" size="18" />`}
        </button>

        <h4 class="group-title">Füllstand</h4>
        <${LevelPicker} value=${item.level} onChange=${(lvl) => setLevel(item.id, lvl)} />

        <div class="group detail-info">
          <div class="info-row">
            <${IconCart} size="20" />
            <span class="info-text">
              ${low
                ? 'Steht automatisch auf der Einkaufsliste.'
                : item.onList
                  ? 'Steht auf der Einkaufsliste.'
                  : 'Nicht auf der Einkaufsliste.'}
            </span>
            ${!low &&
            html`<button class="pill-btn" onClick=${() => toggleOnList(item.id)}>
              ${item.onList ? 'Entfernen' : 'Hinzufügen'}
            </button>`}
          </div>
          ${item.expiry &&
          html`<div class="info-row">
            <span class="info-text"><${ExpiryBadge} item=${item} showOk=${true} /></span>
          </div>`}
          ${item.note && html`<div class="info-row note">${item.note}</div>`}
        </div>
      </div>
    <//>
  `;
}
