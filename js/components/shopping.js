import { html, useState } from '../../vendor/preact-htm.js';
import { useStore, toggleChecked, toggleExtra, addExtra, deleteExtra, finishShopping, placeText } from '../store.js';
import { onShoppingList, byName, levelInfo, plural } from '../util.js';
import { toast } from '../ui.js';
import { Thumb, EmptyState } from './common.js';
import { IconCheck, IconPlus, IconX } from './icons.js';
import { openItemDetail } from './items.js';

function Check({ checked }) {
  return html`<span class=${'check' + (checked ? ' on' : '')} aria-hidden="true">${checked && html`<${IconCheck} size="16" />`}</span>`;
}

export function ShoppingView() {
  const s = useStore();
  const [text, setText] = useState('');

  const items = s.items.filter(onShoppingList);
  const known = new Set(s.categories.map((c) => c.id));
  const groups = [];
  for (const cat of [...s.categories, null]) {
    const list = items.filter((i) => (cat ? i.categoryId === cat.id : !known.has(i.categoryId))).sort(byName);
    if (list.length) groups.push({ key: cat ? cat.id : 'none', title: cat ? `${cat.icon} ${cat.name}` : 'Ohne Kategorie', list });
  }

  const total = items.length + s.extras.length;
  const checkedCount = items.filter((i) => i.listChecked).length + s.extras.filter((e) => e.checked).length;

  const add = async (e) => {
    e.preventDefault();
    const name = text.trim();
    if (!name) return;
    await addExtra(name);
    setText('');
  };

  const finish = async () => {
    const { count, undo } = await finishShopping();
    toast(`Eingekauft: ${plural(count, 'Eintrag', 'Einträge')} erledigt`, { label: 'Rückgängig', fn: undo }, 6000);
  };

  return html`
    <div class="view-inner">
      <header class="large-head">
        <h1>Einkaufsliste</h1>
        <span class="head-sub">${total ? `${checkedCount} von ${total} erledigt` : 'Nichts zu kaufen'}</span>
      </header>

      <form class="add-bar" onSubmit=${add}>
        <input
          class="input"
          placeholder="Weiteres hinzufügen, z. B. Milch"
          value=${text}
          onInput=${(e) => setText(e.currentTarget.value)}
          enterkeyhint="done"
          aria-label="Eintrag hinzufügen"
        />
        <button class="icon-btn accent" type="submit" disabled=${!text.trim()} aria-label="Hinzufügen"><${IconPlus} size="22" /></button>
      </form>

      ${groups.map(
        (g) => html`
          <section class="list-section" key=${g.key}>
            <h3 class="section-title">${g.title}<span class="section-count">${g.list.length}</span></h3>
            <div class="group list">
              ${g.list.map((i) => {
                const lvl = levelInfo(i.level);
                const place = placeText(i);
                return html`
                  <div class=${'row shop-row' + (i.listChecked ? ' done' : '')} key=${i.id}>
                    <button class="shop-toggle" onClick=${() => toggleChecked(i.id)} aria-pressed=${i.listChecked} aria-label=${`${i.name} abhaken`}>
                      <${Check} checked=${i.listChecked} />
                    </button>
                    <button class="shop-thumb" onClick=${() => openItemDetail(i)} aria-label=${`${i.name} anzeigen`}>
                      <${Thumb} item=${i} size=${48} />
                    </button>
                    <button class="row-main shop-main" onClick=${() => toggleChecked(i.id)}>
                      <span class="row-title">${i.name}</span>
                      <span class="row-sub">
                        <span class=${'dot ' + lvl.cls}></span>${i.level <= 1 ? lvl.label : 'Manuell hinzugefügt'}${place && ` · ${place}`}
                      </span>
                    </button>
                  </div>
                `;
              })}
            </div>
          </section>
        `,
      )}

      ${s.extras.length > 0 &&
      html`<section class="list-section">
        <h3 class="section-title">📝 Weitere Einträge<span class="section-count">${s.extras.length}</span></h3>
        <div class="group list">
          ${s.extras.map(
            (e) => html`
              <div class=${'row shop-row' + (e.checked ? ' done' : '')} key=${e.id}>
                <button class="shop-toggle" onClick=${() => toggleExtra(e.id)} aria-pressed=${e.checked} aria-label=${`${e.name} abhaken`}>
                  <${Check} checked=${e.checked} />
                </button>
                <button class="row-main shop-main" onClick=${() => toggleExtra(e.id)}>
                  <span class="row-title">${e.name}</span>
                </button>
                <button class="icon-btn subtle" onClick=${() => deleteExtra(e.id)} aria-label=${`${e.name} löschen`}><${IconX} size="18" /></button>
              </div>
            `,
          )}
        </div>
      </section>`}

      ${total === 0 &&
      html`<${EmptyState}
        icon="🎉"
        title="Alles da!"
        text="Produkte, die fast leer oder leer sind, landen hier automatisch. Du kannst oben auch eigene Einträge hinzufügen."
      />`}

      ${checkedCount > 0 &&
      html`<div class="finish-bar">
        <button class="btn primary" onClick=${finish}>Einkauf abschließen (${checkedCount})</button>
        <p class="finish-hint">Abgehakte Produkte werden wieder auf „Voll“ gesetzt.</p>
      </div>`}
    </div>
  `;
}
