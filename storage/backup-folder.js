// ===== CLOUD BACKUP 01. DEVICE LABEL AND TIMESTAMPED FILES — START =====
// Cloud storage is handled by the user's own file-sync application.
// StudyOS never requests cloud credentials and never uploads to GitHub.
const FOLDER_DB="studyos-backup-folder-v1";
export function deviceLabel(value){
  return String(value||"Device").trim().replace(/[^\p{L}\p{N} _-]/gu,"").slice(0,32).trim()||"Device";
}
export function backupName(label,date=new Date(),random=globalThis.crypto.randomUUID().slice(0,8),recovery=false){
  const stamp=date.toISOString().replace(/[:.]/g,"-");
  return "StudyOS-"+(recovery?"recovery":"backup")+"-"+stamp+"_"+deviceLabel(label).replace(/[ _]/g,"-")+"_"+random+".studyos";
}
export function backupInfo(name){
  const match=/^StudyOS-backup-(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3})Z(?:_([^_]+)_([a-f0-9]{8}))?\.studyos$/i.exec(name);
  if(!match)return null;
  const date=new Date(match[1]+":"+match[2]+":"+match[3]+"."+match[4]+"Z");
  if(!Number.isFinite(date.valueOf()))return null;
  return {name,date,device:match[5]||"Unknown device"};
}
// ===== CLOUD BACKUP 01. DEVICE LABEL AND TIMESTAMPED FILES — END =====

// ===== CLOUD BACKUP 02. PERSISTENT FOLDER ACCESS — START =====
// Folder handles live in a separate database, not in workspace snapshots.
// Restoring a workspace must not overwrite device-specific folder permissions.
let folderDb;
function openFolderDb(){
  if(!folderDb)folderDb=new Promise((resolve,reject)=>{
    const req=indexedDB.open(FOLDER_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore("preferences");
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>{folderDb=null;reject(req.error);};
  });
  return folderDb;
}
async function folderPreference(mode,op){
  const db=await openFolderDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("preferences",mode),req=op(tx.objectStore("preferences"));
    tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||new Error("Folder preference could not be saved."));
    tx.onerror=()=>reject(tx.error);
  });
}
export const loadFolder=()=>folderPreference("readonly",s=>s.get("directory"));
export const rememberFolder=handle=>folderPreference("readwrite",s=>s.put(handle,"directory"));
export const forgetFolder=()=>folderPreference("readwrite",s=>s.delete("directory"));
export async function ensureFolderPermission(handle,mode="readwrite"){
  if(!handle)throw new Error("Choose a backup folder first.");
  if(await handle.queryPermission({mode})==="granted")return;
  if(await handle.requestPermission({mode})!=="granted")throw new Error("Folder access not granted. Choose the folder again or use Download backup.");
}
// ===== CLOUD BACKUP 02. PERSISTENT FOLDER ACCESS — END =====

// ===== CLOUD BACKUP 03. BACKUP HISTORY AND SAFE NEW FILE WRITES — START =====
export async function listFolderBackups(handle){
  const versions=[];
  for await(const [name,entry] of handle.entries()){
    const info=entry.kind==="file"?backupInfo(name):null;
    if(info)versions.push({...info,handle:entry});
  }
  return versions.sort((a,b)=>b.date-a.date||b.name.localeCompare(a.name));
}
export async function saveFolderBackup(handle,blob,name){
  if(!(blob instanceof Blob)||!blob.size)throw new Error("No backup to save.");
  // The name contains a random suffix; never overwrite even in a collision.
  try{await handle.getFileHandle(name);throw new Error("Backup already exists; try again.");}
  catch(err){if(err.name!=="NotFoundError")throw err;}
  const entry=await handle.getFileHandle(name,{create:true});
  let stream;
  try{
    stream=await entry.createWritable();
    await stream.write(blob);
    await stream.close();
  }catch(err){
    try{await stream?.abort();}catch{}
    // Only the new, failed backup is removed. Older files stay untouched.
    try{await handle.removeEntry(name);}catch{}
    throw err;
  }
  return entry;
}
// ===== CLOUD BACKUP 03. BACKUP HISTORY AND SAFE NEW FILE WRITES — END =====
