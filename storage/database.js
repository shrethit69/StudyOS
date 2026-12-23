// ===== DB 01. DATABASE CONFIGURATION — START =====
// Storage is on this device. Individual subjects, chapters and tasks are
// stored separately so later edits do not rewrite the whole study library.
const DB_NAME = "studyos-v1";
const DB_VERSION = 1;
const STORE = "records";
let databasePromise;

export function openDatabase() {
  if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("type", "type");
      }
      // Raw document blobs are kept separately from lightweight metadata.
      if (!db.objectStoreNames.contains("files")) {
        db.createObjectStore("files", { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); databasePromise = null; };
      resolve(db);
    };
    request.onerror = () => { databasePromise = null; reject(request.error); };
    request.onblocked = () => { databasePromise = null; reject(new Error("Close other StudyOS tabs and try again.")); };
  });
  return databasePromise;
}
// ===== DB 01. DATABASE CONFIGURATION — END =====

// ===== DB 02. READ AND WRITE RECORDS — START =====
export async function readAll() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function writeRecords({ put = [], remove = [], putFiles = [], removeFiles = [] } = {}) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction((putFiles.length || removeFiles.length) ? [STORE, "files"] : STORE, "readwrite");
    const store = tx.objectStore(STORE);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error("Storage transaction cancelled."));
    tx.onerror = () => reject(tx.error || new Error("Storage write failed."));
    for (const record of put) store.put(record);
    for (const id of remove) store.delete(id);
    if (putFiles.length || removeFiles.length) {
      const files = tx.objectStore("files");
      for (const record of putFiles) files.put(record);
      for (const id of removeFiles) files.delete(id);
    }
  });
}
export function createRecord(type, fields = {}) {
  const now = new Date().toISOString();
  const id = globalThis.crypto?.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  return { ...fields, id, type, createdAt: now, updatedAt: now };
}
export function updateRecord(record, fields) {
  return { ...record, ...fields, updatedAt: new Date().toISOString() };
}
// ===== DB 02. READ AND WRITE RECORDS — END =====

// ===== DB 03. BINARY DOCUMENT STORAGE — START =====
export async function readMaterialFile(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("files", "readonly").objectStore("files").get(id);
    request.onsuccess = () => resolve(request.result?.blob || null);
    request.onerror = () => reject(request.error);
  });
}
// ===== DB 03. BINARY DOCUMENT STORAGE — END =====

// ===== DB 04. CONSISTENT BACKUP SNAPSHOTS & ATOMIC RESTORE — START =====
export async function readSnapshot(){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,"files"],"readonly");
    const a=tx.objectStore(STORE).getAll(),b=tx.objectStore("files").getAll();
    tx.oncomplete=()=>resolve({records:a.result,files:b.result});
    tx.onabort=()=>reject(tx.error||new Error("Could not read backup."));tx.onerror=()=>reject(tx.error);
  });
}
export async function replaceSnapshot({records,files}){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([STORE,"files"],"readwrite"),r=tx.objectStore(STORE),f=tx.objectStore("files");
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error("Restore cancelled. Original data was kept."));tx.onerror=()=>reject(tx.error);
    try{r.clear();f.clear();for(const record of records)r.put(record);for(const file of files)f.put(file);}
    catch(err){tx.abort();reject(err);}
  });
}
// ===== DB 04. CONSISTENT BACKUP SNAPSHOTS & ATOMIC RESTORE — END =====
