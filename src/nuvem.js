import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
let auth, fs;
export function conectar(cfg, aoMudar) {
  const app = initializeApp(cfg); auth = getAuth(app); auth.languageCode = 'pt-BR';
  fs = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  onAuthStateChanged(auth, aoMudar);
}
export const entrar = () => signInWithPopup(auth, new GoogleAuthProvider());
export const sair = () => signOut(auth);
export function nuvem(uid, aoFalhar) {
  const livros = collection(fs, 'users', uid, 'livros'), aj = doc(fs, 'users', uid, 'meta', 'ajustes');
  let ls = [], meta = {}, para = [];
  return {
    modo: 'nuvem',
    async iniciar(cb) {
      para = [onSnapshot(livros, { includeMetadataChanges: false }, s => { ls = s.docs.map(d => d.data()); cb(ls, meta); }, aoFalhar),
        onSnapshot(aj, s => { meta = s.data() || {}; cb(ls, meta); }, aoFalhar)];
    },
    parar() { para.forEach(f => f()); },
    // Sem await no servidor: sem internet, a gravação fica na fila e sobe depois.
    async salvar(...b) { for (const l of b) setDoc(doc(livros, l.id), l).catch(aoFalhar); },
    async apagar(id) { deleteDoc(doc(livros, id)).catch(aoFalhar); },
    async ajustar(a) { setDoc(aj, a, { merge: true }).catch(aoFalhar); },
    async enviar(b) { for (let i = 0; i < b.length; i += 200) { const w = writeBatch(fs); b.slice(i, i + 200).forEach(l => w.set(doc(livros, l.id), l)); await w.commit(); } }
  };
}
