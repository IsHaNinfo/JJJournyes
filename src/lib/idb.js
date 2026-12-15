/* Tiny IndexedDB key-value store, shared by the admin (drafts) and the website preview. */
const DB = "jj-admin";
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("This browser can't store drafts"));
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return dbP;
}
function run(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const tx = d.transaction("kv", mode), r = fn(tx.objectStore("kv"));
    tx.oncomplete = () => res(r && r.result);
    tx.onerror = () => rej(tx.error);
  }));
}
export const idbGet = k => run("readonly", st => st.get(k));
export const idbPut = (k, v) => run("readwrite", st => st.put(v, k));
export const idbDel = k => run("readwrite", st => st.delete(k));
