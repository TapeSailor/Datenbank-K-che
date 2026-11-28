import { html, useEffect, useRef, useState } from '../../vendor/preact-htm.js';
import { LEVELS, levelInfo, expiryStatus } from '../util.js';
import { imageUrl } from '../images.js';
import { findCategory, placeText } from '../store.js';
import { closeModal, dismissToast } from '../ui.js';
import { IconChevron, IconClock } from './icons.js';

// ---------- Fenster, das von unten hereinfährt ----------

export function Sheet({ title, left, right, children, closing, onClose, className = '' }) {
  return html`
    <div class=${'sheet-wrap' + (closing ? ' closing' : '')}>
      <div class="sheet-backdrop" onClick=${onClose}></div>
      <section class=${'sheet ' + className} role="dialog" aria-modal="true" aria-label=${title}>
        <header class="sheet-head">
          <div class="sheet-head-side">${left}</div>
          <h2 class="sheet-title">${title}</h2>
          <div class="sheet-head-side right">${right}</div>
        </header>
        <div class="sheet-body">${children}</div>
      </section>
    </div>
  `;
}

// ---------- Bestätigen / Eingabe ----------

export function Dialog({ id, closing, kind, title, message, value, placeholder, confirmLabel, destructive, resolve }) {
  const [text, setText] = useState(value || '');
  const input = useRef(null);
  useEffect(() => {
    if (kind === 'prompt') setTimeout(() => input.current && input.current.focus(), 60);
  }, []);

  const finish = (result) => {
    resolve(result);
    closeModal(id);
  };
  const ok = () => finish(kind === 'prompt' ? (text.trim() ? text.trim() : null) : true);
  const cancel = () => finish(kind === 'prompt' ? null : false);

  return html`
    <div class=${'dialog-wrap' + (closing ? ' closing' : '')}>
      <div class="sheet-backdrop" onClick=${cancel}></div>
      <div class="dialog" role="alertdialog" aria-modal="true" aria-label=${title}>
        <div class="dialog-content">
          <h3>${title}</h3>
          ${message && html`<p>${message}</p>`}
          ${kind === 'prompt' &&
          html`<form
            onSubmit=${(e) => {
              e.preventDefault();
              ok();
            }}
          >
            <input
              ref=${input}
              class="input"
              value=${text}
              placeholder=${placeholder}
              onInput=${(e) => setText(e.currentTarget.value)}
              enterkeyhint="done"
            />
          </form>`}
        </div>
        <div class="dialog-actions">
          <button class="dialog-btn" onClick=${cancel}>Abbrechen</button>
          <button class=${'dialog-btn strong' + (destructive ? ' danger' : '')} onClick=${ok}>${confirmLabel}</button>
        </div>
      </div>
    </div>
  `;
}

// ---------- Hinweis unten ----------

export function Toast({ toast }) {
  if (!toast) return null;
  return html`
    <div class="toast" key=${toast.id} role="status">
      <span>${toast.message}</span>
      ${toast.action &&
      html`<button
        class="toast-action"
        onClick=${() => {
          dismissToast();
          toast.action.fn();
        }}
      >
        ${toast.action.label}
      </button>`}
    </div>
  `;
}

// ---------- Füllstand ----------

export function Gauge({ level, size = 'sm' }) {
  const info = levelInfo(level);
  return html`<span class=${`gauge ${size} ${info.cls}`} aria-hidden="true">
    <i class=${level >= 1 ? 'on' : ''}></i><i class=${level >= 2 ? 'on' : ''}></i><i class=${level >= 3 ? 'on' : ''}></i>
  </span>`;
}

export function LevelBadge({ level }) {
  const info = levelInfo(level);
  return html`<span class=${'level-badge ' + info.cls}><${Gauge} level=${level} /> ${info.label}</span>`;
}

export function LevelPicker({ value, onChange }) {
  return html`
    <div class="level-picker" role="radiogroup" aria-label="Füllstand">
      ${LEVELS.map(
        (l) => html`
          <button
            type="button"
            role="radio"
            aria-checked=${value === l.value}
            class=${'level-option ' + l.cls + (value === l.value ? ' selected' : '')}
            onClick=${() => onChange(l.value)}
          >
            <${Gauge} level=${l.value} size="lg" />
            <span>${l.label}</span>
          </button>
        `,
      )}
    </div>
  `;
}

// ---------- Produktbild ----------

export function Thumb({ item, size = 52 }) {
  const url = item.thumb ? imageUrl(item.id, item.thumb) : null;
  const cat = findCategory(item.categoryId);
  return html`
    <span class="thumb" style=${`width:${size}px;height:${size}px`}>
      ${url
        ? html`<img src=${url} alt="" loading="lazy" />`
        : html`<span class="thumb-emoji" style=${`font-size:${Math.round(size * 0.5)}px`}>${cat ? cat.icon : '🫙'}</span>`}
    </span>
  `;
}

export function ExpiryBadge({ item, showOk = false }) {
  const s = expiryStatus(item.expiry);
  if (!s || (s.state === 'ok' && !showOk)) return null;
  return html`<span class=${'expiry ' + s.state}><${IconClock} size="13" /> ${s.text}</span>`;
}

// ---------- Listenzeile für ein Produkt ----------

export function ItemRow({ item, onOpen, showPlace = true, showCategory = false, sub: subOverride }) {
  const place = showPlace ? placeText(item) : '';
  const cat = showCategory ? findCategory(item.categoryId) : null;
  const sub =
    subOverride !== undefined
      ? subOverride && `📍 ${subOverride}`
      : [place && `📍 ${place}`, cat && `${cat.icon} ${cat.name}`].filter(Boolean).join('  ');
  return html`
    <button class="row item-row" onClick=${() => onOpen(item)}>
      <${Thumb} item=${item} />
      <span class="row-main">
        <span class="row-title">${item.name}</span>
        ${sub && html`<span class="row-sub">${sub}</span>`}
        <${ExpiryBadge} item=${item} />
      </span>
      <span class="row-end">
        <${LevelBadge} level=${item.level} />
      </span>
    </button>
  `;
}

export function NavRow({ icon, title, sub, onClick, end }) {
  return html`
    <button class="row nav-row" onClick=${onClick}>
      ${icon && html`<span class="row-icon">${icon}</span>`}
      <span class="row-main">
        <span class="row-title">${title}</span>
        ${sub && html`<span class="row-sub">${sub}</span>`}
      </span>
      ${end}
      <${IconChevron} class="chev" size="18" />
    </button>
  `;
}

export function EmptyState({ icon, title, text, children }) {
  return html`
    <div class="empty">
      <div class="empty-icon">${icon}</div>
      <h3>${title}</h3>
      ${text && html`<p>${text}</p>`}
      ${children}
    </div>
  `;
}

// ---------- Emoji-Auswahl ----------

export function EmojiPicker({ value, onChange, presets }) {
  return html`
    <div class="emoji-picker">
      ${presets.map(
        (e) =>
          html`<button
            type="button"
            class=${'emoji-option' + (value === e ? ' selected' : '')}
            onClick=${() => onChange(e)}
            aria-label=${e}
          >
            ${e}
          </button>`,
      )}
      <input
        class="input emoji-input"
        value=${presets.includes(value) ? '' : value}
        placeholder="Eigenes"
        maxlength="4"
        onInput=${(e) => e.currentTarget.value.trim() && onChange(e.currentTarget.value.trim())}
        aria-label="Eigenes Symbol"
      />
    </div>
  `;
}
