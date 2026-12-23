// ===== STORAGE 01. STORAGE STATUS AND PORTABLE BACKUP UI — START =====
import { readSnapshot } from "../storage/database.js";
import { encodeSnapshot,decodeSnapshot,downloadBackup,summarize,formatBytes } from "../storage/backup.js";
import { prepareDrive,connectDrive,connected,disconnectDrive,authorizedClient,listSnapshots,uploadSnapshot,fetchSnapshot,deleteSnapshot } from "../storage/drive-sync.js";
import { escapeHTML as e,confirmAction,toast } from "./ui.js";
export function renderStorage(root,api){
  root.innerHTML=`<div class="storage-page"><div><h1>Storage & sync</h1><p class="muted">Keep your personal workspace portable and protected.</p></div>
  <section class="panel"><h2>Local storage</h2><div class="storage-stats" id="storage-stats">Calculating…</div><p id="storage-quota" class="muted small"></p><progress id="storage-meter" max="100" value="0" hidden></progress><div class="storage-actions"><button class="button secondary" id="protect-storage">Request persistent storage</button><button class="button secondary" id="offline-status">Check offline readiness</button></div><p class="muted small" id="offline-message"></p></section>
  <section class="panel"><h2>Backup & restore</h2><p class="muted small">A .studyos backup contains all saved subjects, chapters, PDFs, images, notes, answers, tools and settings. Keep backups outside this browser.</p><div class="storage-actions"><button class="button primary" id="export-backup">Export workspace</button><button class="button secondary" id="import-backup">Restore backup</button></div><input id="backup-file" type="file" accept=".studyos,application/octet-stream" hidden><p id="backup-status" class="muted small" role="status"></p></section>
  <section class="panel"><h2>Google Drive snapshots</h2><p class="muted small">Optional manual sync. Connect the same authorized Google OAuth web client and account on both devices. Upload sends a private workspace snapshot; restore downloads the selected snapshot. Existing cloud versions are retained. No background or record-by-record synchronization.</p><label>OAuth Web client ID <input id="drive-client" type="text" placeholder="…apps.googleusercontent.com" autocomplete="off"></label><div class="storage-actions"><button class="button secondary" id="drive-prepare">Prepare Google sign-in</button><button class="button primary" id="drive-connect" disabled>Connect Drive</button><button class="button secondary" id="drive-disconnect">Disconnect</button></div><p id="drive-status" class="muted small"></p><div class="storage-actions"><button class="button primary" id="drive-upload">Upload snapshot</button><button class="button secondary" id="drive-refresh">Refresh snapshots</button></div><div id="cloud-list" class="tool-list"></div><p class="muted small">Cloud copies count toward your Google storage quota. Without OAuth configuration you can still transfer a .studyos file using your usual cloud storage app. See README for setup.</p></section></div>`;
  const view=root.querySelector(".storage-page"),q=id=>view.querySelector("#"+id);
  let busy=false,prepared=false,cloud=[];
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
    if(!await confirmAction("Restore workspace?","This replaces this device’s workspace with "+summary.subjects+" subjects, "+summary.chapters+" chapters and "+summary.materials+" materials. A recovery backup of the current workspace will download first. It does not change other devices.","Prepare recovery backup"))return;
    downloadBackup(encodeSnapshot(await snapshot()),"StudyOS-before-restore.studyos");
    if(!await confirmAction("Confirm replacement","Make sure the recovery backup has downloaded and other StudyOS tabs are closed. Restore replaces current local data (not a merge).","Restore now"))return;
    await api.replace(next);
  }
  q("import-backup").onclick=()=>{if(!busy)q("backup-file").click();};
  q("backup-file").onchange=()=>{const input=q("backup-file"),file=input.files[0];input.value="";if(file)run(()=>restore(file));};
  // ===== STORAGE 01. STORAGE STATUS AND PORTABLE BACKUP UI — END =====

  // ===== STORAGE 02. OPTIONAL CLOUD SNAPSHOT CONTROLS — START =====
  const message=q("drive-status"),client=q("drive-client");
  try{client.value=authorizedClient()||localStorage.getItem("studyos-drive-client")||"";}catch{client.value=authorizedClient()||"";}
  function updateDrive(){
    const ok=connected();q("drive-upload").disabled=!ok;q("drive-refresh").disabled=!ok;q("drive-disconnect").disabled=!ok;
    q("drive-connect").disabled=!prepared;
    if(!ok){message.textContent="Not connected. Local study tools and backup work without a Google account.";q("cloud-list").replaceChildren();}
    else message.textContent="Connected to Google Drive application storage.";
  }
  async function refresh(){
    cloud=await listSnapshots();
    q("cloud-list").innerHTML=cloud.map(f=>`<article class="tool-entry"><strong>${e(new Date(f.createdTime).toLocaleString())}</strong><p class="muted small">${e(formatBytes(Number(f.size)||0))}</p><div class="storage-actions"><button class="button secondary" data-cloud-restore="${e(f.id)}">Restore this snapshot</button><button class="button secondary" data-cloud-download="${e(f.id)}">Download</button><button class="button secondary" data-cloud-delete="${e(f.id)}">Delete cloud copy</button></div></article>`).join("")||'<p class="muted small">No saved cloud snapshots.</p>';
    message.textContent=cloud.length+" snapshot(s) found. Most recent first.";
  }
  q("drive-prepare").onclick=()=>run(async()=>{await prepareDrive();prepared=true;updateDrive();message.textContent="Google sign-in is ready. Select Connect Drive.";},message);
  // The popup is initiated directly from the user's click.
  q("drive-connect").onclick=()=>run(async()=>{const id=client.value.trim();await connectDrive(id);try{localStorage.setItem("studyos-drive-client",id);}catch{}updateDrive();await refresh();},message);
  q("drive-disconnect").onclick=()=>{if(!busy){disconnectDrive();updateDrive();}};
  q("drive-refresh").onclick=()=>run(refresh,message);
  q("drive-upload").onclick=()=>run(async()=>{
    if(!await confirmAction("Upload cloud snapshot?","All local study data including PDFs and notes will be sent to your authorized Google Drive app storage. This creates a new version, not an overwrite.","Upload"))return;
    message.textContent="Preparing and uploading your snapshot…";const blob=encodeSnapshot(await snapshot());await uploadSnapshot(blob);await refresh();toast("Cloud snapshot uploaded.");
  },message);
  q("cloud-list").onclick=ev=>{const b=ev.target.closest("button");if(!b)return;const id=b.dataset.cloudRestore||b.dataset.cloudDownload||b.dataset.cloudDelete;if(!cloud.some(f=>f.id===id))return;
    run(async()=>{
      if(b.dataset.cloudDelete){if(await confirmAction("Delete cloud snapshot?","This permanently removes only this cloud copy. Local data and other snapshots are unchanged.","Delete")){await deleteSnapshot(id);await refresh();}}
      else{message.textContent="Downloading selected snapshot…";const blob=await fetchSnapshot(id);if(b.dataset.cloudRestore)await restore(blob);else{await decodeSnapshot(blob);downloadBackup(blob);message.textContent="Cloud snapshot downloaded.";}}
    },message);
  };
  updateDrive();if(connected())run(refresh,message);stats().catch(err=>{q("storage-quota").textContent=err.message;});
  // ===== STORAGE 02. OPTIONAL CLOUD SNAPSHOT CONTROLS — END =====
}
