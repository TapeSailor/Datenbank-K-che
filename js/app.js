import { html, render, useEffect, useState } from '../vendor/preact-htm.js';
import { init, useStore } from './store.js';
import { useUi, registerDialog } from './ui.js';
import { onShoppingList, lsGet, lsSet } from './util.js';
import { Dialog, Toast } from './components/common.js';
import { IconJar, IconCart, IconPin, IconMore } from './components/icons.js';
import { InventoryView } from './components/inventory.js';
import { ShoppingView } from './components/shopping.js';
import { LocationsView } from './components/locations.js';
import { MoreView } from './components/more.js';

registerDialog(Dialog);

const TABS = [
  { key: 'inventory', label: 'Vorrat', Icon: IconJar, View: InventoryView },
  { key: 'shopping', label: 'Einkauf', Icon: IconCart, View: ShoppingView },
  { key: 'locations', label: 'Orte', Icon: IconPin, View: LocationsView },
  { key: 'more', label: 'Mehr', Icon: IconMore, View: MoreView },
];

function App({ updateReady }) {
  const s = useStore();
  const ui = useUi();
  const [tab, setTabState] = useState(() => {
    const t = lsGet('tab', 'inventory');
    return TABS.some((x) => x.key === t) ? t : 'inventory';
  });
  const setTab = (t) => {
    setTabState(t);
    lsSet('tab', t);
    window.scrollTo(0, 0);
  };

  // Hintergrund nicht mitscrollen, solange ein Fenster offen ist
  useEffect(() => {
    document.body.classList.toggle('modal-open', ui.modals.length > 0);
  }, [ui.modals.length]);

  if (!s.ready) return html`<div class="splash"><span class="spinner"></span></div>`;
  if (s.error)
    return html`<div class="splash error">
      <h2>Die Daten konnten nicht geladen werden</h2>
      <p>${s.error}</p>
      <button class="btn primary" onClick=${() => location.reload()}>Neu laden</button>
    </div>`;

  const shopCount = s.items.filter((i) => onShoppingList(i) && !i.listChecked).length + s.extras.filter((e) => !e.checked).length;
  const { View } = TABS.find((t) => t.key === tab);

  return html`
    <main class="view" key=${tab}>
      <${View} />
    </main>

    <nav class="tabbar" aria-label="Hauptnavigation">
      ${TABS.map(
        (t) => html`
          <button class=${'tab' + (t.key === tab ? ' active' : '')} onClick=${() => setTab(t.key)} aria-current=${t.key === tab ? 'page' : null}>
            <span class="tab-icon">
              <${t.Icon} size="26" stroke=${t.key === tab ? 2.2 : 1.8} />
              ${t.key === 'shopping' && shopCount > 0 && html`<span class="tab-badge">${shopCount}</span>`}
            </span>
            <span class="tab-label">${t.label}</span>
          </button>
        `,
      )}
    </nav>

    ${ui.modals.map((m) => html`<${m.Component} key=${m.id} id=${m.id} closing=${m.closing} ...${m.props} />`)}

    <${Toast} toast=${ui.toast} />

    ${updateReady &&
    html`<div class="update-banner">
      <span>Neue Version verfügbar</span>
      <button class="toast-action" onClick=${updateReady}>Aktualisieren</button>
    </div>`}
  `;
}

let updateFn = null;
const root = document.getElementById('app');
const draw = () => render(html`<${App} updateReady=${updateFn} />`, root);

export function showUpdate(fn) {
  updateFn = fn;
  draw();
}

export async function start() {
  draw();
  await init();
  // Safari bitten, die Daten nicht automatisch aufzuräumen
  try {
    if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  } catch {
    /* nicht unterstützt */
  }
}
