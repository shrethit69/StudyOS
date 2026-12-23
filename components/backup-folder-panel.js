// ===== CLOUD BACKUP 04. FOLDER AND MOBILE SHARE UI — START =====
import {deviceLabel,backupName,loadFolder,rememberFolder,forgetFolder,ensureFolderPermission,listFolderBackups,saveFolderBackup} from "../storage/backup-folder.js";
import {encodeSnapshot,downloadBackup,formatBytes} from "../storage/backup.js";
import {escapeHTML as e,toast} from "./ui.js";
export function renderBackupFolder(root,api){
  root.innerHTML=`<h2>Cloud backup workflow</h2>
  <p class="muted small">Keep a private StudyOS folder in Google Drive or OneDrive. Your cloud app moves the backup between devices; StudyOS restores a complete saved workspace, never merges it.</p>
  <label for="backup-device">This device's name</label><input id="backup-device" type="text" maxlength="32" placeholder="Laptop or Tablet">
  <div class="storage-actions"><button class="button primary" id="cloud-backup">Back up workspace</button><button class="button secondary" id="cloud-share" hidden>Share prepared backup</button><button class="button secondary" id="cloud-download" hidden>Download prepared backup</button></div>
  <p class="muted small" id="cloud-status" role="status"></p><p class="muted small" id="cloud-last"></p>
  <div id="cloud-folder-controls" hidden><h3>Remembered backup folder</h3><p class="muted small">Choose a dedicated synced folder once. Your desktop cloud application must be running to upload new files.</p>
  <div class="storage-actions"><button class="button secondary" id="cloud-choose">Choose backup folder</button><button class="button secondary" id="cloud-forget" disabled>Forget folder</button><button class="button secondary" id="cloud-refresh" disabled>Refresh backups</button><button class="button primary" id="cloud-latest" disabled>Restore latest backup</button></div>
  <p class="muted small" id="cloud-folder-name"></p><div class="tool-list" id="cloud-history"></div></div>
  <p class="muted small">On a tablet, use Share prepared backup to save to your cloud app if supported. Otherwise download and upload the file through Drive. Restore backup opens the device file picker; select the latest timestamp or an older version. StudyOS cannot independently verify cloud upload completion.</p>`;
  const q=id=>root.querySelector("#"+id),status=msg=>q("cloud-status").textContent=msg;
  let folder=null,versions=[],prepared=null,busy=false;
  const folderSupported=typeof window.showDirectoryPicker==="function";
  const defaultName=/Android|iPad|Mobile/i.test(navigator.userAgent)?"Tablet":"Laptop";
  try{q("backup-device").value=deviceLabel(localStorage.getItem("studyos-backup-device")||defaultName);}catch{q("backup-device").value=defaultName;}
  const label=()=>deviceLabel(q("backup-device").value);
  q("backup-device").onchange=()=>{q("backup-device").value=label();try{localStorage.setItem("studyos-backup-device",label());}catch{}};
  function last(){
    let value;try{value=localStorage.getItem("studyos-last-backup");}catch{}
    q("cloud-last").textContent=value?"Last prepared or saved backup: "+value:"No backup created on this device yet.";
  }
  function noteLast(name){try{localStorage.setItem("studyos-last-backup",new Date().toLocaleString()+" · "+name);}catch{}last();}
  const update=()=>{
    q("cloud-folder-controls").hidden=!folderSupported;
    q("cloud-folder-name").textContent=folder?"Selected folder: "+folder.name:"No backup folder selected.";
    for(const id of ["cloud-backup","cloud-share","cloud-download","cloud-choose","cloud-forget","cloud-refresh","cloud-latest"])q(id).disabled=busy||(["cloud-forget","cloud-refresh","cloud-latest"].includes(id)&&!folder)||(id==="cloud-latest"&&!versions.length);
    q("cloud-share").hidden=!prepared?.shareable;q("cloud-download").hidden=!prepared;
  };
  const run=async fn=>{if(busy)return;busy=true;update();try{await fn();}catch(err){if(err.name!=="AbortError"){status(err.message);toast(err.message,true);}}finally{busy=false;update();}};
  function history(){
    q("cloud-history").innerHTML=versions.map((v,i)=>`<article class="tool-entry"><strong>${e(v.date.toLocaleString())}</strong><p class="muted small">${e(v.device)} · ${e(v.name)}</p><button class="button secondary" data-backup-index="${i}">Restore this backup</button></article>`).join("")||(folder?'<p class="muted small">No timestamped backups found in this folder.</p>':"");
  }
  async function refresh(){
    versions=await listFolderBackups(folder);history();
  }
  // File and folder pickers are invoked from real clicks, not on app startup.
  q("cloud-choose").onclick=()=>run(async()=>{
    folder=await window.showDirectoryPicker({mode:"readwrite",id:"studyos-backups"});
    versions=[];history();
    try{await rememberFolder(folder);}catch{status("Folder selected for this session only; browser declined to remember it.");}
    await refresh();status("Folder selected. Back up workspace writes directly here.");
  });
  q("cloud-forget").onclick=()=>run(async()=>{await forgetFolder();folder=null;versions=[];history();status("Folder forgotten on this device. No files deleted.");});
  q("cloud-refresh").onclick=()=>run(async()=>{await ensureFolderPermission(folder,"read");await refresh();status(versions.length+" backups found.");});
  q("cloud-backup").onclick=()=>run(async()=>{
    // Request access before asynchronous preparation, preserving user activation.
    prepared=null;
    if(folder)await ensureFolderPermission(folder);
    status("Preparing complete workspace backup…");
    const name=backupName(label()),blob=encodeSnapshot(await api.snapshot(),{device:label()});
    if(folder){
      await saveFolderBackup(folder,blob,name);noteLast(name);status("Saved "+formatBytes(blob.size)+" to "+folder.name+". Check your cloud app for upload completion.");
      await refresh();
    }else{
      const file=new File([blob],name,{type:"application/octet-stream"});
      let shareable=false;try{shareable=!!navigator.canShare?.({files:[file]});}catch{}
      prepared={file,shareable};noteLast(name);
      if(shareable)status("Backup ready: "+formatBytes(file.size)+". Tap Share prepared backup and choose Google Drive.");
      else{downloadBackup(file,name);status("Backup downloaded. Upload this file to your private Google Drive folder using the Drive app.");}
    }
  });
  q("cloud-share").onclick=()=>run(async()=>{
    if(!prepared?.shareable)return;
    await navigator.share({files:[prepared.file],title:"StudyOS backup"});
    status("Backup shared. Check Drive to confirm upload completed.");
  });
  q("cloud-download").onclick=()=>{if(prepared&&!busy){downloadBackup(prepared.file,prepared.file.name);status("Backup download requested. Upload it through your cloud app.");}};
  q("cloud-latest").onclick=()=>run(async()=>{await ensureFolderPermission(folder,"read");await refresh();if(!versions.length)throw new Error("No backups found.");await api.restore(await versions[0].handle.getFile());});
  q("cloud-history").onclick=ev=>{const b=ev.target.closest("[data-backup-index]");if(!b)return;const v=versions[Number(b.dataset.backupIndex)];if(v)run(async()=>{await ensureFolderPermission(folder,"read");await api.restore(await v.handle.getFile());});};
  last();update();
  if(folderSupported)loadFolder().then(async handle=>{if(!handle||busy||folder)return;folder=handle;update();if(await folder.queryPermission({mode:"read"})==="granted"){await refresh();update();}else status("Click Refresh backups or Back up workspace to renew folder permission.");}).catch(()=>status("Select a backup folder to enable direct saving."));
}
// ===== CLOUD BACKUP 04. FOLDER AND MOBILE SHARE UI — END =====
