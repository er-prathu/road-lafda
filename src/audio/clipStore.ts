/** Clips the player imported, kept in this browser only. Nothing here is uploaded or published. */
export interface StoredClip {
  id?: number;
  event: string;
  name: string;
  data: Blob;
}

const STORE = "clips";

function run<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("roadlafda.memes", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = use(tx.objectStore(STORE));
      tx.oncomplete = () => (db.close(), resolve(request.result));
      tx.onabort = () => (db.close(), reject(tx.error));
    };
  });
}

export const listClips = () => run("readonly", (s) => s.getAll() as IDBRequest<StoredClip[]>);
export const addClip = (clip: StoredClip) => run("readwrite", (s) => s.add(clip));
export const removeClip = (id: number) => run("readwrite", (s) => s.delete(id));
