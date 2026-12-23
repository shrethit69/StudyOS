// ===== APP 01. INITIAL STATE AND PERSISTENCE — START =====
import { replaceSnapshot, readAll, writeRecords, createRecord, updateRecord } from "./storage/database.js";
import { renderDashboard, updateClock } from "./components/dashboard.js";
import { renderSubject, renderArchive } from "./components/chapters.js";
import { ChapterWorkspace } from "./components/workspace.js";
import { renderSidebar } from "./components/sidebar.js";
import { GlobalTools } from "./components/global-tools.js";
import { renderStorage } from "./components/storage-panel.js";
import { askName, confirmAction, toast, localDate } from "./components/ui.js";

const root=document.querySelector("#app");
// The HTML shell contains the current version; retain it on every route.
const appTitle=document.title;
const records=new Map();
const DEFAULT_WIDGETS=["Clock","Quick Resume","Study Activity","Today's Tasks"];
const defaultSettings=()=>({id:"settings",type:"settings",widgets:[...DEFAULT_WIDGETS],lastChapter:null});
const settings=()=>records.get("settings")||defaultSettings();
const all=type=>[...records.values()].filter(r=>r.type===type).sort((a,b)=>(a.createdAt||"").localeCompare(b.createdAt||""));
let writeQueue=Promise.resolve();
let customizeOpen=false;
let workspace=null;
let currentChapter=null;
let navigationVersion=0;
let busy=false;
const globalTools=new GlobalTools(document.querySelector("#global-tools-dialog"),{all,get:id=>records.get(id),commit,currentChapter:()=>route().chapter,openVideo:async(id,url)=>{const c=records.get(id);if(!c||!validSubject(c.subjectId))throw new Error("Choose an active chapter.");if(workspace?.id!==id){history.pushState(null,"","#/subject/"+c.subjectId+"/chapter/"+id);await navigate();}if(workspace?.id!==id)throw new Error("Open the chapter first.");await workspace.addVideo(url);}});
document.querySelector("#global-tools-tab").addEventListener("click",()=>globalTools.show());
const DEFAULT_NAVIGATION={id:"navigation-preferences",type:"navigation",collapsed:false,expandedSubjects:[]};
let navigationPreferences={...DEFAULT_NAVIGATION};

// Queue local writes in order. Only update in-memory records after storage succeeds.
function commit(changes) {
  const next=writeQueue.catch(()=>{}).then(async()=>{
    await writeRecords(changes);
    for(const id of changes.remove||[])records.delete(id);
    for(const record of changes.put||[])records.set(record.id,record);
  });
  writeQueue=next;
  return next;
}
const state=()=>({subjects:all("subject"),chapters:all("chapter"),tasks:all("task"),visits:all("visit"),sessions:all("study-session"),settings:settings()});
function validSubject(id) { const s=records.get(id);return s?.type==="subject"&&!s.archived?s:null; }
function validChapter(id,subjectId) { const c=records.get(id);return c?.type==="chapter"&&c.subjectId===subjectId?c:null; }
function route() {
  const parts=location.hash.slice(1).split("/").filter(Boolean);
  if(parts[0]==="subject"&&parts[1]){
    const s=validSubject(parts[1]);
    if(s){
      if(parts[2]==="chapter"&&parts[3]){
        const c=validChapter(parts[3],s.id);
        if(c)return {screen:"chapter",subject:s,chapter:c};
      }
      return {screen:"subject",subject:s};
    }
  }
  if(parts[0]==="storage")return {screen:"storage"};
  if(parts[0]==="archive")return {screen:"archive"};
  return {screen:"home"};
}
function render() {
  const r=route();
  refreshSidebar(r);
  root.classList.toggle("workspace-page",r.screen==="chapter");
  if(workspace&&(r.screen!=="chapter"||workspace.id!==r.chapter.id)){workspace.destroy();workspace=null;}
  if(r.screen==="chapter"){
    if(!workspace)workspace=new ChapterWorkspace(root,r.subject,r.chapter,{all,get:id=>records.get(id),commit});
  }
  else if(r.screen==="subject")root.innerHTML=renderSubject(r.subject,all("chapter"));
  else if(r.screen==="storage")renderStorage(root,{flush:()=>writeQueue.catch(()=>{}),replace:async snapshot=>{globalTools.dispose();await writeQueue;await replaceSnapshot(snapshot);location.reload();}});
  else if(r.screen==="archive")root.innerHTML=renderArchive(all("subject"),all("chapter"));
  else {root.innerHTML=renderDashboard(state(),customizeOpen);updateClock();}
  document.title=r.screen==="chapter"?r.chapter.name+" · "+appTitle:r.screen==="subject"?r.subject.name+" · "+appTitle:appTitle;
}
// ===== APP 01. INITIAL STATE AND PERSISTENCE — END =====

// ===== APP 02. NAVIGATION & DOCUMENT TITLE — START =====
// Use a separate preference record to avoid overwriting dashboard settings.
function refreshSidebar(r=route()) {
  renderSidebar({subjects:all("subject"),chapters:all("chapter"),route:r,preferences:navigationPreferences});
}
function updateNavigationPreferences(changes) {
  navigationPreferences=updateRecord(navigationPreferences,changes);
  refreshSidebar();
  return commit({put:[navigationPreferences]}).catch(error=>{
    toast("Sidebar preference could not be saved. "+error.message,true);
  });
}
document.querySelector("#sidebar-toggle").addEventListener("click",()=>{
  updateNavigationPreferences({collapsed:!navigationPreferences.collapsed});
});
document.querySelector("#subject-navigation").addEventListener("click",event=>{
  const target=event.target.closest("[data-toggle-subject]");
  if(!target)return;
  const id=target.dataset.toggleSubject;
  const expandedSubjects=navigationPreferences.expandedSubjects.includes(id)?navigationPreferences.expandedSubjects.filter(s=>s!==id):[...navigationPreferences.expandedSubjects,id];
  updateNavigationPreferences({expandedSubjects});
  document.querySelector('[data-toggle-subject="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
});
async function navigate() {
  const version=++navigationVersion;
  await writeQueue.catch(()=>{});
  if(version!==navigationVersion)return;
  const r=route();
  const nextChapter=r.screen==="chapter"?r.chapter.id:null;
  if(r.subject&&!navigationPreferences.expandedSubjects.includes(r.subject.id)){
    await updateNavigationPreferences({expandedSubjects:[...navigationPreferences.expandedSubjects,r.subject.id]});
  }
  if(version!==navigationVersion)return;
  if(nextChapter&&nextChapter!==currentChapter){
    const updated=updateRecord(settings(),{lastChapter:nextChapter});
    const visit=createRecord("visit",{chapterId:nextChapter,date:localDate()});
    try {await commit({put:[updated,visit]});}
    catch(err){toast("Could not save study activity. "+err.message,true);}
  }
  if(version!==navigationVersion)return;
  currentChapter=nextChapter;
  render();root.focus({preventScroll:true});window.scrollTo(0,0);
}
window.addEventListener("hashchange",navigate);
// ===== APP 02. NAVIGATION & DOCUMENT TITLE — END =====

// ===== APP 03. SUBJECT & CHAPTER ACTIONS — START =====
const duplicate=(type,name,ignore,subjectId)=>all(type).some(r=>r.id!==ignore&&(!subjectId||r.subjectId===subjectId)&&r.name.toLowerCase()===name.toLowerCase())?"That name is already in use.":"";
function chapterDependencies(chapterIds) {
  const ids=new Set(chapterIds);
  const descendants=[...records.values()].filter(r=>r.type!=="chapter"&&ids.has(r.chapterId));
  return {remove:descendants.map(r=>r.id),removeFiles:descendants.filter(r=>["material","answer-image"].includes(r.type)).map(r=>r.id)};
}
async function subjectAction(action,id) {
  const subject=records.get(id);
  if(action==="new-subject"){
    const name=await askName({title:"New subject",field:"Subject name",check:n=>duplicate("subject",n)});
    if(name===null)return;
    await commit({put:[createRecord("subject",{name,archived:false})]});toast("Subject created");render();return;
  }
  if(subject?.type!=="subject")return;
  if(action==="rename-subject"){
    const name=await askName({title:"Rename subject",initial:subject.name,check:n=>duplicate("subject",n,id)});
    if(name===null)return;
    await commit({put:[updateRecord(subject,{name})]});toast("Subject renamed");
  }else if(action==="archive-subject"){
    if(all("chapter").some(c=>c.subjectId===subject.id&&c.id===globalTools.scope))globalTools.dispose();
    await commit({put:[updateRecord(subject,{archived:true})]});toast("Subject archived");
  }else if(action==="restore-subject"){
    await commit({put:[updateRecord(subject,{archived:false})]});toast("Subject restored");
  }else if(action==="delete-subject"){
    const ok=await confirmAction("Delete subject?","This permanently removes "+subject.name+", its chapters, notes, materials, answers and highlights from this device. Archive the subject if you want to keep it.");
    if(!ok)return;
    const chapterIds=all("chapter").filter(c=>c.subjectId===subject.id).map(c=>c.id);
    if(chapterIds.includes(globalTools.scope)){globalTools.dispose();await writeQueue;}
    const dependencies=chapterDependencies(chapterIds);
    const puts=chapterIds.includes(settings().lastChapter)?[updateRecord(settings(),{lastChapter:null})]:[];
    await commit({put:puts,remove:[id,...chapterIds,...dependencies.remove],removeFiles:dependencies.removeFiles});
    if(navigationPreferences.expandedSubjects.includes(id)){
      await updateNavigationPreferences({expandedSubjects:navigationPreferences.expandedSubjects.filter(s=>s!==id)});
    }
    toast("Subject deleted");
  }
  render();
}
async function chapterAction(action,id) {
  if(action==="new-chapter"){
    const subject=validSubject(id);if(!subject)return;
    const name=await askName({title:"New chapter",field:"Chapter name",check:n=>duplicate("chapter",n,null,id)});
    if(name===null)return;
    await commit({put:[createRecord("chapter",{subjectId:id,name,notes:""})]});toast("Chapter created");render();return;
  }
  const chapter=records.get(id);if(chapter?.type!=="chapter")return;
  if(action==="rename-chapter"){
    const name=await askName({title:"Rename chapter",initial:chapter.name,check:n=>duplicate("chapter",n,id,chapter.subjectId)});
    if(name===null)return;
    await commit({put:[updateRecord(chapter,{name})]});toast("Chapter renamed");
  } else if(action==="delete-chapter"){
    const ok=await confirmAction("Delete chapter?","This permanently deletes "+chapter.name+", its notes, materials, answers and highlights from this device.");
    if(!ok)return;
    const puts=settings().lastChapter===id?[updateRecord(settings(),{lastChapter:null})]:[];
    if(globalTools.scope===id){globalTools.dispose();await writeQueue;}
    const dependencies=chapterDependencies([id]);
    await commit({put:puts,remove:[id,...dependencies.remove],removeFiles:dependencies.removeFiles});toast("Chapter deleted");
  }
  render();
}
// ===== APP 03. SUBJECT & CHAPTER ACTIONS — END =====

// ===== APP 04. TASKS & CUSTOMIZABLE WIDGETS — START =====
async function taskAction(action,id) {
  if(action==="new-task"){
    const name=await askName({title:"Today's task",field:"Task"});
    if(name===null)return;
    await commit({put:[createRecord("task",{name,date:localDate(),done:false})]});toast("Task added");
  }else if(action==="delete-task"&&records.get(id)?.type==="task"){
    await commit({remove:[id]});toast("Task removed");
  }
  render();
}
root.addEventListener("change",async event=>{
  const target=event.target;
  try{
    if(target.dataset.widget){
      const current=settings().widgets;
      const widgets=target.checked?[...new Set([...current,target.dataset.widget])]:current.filter(w=>w!==target.dataset.widget);
      await commit({put:[updateRecord(settings(),{widgets})]});render();
    }else if(target.dataset.task){
      const task=records.get(target.dataset.task);
      if(task?.type==="task"){await commit({put:[updateRecord(task,{done:target.checked})]});render();}
    }
  }catch(err){toast("Could not save the change. "+err.message,true);render();}
});
// ===== APP 04. TASKS & CUSTOMIZABLE WIDGETS — END =====

// ===== APP 05. AUTOSAVING CHAPTER NOTES — START =====
// Each keystroke saves just the chapter record, never all documents or data.
// Writes are queued; earlier writes cannot overwrite newer text.
root.addEventListener("input",event=>{
  if(event.target.id!=="chapter-notes")return;
  const id=event.target.dataset.chapterId;
  const chapter=records.get(id);if(chapter?.type!=="chapter")return;
  const text=event.target.value;
  const status=document.querySelector("#note-status");
  if(status)status.textContent="Saving…";
  commit({put:[updateRecord(chapter,{notes:text})]}).then(()=>{
    if(route().chapter?.id===id&&document.querySelector("#chapter-notes")?.value===text){
      const current=document.querySelector("#note-status");if(current)current.textContent="All changes saved";
    }
  }).catch(err=>{
    const current=document.querySelector("#note-status");if(current)current.textContent="Not saved — please copy your notes before leaving";
    toast("Notes could not be saved. "+err.message,true);
  });
});
// ===== APP 05. AUTOSAVING CHAPTER NOTES — END =====

// ===== APP 06. BUTTON EVENTS & STARTUP — START =====
root.addEventListener("click",async event=>{
  const control=event.target.closest("[data-action]");if(!control||busy)return;
  const {action,id}=control.dataset;
  busy=true;
  try{
    await writeQueue.catch(()=>{});
    if(action==="customize"){customizeOpen=!customizeOpen;render();}
    else if(action.endsWith("-subject"))await subjectAction(action,id);
    else if(action.endsWith("-chapter"))await chapterAction(action,id);
    else if(action.endsWith("-task"))await taskAction(action,id);
  }catch(err){toast("Unable to save the change. "+err.message,true);}
  finally{busy=false;}
});
async function init() {
  try{
    for(const record of await readAll())records.set(record.id,record);
    navigationPreferences={...DEFAULT_NAVIGATION,...records.get(DEFAULT_NAVIGATION.id)};
    if(!records.has("settings"))await commit({put:[defaultSettings()]});
    if(!location.hash)history.replaceState(null,"","#/");
    await navigate();
    setInterval(updateClock,1000);
  }catch(err){
    root.innerHTML='<div class="empty-card"><h1>StudyOS could not open</h1><p>Allow browser storage and reload the page. Your existing data has not been cleared.</p></div>';
    toast("Storage unavailable. "+err.message,true);
  }
}
init();
// ===== APP 06. BUTTON EVENTS & STARTUP — END =====

// ===== APP 07. OFFLINE INSTALLATION — START =====
if("serviceWorker" in navigator && window.isSecureContext){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./service-worker.js").catch(error=>console.warn("Offline installation unavailable:",error));
  });
}
// ===== APP 07. OFFLINE INSTALLATION — END =====
