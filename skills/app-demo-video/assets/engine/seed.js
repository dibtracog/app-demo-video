// Sample data only: generated, deterministic, nobody's real records.
// storage(phase) returns the localStorage the app boots with, as { key: string }.
// "phase" is the point in the story (0 = empty, 1 = after the first action, ... ) so scenes can start anywhere.
window.SEED = {
  storage(phase = 0, tweak) {
    const data = {}; tweak?.(data, phase);
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  },
  // For apps that use IndexedDB (Dexie, idb...): return { dbName: { storeName: [rows] } }. The app creates the
  // database, these rows replace its contents, then the frame reloads. Delete this if the app does not use it.
  // idb(phase) { return { 'my-db': { items: [{ id: 'a', title: 'Example' }] } }; },
};
