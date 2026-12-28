// Dois modos com a mesma interface: só neste aparelho (IndexedDB) ou nuvem (Firestore, com cópia local para uso sem internet).
let bd;
const abrir = () => bd ||= new Promise((ok, no) => {
  const r = indexedDB.open('biblioteca', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('livros', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(loja, modo, f) {
  const d = await abrir();
  return new Promise((ok, no) => { const t = d.transaction(loja, modo), q = f(t.objectStore(loja)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
}
export function local() {
  const m = new Map(); let avisar = () => {};
  return {
    modo: 'local',
    meta: {},
    async iniciar(cb) {
      avisar = cb;
      for (const l of await tx('livros', 'readonly', s => s.getAll())) m.set(l.id, l);
      this.meta = await tx('meta', 'readonly', s => s.get('ajustes')) || {};
      cb([...m.values()], this.meta);
    },
    async salvar(...ls) { await tx('livros', 'readwrite', s => { ls.forEach(l => s.put(l)); }); ls.forEach(l => m.set(l.id, l)); avisar([...m.values()], this.meta); },
    async apagar(id) { await tx('livros', 'readwrite', s => { s.delete(id); }); m.delete(id); avisar([...m.values()], this.meta); },
    async ajustar(a) { this.meta = { ...this.meta, ...a }; await tx('meta', 'readwrite', s => { s.put(this.meta, 'ajustes'); }); avisar([...m.values()], this.meta); }
  };
}
export const livrosDoAparelho = () => tx('livros', 'readonly', s => s.getAll());
export const limparAparelho = ids => tx('livros', 'readwrite', s => { ids.forEach(i => s.delete(i)); });
