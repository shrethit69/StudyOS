// ===== DRIVE 01. OPTIONAL, SCOPED GOOGLE AUTHORIZATION — START =====
// Tokens live only in this tab's memory. No client secret, password or billing.
const SCOPE="https://www.googleapis.com/auth/drive.appdata";
const API="https://www.googleapis.com/drive/v3";
const PREFIX="StudyOS-snapshot-";
let scriptPromise, token=null,expiresAt=0,clientId=null;
export async function prepareDrive(){
  if(globalThis.google?.accounts?.oauth2)return;
  if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{
    const script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;
    script.onload=()=>resolve();script.onerror=()=>{script.remove();scriptPromise=null;reject(new Error("Google sign-in library unavailable. Check internet."));};document.head.append(script);
  });
  return scriptPromise;
}
export function connected(){return !!token&&Date.now()<expiresAt-30000;}
export function connectDrive(id){
  if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id))return Promise.reject(new Error("Enter an authorized Google Web OAuth client ID."));
  if(!globalThis.google?.accounts?.oauth2)return Promise.reject(new Error("Prepare Google sign-in first."));
  return new Promise((resolve,reject)=>{
    const client=google.accounts.oauth2.initTokenClient({client_id:id,scope:SCOPE,include_granted_scopes:false,callback:r=>{
      if(r.error||!r.access_token){reject(new Error(r.error_description||r.error||"Sign-in cancelled."));return;}
      token=r.access_token;expiresAt=Date.now()+Number(r.expires_in||3600)*1000;clientId=id;resolve();
    },error_callback:r=>reject(new Error(r.type||"Sign-in popup closed."))});
    client.requestAccessToken({prompt:"consent"});
  });
}
export function disconnectDrive(){token=null;expiresAt=0;clientId=null;}
export function authorizedClient(){return connected()?clientId:null;}
async function request(url,options={}){
  if(!connected())throw new Error("Connect Google Drive first, or reconnect if your session expired.");
  const target=new URL(url);if(target.protocol!=="https:"||target.hostname!=="www.googleapis.com")throw new Error("Unexpected sync endpoint.");
  const response=await fetch(target,{...options,headers:{...options.headers,Authorization:"Bearer "+token},redirect:"error"});
  if(response.status===401){disconnectDrive();throw new Error("Google session expired. Connect again.");}
  if(!response.ok)throw new Error("Drive request failed ("+response.status+"). Check authorization, network and quota.");
  return response;
}
// ===== DRIVE 01. OPTIONAL, SCOPED GOOGLE AUTHORIZATION — END =====

// ===== DRIVE 02. IMMUTABLE SNAPSHOTS: NO SILENT REMOTE OVERWRITES — START =====
export async function listSnapshots(){
  let pageToken="";const files=[];
  do{
    const params=new URLSearchParams({spaces:"appDataFolder",q:"name contains '"+PREFIX+"'",fields:"nextPageToken,files(id,name,size,createdTime)",orderBy:"createdTime desc",pageSize:"100"});
    if(pageToken)params.set("pageToken",pageToken);
    const data=await (await request(API+"/files?"+params)).json();
    files.push(...(data.files||[]).filter(f=>f.name?.startsWith(PREFIX)));pageToken=data.nextPageToken||"";
  }while(pageToken&&files.length<500);
  return files;
}
export async function uploadSnapshot(blob){
  const name=PREFIX+new Date().toISOString().replace(/[:.]/g,"-")+".studyos";
  // A resumable-session upload supports PDFs larger than the small multipart limit.
  const init=await request("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,createdTime",{method:"POST",headers:{"Content-Type":"application/json; charset=UTF-8","X-Upload-Content-Type":"application/octet-stream","X-Upload-Content-Length":String(blob.size)},body:JSON.stringify({name,parents:["appDataFolder"],mimeType:"application/octet-stream"})});
  const url=init.headers.get("Location");if(!url)throw new Error("Drive did not return an upload session.");
  const result=await request(url,{method:"PUT",headers:{"Content-Type":"application/octet-stream"},body:blob});
  return result.json();
}
export async function fetchSnapshot(id){return (await request(API+"/files/"+encodeURIComponent(id)+"?alt=media")).blob();}
export async function deleteSnapshot(id){await request(API+"/files/"+encodeURIComponent(id),{method:"DELETE"});}
// ===== DRIVE 02. IMMUTABLE SNAPSHOTS: NO SILENT REMOTE OVERWRITES — END =====
