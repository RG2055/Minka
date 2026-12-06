/* The page globals kalendars/js/fatigue.js (and the scripts it needs) read, for running it in the Worker:
   its own window object (falling back to globalThis for MinkaSleepModel and the others), a quiet
   document, and an in-memory localStorage the precompute fills with the night plans and habits.
   Imported before those scripts (see ./fatigue.js); nothing here touches the network or the DOM. */
const noop = () => {};
export const pageStorage = new Map();
export const pageWindow = Object.create(globalThis, { addEventListener: { value: noop }, removeEventListener: { value: noop } });
if (globalThis.window === undefined) globalThis.window = pageWindow;
if (globalThis.document === undefined) {
  globalThis.document = { readyState: "loading", hidden: true, addEventListener: noop, removeEventListener: noop, dispatchEvent: noop, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
}
if (globalThis.localStorage === undefined) {
  globalThis.localStorage = { getItem: (k) => (pageStorage.has(k) ? pageStorage.get(k) : null), setItem: (k, v) => pageStorage.set(k, String(v)), removeItem: (k) => pageStorage.delete(k) };
}
if (globalThis.CustomEvent === undefined) globalThis.CustomEvent = class extends Event { constructor(type, init) { super(type); this.detail = init && init.detail; } };
