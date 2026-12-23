// ===== SYNC 03. EXPLICIT, NON-DESTRUCTIVE MERGE — START =====
import {validateSnapshot} from "./backup.js";
const localPreferences=new Set(["settings","navigation","tool-preferences"]);
const normalized=value=>value&&typeof value==="object"?(Array.isArray(value)?value.map(normalized):Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalized(value[k])]))):value;
const equal=(a,b)=>JSON.stringify(normalized(a))===JSON.stringify(normalized(b));
export function mergeSnapshots(local,incoming,choice="local"){
  validateSnapshot(local);validateSnapshot(incoming);
  if(!["local","incoming"].includes(choice))throw new Error("Choose a conflict preference.");
  const records=new Map(local.records.map(r=>[r.id,r])),files=new Map(local.files.map(f=>[f.id,f]));
  const sourceFiles=new Map(incoming.files.map(f=>[f.id,f]));
  let added=0,conflicts=0;
  for(const r of incoming.records){
    const previous=records.get(r.id);
    if(previous&&previous.type!==r.type)throw new Error("Conflicting record types. Use a backup instead.");
    if(previous&&localPreferences.has(r.type))continue;
    if(previous&&equal(previous,r))continue;
    if(previous){conflicts++;if(choice==="local")continue;}else added++;
    records.set(r.id,r);
    if(r.type==="material"){
      files.delete(r.id);if(sourceFiles.has(r.id))files.set(r.id,sourceFiles.get(r.id));
    }
  }
  const snapshot={records:[...records.values()],files:[...files.values()]};
  validateSnapshot(snapshot);
  return {snapshot,added,conflicts};
}
// ===== SYNC 03. EXPLICIT, NON-DESTRUCTIVE MERGE — END =====
