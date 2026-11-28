// Stapel für Fenster (Sheets/Dialoge) und kurze Hinweise (Toasts).

import { createSubscription } from './subscribe.js';

const ui = { modals: [], toast: null };
const { emit, useSubscription } = createSubscription();
let nextId = 1;
let toastTimer = null;

export function useUi() {
  useSubscription();
  return ui;
}

/** Öffnet ein Fenster. Component bekommt props + close(). */
export function openModal(Component, props = {}) {
  const id = nextId++;
  ui.modals = [...ui.modals, { id, Component, props, closing: false }];
  emit();
  return id;
}

export function closeModal(id) {
  const m = ui.modals.find((x) => x.id === id);
  if (!m || m.closing) return;
  ui.modals = ui.modals.map((x) => (x.id === id ? { ...x, closing: true } : x));
  emit();
  setTimeout(() => {
    ui.modals = ui.modals.filter((x) => x.id !== id);
    emit();
  }, 220);
}

export function toast(message, action = null, ms = 4000) {
  clearTimeout(toastTimer);
  ui.toast = { id: nextId++, message, action };
  emit();
  toastTimer = setTimeout(() => {
    ui.toast = null;
    emit();
  }, ms);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  ui.toast = null;
  emit();
}

// ---- Dialoge, die ein Promise zurückgeben ----

let DialogComponent = null;
export function registerDialog(c) {
  DialogComponent = c;
}

export function confirmDialog({ title, message = '', confirmLabel = 'OK', destructive = false }) {
  return new Promise((resolve) => {
    openModal(DialogComponent, { kind: 'confirm', title, message, confirmLabel, destructive, resolve });
  });
}

export function promptDialog({ title, message = '', value = '', placeholder = '', confirmLabel = 'OK' }) {
  return new Promise((resolve) => {
    openModal(DialogComponent, { kind: 'prompt', title, message, value, placeholder, confirmLabel, resolve });
  });
}
