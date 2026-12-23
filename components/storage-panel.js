// ===== STORAGE 01. STORAGE STATUS AND PORTABLE BACKUP UI — START =====
import { readSnapshot } from "../storage/database.js";
import { encodeSnapshot,decodeSnapshot,downloadBackup,summarize,formatBytes } from "../storage/backup.js";
import { renderBackupFolder } from "./backup-folder-panel.js";
import { backupName } from "../storage/backup-folder.js";
import { escapeHTML as e,confirmAction,toast } from "./ui.js";
export function renderStorage(root,api){
  root.innerHTML=`<div class="storage-page"><div><h1>Storage & sync</h1><p class="muted">Keep your personal workspace portable and protected.</p></div>
  <section class="panel"><h2>Local storage</h2><div class="storage-stats" id="storage-stats">Calculating…</div><p id="storage-quota" class="muted small"></p><progress id="storage-meter" max="100" value="0" hidden></progress><div class="storage-actions"><button class="button secondary" id="protect-storage">Request persistent storage</button><button class="button secondary" id="offline-status">Check offline readiness</button></div><p class="muted small" id="offline-message"></p></section>
  <section class="panel"><h2>Backup & restore</h2><p class="muted small">A .studyos backup contains all saved subjects, chapters, PDFs, images, notes, answers, tools and settings. Keep backups outside this browser.</p><div class="storage-actions"><button class="button primary" id="export-backup">Export workspace</button><button class="button secondary" id="import-backup">Restore backup</button></div><input id="backup-file" type="file" accept=".studyos,application/octet-stream" hidden><p id="backup-status" class="muted small" role="status"></p></section>
  <section class="panel" id="cloud-backup-panel"></section></div>`;
  const view=root.querySelector(".storage-page"),q=id=>view.querySelector("#"+id);
  let busy=false;
  const run=async(fn,status=q("backup-status"))=>{
    if(busy)return;busy=true;
    try{await fn();}catch(err){status.textContent=err.message;toast(err.message,true);}finally{busy=false;}
  };
  const snapshot=async()=>{await api.flush();return readSnapshot();};
  async function stats(){
    const data=summarize(await snapshot());q("storage-stats").innerHTML=[["Subjects",data.subjects],["Chapters",data.chapters],["Materials",data.materials],["Document data",formatBytes(data.bytes)]].map(([name,value])=>`<div class="storage-stat"><strong>${e(value)}</strong><span class="muted small">${e(name)}</span></div>`).join("");
    const est=await navigator.storage?.estimate?.().catch(()=>null);
    const persistent=await navigator.storage?.persisted?.().catch(()=>false);
    if(est?.quota){q("storage-quota").textContent=formatBytes(est.usage||0)+" of "+formatBytes(est.quota)+" estimated browser quota · "+(persistent?"Persistent":"Browser-managed");q("storage-meter").hidden=false;q("storage-meter").value=Math.min(100,(est.usage||0)/est.quota*100);}
    else q("storage-quota").textContent=persistent?"Persistent storage enabled.":"Quota estimate unavailable.";
  }
  q("protect-storage").onclick=()=>run(async()=>{const ok=await navigator.storage?.persist?.();toast(ok?"Persistent storage granted.":"Browser did not grant persistent storage. Keep backups.",!ok);await stats();});
  q("offline-status").onclick=()=>run(async()=>{const reg=await navigator.serviceWorker?.getRegistration();q("offline-message").textContent=reg?.active&&navigator.serviceWorker.controller?"Offline app shell installed. Previously saved local materials remain accessible.":"Offline app shell is not controlling this page yet. Open StudyOS online once, then reload. HTTPS or localhost required.";});
  q("export-backup").onclick=()=>run(async()=>{q("backup-status").textContent="Preparing backup…";const blob=encodeSnapshot(await snapshot());downloadBackup(blob);q("backup-status").textContent="Backup download requested: "+formatBytes(blob.size)+". Keep the file somewhere safe.";});
  // No overwrite occurs before validating the incoming snapshot and saving a
  // local recovery copy. The final replacement is a single IndexedDB transaction.
  async function restore(blob){
    const next=await decodeSnapshot(blob),summary=summarize(next);
    const stamp=next.createdAt&&Number.isFinite(new Date(next.createdAt).valueOf())?new Date(next.createdAt).toLocaleString():"Unknown date";
    const source=next.device||"Unknown device";
    if(!await confirmAction("Restore workspace?","Backup: "+stamp+" · "+source+". This replaces ALL this device’s existing data (including newer changes) with "+summary.subjects+" subjects, "+summary.chapters+" chapters and "+summary.materials+" materials. A recovery backup of the current workspace will download first. It does not change other devices.","Prepare recovery backup"))return;
    downloadBackup(encodeSnapshot(await snapshot()),backupName("This-device",new Date(),globalThis.crypto.randomUUID().slice(0,8),true));
    if(!await confirmAction("Confirm replacement","Make sure the recovery backup has downloaded and other StudyOS tabs are closed. Restore replaces current local data (not a merge).","Restore now"))return;
    await api.replace(next);
  }
  q("import-backup").onclick=()=>{if(!busy)q("backup-file").click();};
  q("backup-file").onchange=()=>{const input=q("backup-file"),file=input.files[0];input.value="";if(file)run(()=>restore(file));};
  // ===== STORAGE 01. STORAGE STATUS AND PORTABLE BACKUP UI — END =====

  // ===== STORAGE 02. TWO-WAY CLOUD BACKUP CONTROLS — START =====
  renderBackupFolder(q("cloud-backup-panel"),{snapshot,restore:blob=>run(()=>restore(blob))});
  stats().catch(err=>{q("storage-quota").textContent=err.message;});
  // ===== STORAGE 02. TWO-WAY CLOUD BACKUP CONTROLS — END =====
}
