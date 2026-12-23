// ===== SYNC 04. DIRECT SYNC INTERFACE — START =====
import {PeerSync} from "../storage/peer-sync.js";
import {mergeSnapshots} from "../storage/sync-merge.js";
import {encodeSnapshot,decodeSnapshot,summarize,formatBytes,downloadBackup} from "../storage/backup.js";
import {confirmAction,toast} from "./ui.js";
export function renderPeerPanel(root,api){
  root.innerHTML=`<h2>Direct device sync</h2>
  <p class="muted small">Connect two devices on the same Wi-Fi. Keep StudyOS open here on both devices. No cloud account required; transfers are encrypted and never sent to GitHub.</p>
  <div class="storage-actions"><button class="button primary" id="peer-invite">1. Create invitation</button><button class="button secondary" id="peer-accept">2. Accept invitation</button><button class="button secondary" id="peer-finish">3. Complete pairing</button><button class="button secondary" id="peer-disconnect">Disconnect</button></div>
  <label for="peer-input">Paste the invitation or response from your other device</label><textarea id="peer-input" rows="3" placeholder="Paste connection code"></textarea>
  <label for="peer-output">Your connection code (share privately with your other device)</label><textarea id="peer-output" rows="3" readonly></textarea>
  <div class="storage-actions"><button class="button secondary" id="peer-copy">Copy code</button><button class="button primary" id="peer-send" disabled>Send workspace</button></div>
  <p id="peer-status" class="muted small" role="status">Not connected.</p><progress id="peer-progress" max="100" value="0" hidden></progress>
  <div id="peer-review" hidden><h3>Incoming workspace</h3><p id="peer-summary"></p><p class="muted small">Merge preserves records unique to either device, including previously deleted records. Changed records with the same ID follow your selected preference; device preferences stay local. Replace uses only the incoming workspace. Save a recovery backup before applying.</p>
  <label for="peer-choice">When records differ</label><select id="peer-choice"><option value="local">Merge — keep this device's changes</option><option value="incoming">Merge — use incoming changes</option><option value="replace">Replace this device's workspace</option></select>
  <div class="storage-actions"><button class="button primary" id="peer-apply">Review and apply</button><button class="button secondary" id="peer-discard">Discard transfer</button></div></div>
  <p class="muted small">This is manual sync, not background sync. Maximum transfer: 256 MB. For larger libraries or different networks, export a .studyos backup and transfer it privately.</p>`;
  const q=id=>root.querySelector("#peer-"+id),status=message=>q("status").textContent=message;
  let peer=null,incoming=null,busy=false,closed=false;
  const controls=()=>{for(const id of ["invite","accept","finish","send","disconnect","apply","discard"])q(id).disabled=busy||(id==="send"&&!peer?.ready)||(id==="finish"&&!peer)||(id==="disconnect"&&!peer);};
  const run=async fn=>{if(busy||closed)return;busy=true;controls();try{await fn();}catch(err){status(err.message);toast(err.message,true);}finally{busy=false;controls();}};
  const reset=()=>{peer?.close();peer=null;incoming=null;q("review").hidden=true;q("progress").hidden=true;q("output").value="";controls();};
  function create(){
    reset();
    let current;
    current=new PeerSync({status,connected:controls,error:err=>{status(err.message);toast(err.message,true);},progress:(direction,n,total)=>{q("progress").hidden=false;q("progress").value=100*n/total;status(direction+" "+formatBytes(n)+" / "+formatBytes(total));},
      receive:async blob=>{try{
        const decoded=await decodeSnapshot(blob);
        if(closed||peer!==current)return;
        incoming=decoded;const s=summarize(decoded);q("summary").textContent=s.subjects+" subjects, "+s.chapters+" chapters, "+s.materials+" materials · "+formatBytes(s.bytes);
        q("review").hidden=false;status("Transfer received. Nothing has changed yet.");
      }catch(err){current.reviewed();status("Transfer rejected: "+err.message);}}
    });peer=current;return current;
  }
  q("invite").onclick=()=>run(async()=>{const p=create();status("Discovering local network…");q("output").value=await p.invite();status("Copy this invitation to device 2, then choose Accept invitation there.");});
  q("accept").onclick=()=>run(async()=>{const code=q("input").value.trim(),p=create();status("Creating response…");q("output").value=await p.accept(code);status("Copy this response back to device 1, then choose Complete pairing there.");});
  q("finish").onclick=()=>run(async()=>{if(!peer)throw new Error("Create an invitation first.");await peer.finish(q("input").value.trim());if(!peer.ready)status("Connecting…");});
  q("copy").onclick=async()=>{if(!q("output").value)return;try{await navigator.clipboard.writeText(q("output").value);toast("Connection code copied.");}catch{q("output").focus();q("output").select();toast("Copy the selected connection code manually.");}};
  q("disconnect").onclick=()=>{if(!busy){reset();status("Disconnected.");}};
  q("send").onclick=()=>run(async()=>{if(!await confirmAction("Send this workspace?","All study records and files will be sent to the connected device. Only proceed if you paired your own device.","Send workspace"))return;await api.flush();await peer.send(encodeSnapshot(await api.snapshot()));});
  q("discard").onclick=()=>{incoming=null;peer?.reviewed();q("review").hidden=true;status("Transfer discarded.");};
  q("apply").onclick=()=>run(async()=>{
    if(!incoming)return;
    const choice=q("choice").value;await api.flush();
    const local=await api.snapshot(),result=choice==="replace"?{snapshot:incoming}:mergeSnapshots(local,incoming,choice);
    const detail=choice==="replace"?"This replaces all local records and files.":result.added+" new records, "+result.conflicts+" conflicting records. "+(choice==="local"?"Local changes win conflicts.":"Incoming changes win conflicts.")+" Records absent from either device are not deleted.";
    if(!await confirmAction("Apply received workspace?",detail+" Download a recovery backup first. This device will reload and disconnect.","Download recovery backup"))return;
    downloadBackup(encodeSnapshot(local),"StudyOS-before-sync.studyos");
    if(!await confirmAction("Confirm synchronization","Confirm the recovery backup downloaded and all other StudyOS tabs are closed. Your other device is not changed.","Apply now"))return;
    await api.replace(result.snapshot);
  });
  controls();
  return ()=>{closed=true;peer?.close();peer=null;incoming=null;};
}
// ===== SYNC 04. DIRECT SYNC INTERFACE — END =====
