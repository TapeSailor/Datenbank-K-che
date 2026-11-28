import { html } from '../../vendor/preact-htm.js';

// Schlichte Strich-Icons (24×24), Farbe über currentColor.
const svg = (paths, props = {}) => html`
  <svg
    class=${'icon ' + (props.class || '')}
    viewBox="0 0 24 24"
    width=${props.size || 24}
    height=${props.size || 24}
    fill="none"
    stroke="currentColor"
    stroke-width=${props.stroke || 2}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${paths}
  </svg>
`;

export const IconJar = (p) =>
  svg(
    html`<path d="M8 3h8" /><path d="M9 3v3l-2 2.5V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8.5L15 6V3" /><path d="M7 12h10" />`,
    p,
  );
export const IconCart = (p) =>
  svg(
    html`<circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2.5 3h2.6l2.4 11.2a1.8 1.8 0 0 0 1.8 1.4h8.4a1.8 1.8 0 0 0 1.8-1.4L21 7H6" />`,
    p,
  );
export const IconPin = (p) =>
  svg(html`<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" />`, p);
export const IconMore = (p) =>
  svg(html`<circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" />`, {
    ...p,
    stroke: 2.6,
  });
export const IconPlus = (p) => svg(html`<path d="M12 5v14M5 12h14" />`, p);
export const IconSearch = (p) => svg(html`<circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" />`, p);
export const IconX = (p) => svg(html`<path d="M6 6l12 12M18 6 6 18" />`, p);
export const IconCheck = (p) => svg(html`<path d="m5 12.5 4.5 4.5L19 7.5" />`, p);
export const IconCamera = (p) =>
  svg(
    html`<path d="M4 8h3l1.6-2.4A1.5 1.5 0 0 1 9.9 5h4.2a1.5 1.5 0 0 1 1.3.6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" />`,
    p,
  );
export const IconChevron = (p) => svg(html`<path d="m9 6 6 6-6 6" />`, p);
export const IconTrash = (p) =>
  svg(html`<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />`, p);
export const IconClock = (p) => svg(html`<circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />`, p);
export const IconShare = (p) =>
  svg(html`<path d="M12 15V3M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />`, p);
export const IconArrowUp = (p) => svg(html`<path d="M12 19V5M6 11l6-6 6 6" />`, p);
export const IconArrowDown = (p) => svg(html`<path d="M12 5v14M6 13l6 6 6-6" />`, p);
