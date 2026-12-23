// ===== APP 01. INITIAL STATE AND PERSISTENCE — START =====
import { replaceSnapshot, readAll, writeRecords, createRecord, updateRecord } from "./storage/database.js";
import { renderDashboard, updateClock } from "./components/dashboard.js";
import { renderSubject, renderArchive } from "./components/chapters.js";
import { ChapterWorkspace } from "./components/workspace.js";
import { renderSidebar } from "./components/sidebar.js";
import { GlobalTools } from "./components/global-tools.js";
import { renderStorage } from "./components/storage-panel.js";
import { askName, confirmAction, toast, localDate } from "./components/ui.js";
import {WIDGET_NAMES,dashboardPreferences,SYLLABUS_STATES,syllabusId,validDate,activeRevisions} from "./storage/planning-model.js";
import {activityWidget} from "./components/planning-widgets.js";
import {OPEN_KINDS} from "./storage/material-types.js";
import {APPEARANCE_ID,WALLPAPER_ID,subjectStyleId,coverId,normalizeAppearance,subjectStyle} from "./storage/appearance-model.js";
import {applyAppearance,refreshWallpaper,hydrateAppearanceImages,playInterfaceSound} from "./components/appearance-runtime.js";
import {mountAppearanceHub} from "./components/appearance-hub.js";

const root=document.querySelector("#app");
// The HTML shell contains the current version; retain it on every route.
const appTitle=document.title;
const records=new Map();
const DEFAULT_WIDGETS=WIDGET_NAMES;
const defaultSettings=()=>({id:"settings",type:"settings",widgets:[...DEFAULT_WIDGETS],dashboardVersion:1,activityDays:7,lastChapter:null});
const settings=()=>records.get("settings")||defaultSettings();
const all=type=>[...records.values()].filter(r=>r.type===type).sort((a,b)=>(a.createdAt||"").localeCompare(b.createdAt||""));
let writeQueue=Promise.resolve();
let customizeOpen=false;
let workspace=null;
let currentChapter=null;
let navigationVersion=0;
let busy=false;
let dashboardDate=localDate();
const globalTools=new GlobalTools(document.querySelector("#global-tools-dialog"),{all,onClose:()=>{if(route().screen==="home")render();},get:id=>records.get(id),commit,currentChapter:()=>route().chapter,openVideo:async(id,url)=>{const c=records.get(id);if(!c||!validSubject(c.subjectId))throw new Error("Choose an active chapter.");if(workspace?.id!==id){history.pushState(null,"","#/subject/"+c.subjectId+"/chapter/"+id);await navigate();}if(workspace?.id!==id)throw new Error("Open the chapter first.");await workspace.addVideo(url);}});
document.querySelector("#global-tools-tab").addEventListener("click",()=>globalTools.show());
const DEFAULT_NAVIGATION={id:"navigation-preferences",type:"navigation",collapsed:false,expandedSubjects:[]};
let navigationPreferences={...DEFAULT_NAVIGATION};

// Queue local writes in order. Only update in-memory records after storage succeeds.
function commit(changes) {
  const next=writeQueue.catch(()=>{}).then(async()=>{
    await writeRecords(changes);
    for(const id of changes.remove||[])records.delete(id);
    for(const record of changes.put||[])records.set(record.id,record);
    try{refreshToolWidgets(changes);}catch(error){console.warn("Dashboard refresh",error);}
  });
  writeQueue=next;
  return next;
}
const getAppearance=()=>normalizeAppearance(records.get(APPEARANCE_ID)?.values);
const appearanceAssets={get:id=>records.get(id)};
const state=()=>({appearance:getAppearance(),subjectStyles:all("subject-style"),subjects:all("subject"),chapters:all("chapter"),tasks:all("task"),visits:all("visit"),sessions:all("study-session"),syllabus:all("syllabus"),revisions:all("revision"),exams:all("exam"),materials:all("material"),recent:all("recent-material"),settings:settings()});
function refreshDueBadge(){
  const badge=document.querySelector("#revision-due-count");if(!badge)return;
  const count=activeRevisions(all("revision"),all("chapter"),all("subject")).filter(r=>!r.done&&r.date<=localDate()).length;
  badge.hidden=!count;badge.textContent=String(count);badge.title=count+" revisions due or overdue";
}
function refreshToolWidgets(changes){
  const hasType=type=>(changes.put||[]).some(r=>r.type===type);
  // Timer segments can complete while the tool dialog is closed. Refresh only
  // the activity card, not the rest of the dashboard or unfinished forms.
  if(hasType("study-session")&&route().screen==="home"){
    const panel=root.querySelector('[data-widget-panel="Study Activity"]');
    if(panel){const data=state();panel.outerHTML=activityWidget(data.visits,data.sessions,data.chapters,data.subjects,data.settings.activityDays===30?30:7);applyAppearance(getAppearance());}
  }
  if(hasType("revision")||changes.remove?.length)refreshDueBadge();
}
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
  if(parts[0]==="appearance")return {screen:"appearance"};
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
  else if(r.screen==="subject")root.innerHTML=renderSubject(r.subject,all("chapter"),all("syllabus"),subjectStyle(records.get(subjectStyleId(r.subject.id)),Math.max(0,all("subject").filter(s=>!s.archived).findIndex(s=>s.id===r.subject.id))));
  else if(r.screen==="appearance")mountAppearanceHub(root,appearanceAPI);
  else if(r.screen==="storage")renderStorage(root,{flush:()=>writeQueue.catch(()=>{}),replace:async snapshot=>{globalTools.dispose();await writeQueue;await replaceSnapshot(snapshot);location.reload();}});
  else if(r.screen==="archive")root.innerHTML=renderArchive(all("subject"),all("chapter"));
  else {root.innerHTML=renderDashboard(state(),customizeOpen);updateClock();dashboardDate=localDate();}
  applyAppearance(getAppearance());refreshWallpaper(appearanceAssets);
  hydrateAppearanceImages(root,appearanceAssets);
  document.title=r.screen==="appearance"?"Customize · "+appTitle:r.screen==="chapter"?r.chapter.name+" · "+appTitle:r.screen==="subject"?r.subject.name+" · "+appTitle:appTitle;
}
// ===== APP 01. INITIAL STATE AND PERSISTENCE — END =====

// ===== APP LOOK. APPEARANCE SETTINGS & IMAGE STORAGE — START =====
const appearanceAPI={
  ...appearanceAssets,getAppearance,getDashboard:settings,subjects:()=>all("subject"),
  saveAppearance:values=>commit({put:[updateRecord(records.get(APPEARANCE_ID)||{id:APPEARANCE_ID,type:"appearance"},{values:normalizeAppearance(values)})]}),
  saveDashboard:async widgets=>{await writeQueue.catch(()=>{});await commit({put:[updateRecord(settings(),{widgets:widgets.filter(w=>WIDGET_NAMES.includes(w))})]});},
  saveSubjectStyle:async(id,values)=>{
    if(records.get(id)?.type!=="subject")throw Error("This subject no longer exists.");
    const key=subjectStyleId(id),style=subjectStyle(values);
    await commit({put:[updateRecord({id:key,type:"subject-style",subjectId:id},style)]});refreshSidebar();
  },
  removeSubjectStyle:async id=>{await commit({remove:[subjectStyleId(id)]});refreshSidebar();},
  saveImage:async(subjectId,blob)=>{
    if(subjectId&&records.get(subjectId)?.type!=="subject")throw Error("This subject no longer exists.");
    const id=subjectId?coverId(subjectId):WALLPAPER_ID;
    const record=updateRecord({id,type:"appearance-image",kind:subjectId?"cover":"wallpaper",...(subjectId?{subjectId}:{})},{mime:blob.type,size:blob.size});
    await commit({put:[record],putFiles:[{id,blob}]});
  },
  removeImage:async subjectId=>{const id=subjectId?coverId(subjectId):WALLPAPER_ID;await commit({remove:[id],removeFiles:[id]});}
};
document.addEventListener("click",event=>{
  const control=event.target.closest("button:not([disabled]),.sidebar a");
  if(control&&control.id!=="sound-preview")playInterfaceSound();
});
// ===== APP LOOK. APPEARANCE SETTINGS & IMAGE STORAGE — END =====

// ===== APP 02. NAVIGATION & DOCUMENT TITLE — START =====
// Use a separate preference record to avoid overwriting dashboard settings.
function refreshSidebar(r=route()) {
  renderSidebar({subjects:all("subject"),chapters:all("chapter"),route:r,preferences:navigationPreferences,subjectStyles:all("subject-style")});
  refreshDueBadge();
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
  render();root.classList.remove("page-enter");requestAnimationFrame(()=>{if(version===navigationVersion)root.classList.add("page-enter");});root.focus({preventScroll:true});window.scrollTo(0,0);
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
    await commit({put:puts,remove:[id,...chapterIds,...dependencies.remove,...all("exam").filter(r=>r.subjectId===id).map(r=>r.id),subjectStyleId(id),coverId(id)],removeFiles:[...dependencies.removeFiles,coverId(id)]});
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
// ===== APP 04B. DASHBOARD PLANNING & WIDGET PREFERENCES — START =====
async function planningAction(action,id){
  if(action==="reset-widgets"){
    await commit({put:[updateRecord(settings(),{widgets:[...WIDGET_NAMES],activityDays:7})]});render();return;
  }
  if(action==="move-widget-up"||action==="move-widget-down"){
    const current=settings().widgets,order=current.filter(w=>w!=="Clock"),index=order.indexOf(id),next=index+(action==="move-widget-up"?-1:1);
    if(index>=0&&next>=0&&next<order.length){[order[index],order[next]]=[order[next],order[index]];await commit({put:[updateRecord(settings(),{widgets:[...(current.includes("Clock")?["Clock"]:[]),...order]})]});render();}return;
  }
  if(action==="open-recent"){
    const material=records.get(id),chapter=records.get(material?.chapterId),subject=chapter&&validSubject(chapter.subjectId);
    if(material?.type!=="material"||!OPEN_KINDS.includes(material.kind)||!subject||chapter.type!=="chapter")return;
    history.pushState(null,"","#/subject/"+subject.id+"/chapter/"+chapter.id);
    await navigate();if(workspace?.id===chapter.id)workspace.openMaterial(material);return;
  }
  const r=records.get(id);
  if(!r||!["exam","revision"].includes(r.type)||!action.endsWith("-"+r.type))return;
  if(action.startsWith("rename-")){
    const name=await askName({title:"Rename "+r.type,initial:r.name});
    if(name!==null)await commit({put:[updateRecord(r,{name})]});
  }else if(action.startsWith("delete-")&&await confirmAction("Delete "+r.type+"?","Remove the selected "+r.type+" from this workspace."))await commit({remove:[id]});
  render();
}
root.addEventListener("submit",async event=>{
  const form=event.target;
  if(!["revision-quick-form","exam-quick-form"].includes(form.id))return;
  event.preventDefault();if(busy)return;busy=true;
  try{
    const fields=new FormData(form),name=String(fields.get("name")||"").trim(),date=String(fields.get("date")||"");
    if(!name||name.length>120||!validDate(date)){toast("Enter a name and valid date.",true);return;}
    await writeQueue.catch(()=>{});
    if(form.id==="exam-quick-form"){
      const subjectId=String(fields.get("subjectId"));if(!validSubject(subjectId))throw Error("Choose an active subject.");
      await commit({put:[createRecord("exam",{subjectId,name,date})]});
    }else{
      const chapterId=String(fields.get("chapterId"));const c=records.get(chapterId);
      if(chapterId!=="personal"&&(c?.type!=="chapter"||!validSubject(c.subjectId)))throw Error("Choose an active chapter.");
      await commit({put:[createRecord("revision",{chapterId,name,date,done:false})]});
    }
    toast("Saved");if(route().screen==="home")render();
  }catch(err){toast("Could not save. "+err.message,true);}
  finally{busy=false;}
});
root.addEventListener("change",async event=>{
  const target=event.target;
  try{
    if(!target.matches("[data-widget],[data-task],[data-syllabus-chapter],[data-revision-done],[data-revision-date],[data-exam-date],#activity-range"))return;
    await writeQueue.catch(()=>{});
    if(target.dataset.widget&&WIDGET_NAMES.includes(target.dataset.widget)){
      const current=settings().widgets;
      const widgets=target.checked?[...new Set([...current,target.dataset.widget])]:current.filter(w=>w!==target.dataset.widget);
      await commit({put:[updateRecord(settings(),{widgets})]});render();
    }else if(target.dataset.task){
      const task=records.get(target.dataset.task);
      if(task?.type==="task"){await commit({put:[updateRecord(task,{done:target.checked})]});render();}
    }else if(target.dataset.syllabusChapter){
      const chapter=records.get(target.dataset.syllabusChapter);
      if(chapter?.type!=="chapter"||!SYLLABUS_STATES.includes(target.value))return;
      const id=syllabusId(chapter.id),prev=records.get(id)||{id,type:"syllabus",chapterId:chapter.id};
      await commit({put:[updateRecord(prev,{status:target.value})]});render();
    }else if(target.dataset.revisionDone||target.dataset.revisionDate||target.dataset.examDate){
      const r=records.get(target.dataset.revisionDone||target.dataset.revisionDate||target.dataset.examDate);
      if(r?.type!==(target.dataset.examDate?"exam":"revision"))return;
      const change=target.dataset.revisionDone?{done:target.checked}:{date:target.value};
      if(change.date!==undefined&&!validDate(change.date)){render();return;}
      await commit({put:[updateRecord(r,change)]});render();
    }else if(target.id==="activity-range"){
      await commit({put:[updateRecord(settings(),{activityDays:target.value==="30"?30:7})]});render();
    }
  }catch(err){
    toast("Could not save the change. "+err.message,true);
    if(target.dataset.syllabusChapter)target.value=records.get(syllabusId(target.dataset.syllabusChapter))?.status||"not-started";
    render();
  }
});
// ===== APP 04B. DASHBOARD PLANNING & WIDGET PREFERENCES — END =====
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
    else await planningAction(action,id);
  }catch(err){toast("Unable to save the change. "+err.message,true);}
  finally{busy=false;}
});
async function init() {
  try{
    for(const record of await readAll())records.set(record.id,record);
    navigationPreferences={...DEFAULT_NAVIGATION,...records.get(DEFAULT_NAVIGATION.id)};
    if(!records.has("settings"))await commit({put:[defaultSettings()]});
    else if(settings().dashboardVersion!==1)await commit({put:[updateRecord(settings(),dashboardPreferences(settings()))]});
    applyAppearance(getAppearance());refreshWallpaper(appearanceAssets);
    if(!location.hash)history.replaceState(null,"","#/");
    await navigate();
    setInterval(()=>{
      updateClock();
      const previewClock=document.querySelector("#appearance-preview-time");if(previewClock)previewClock.textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date());
      const today=localDate();if(today!==dashboardDate){
        refreshDueBadge();
        // Refresh calendar reminders after midnight without dropping an active form.
        if(route().screen==="home"&&!document.querySelector("dialog[open]")&&!document.activeElement?.matches("input,select,textarea"))render();
        else if(route().screen!=="home")dashboardDate=today;
      }
    },1000);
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
