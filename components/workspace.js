// ===== WS 01. CHAPTER WORKSPACE LAYOUT — START =====
import { escapeHTML as e, confirmAction, toast } from "./ui.js";
import { icon } from "./icons.js";
import { createRecord, updateRecord } from "../storage/database.js";
import { DocumentPane, DEFAULT_VIEW } from "./document-viewer.js";
import { MaterialsHub } from "./materials.js";
import { VideoPane } from "./video-pane.js";
import { parseYouTubeId } from "../tools/reference.js";
import { askName } from "./ui.js";
import { OfficePane } from "./office-pane.js";
import { OPEN_KINDS } from "../storage/material-types.js";
import { AnswerBank } from "./answer-bank.js";
import { DEFAULT_INK, validInk } from "./pdf-ink.js";
import {SYLLABUS_STATES,SYLLABUS_LABELS,syllabusId,recentId} from "../storage/planning-model.js";

const viewerId=id=>"view:"+id;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function tool(key,label,symbol){
  return `<button type="button" class="icon-button toolbar-tool" data-tool="${key}" aria-label="${label}" title="${label}" disabled>${icon(symbol,19)}</button>`;
}
function layoutHTML(subject,chapter,status){
  return `<div class="workspace-header"><div><a class="breadcrumb" href="#/subject/${e(subject.id)}">${icon("back",16)} ${e(subject.name)}</a><h1>${e(chapter.name)}</h1></div>
    <div class="workspace-header-actions"><label class="workspace-progress"><span class="muted small">Chapter progress</span><select aria-label="Chapter progress" data-syllabus-chapter="${e(chapter.id)}">${SYLLABUS_STATES.map(s=>`<option value="${s}" ${s===status?"selected":""}>${SYLLABUS_LABELS[s]}</option>`).join("")}</select></label><span class="local-badge"><span class="status-dot"></span> Local storage</span><button type="button" id="add-video" class="button secondary">${icon("video",18)} Add video</button><button type="button" id="open-materials" class="button primary">${icon("folder",18)} Materials</button></div></div>
  <div id="workspace-content">
    <div class="workspace-topbar panel">
      <div class="toolbar-group"><span id="active-document-label" class="active-document-label">No document selected</span></div>
      <div class="toolbar-group viewer-width-control"><label for="workspace-split" class="muted small">Viewer width</label><input id="workspace-split" type="range" min="50" max="85" step="5" value="70"><output id="split-label" for="workspace-split">70%</output></div>
      <div class="toolbar-group pane-height-control"><label for="pane-height" class="muted small">Selected height</label><input id="pane-height" type="range" min="50" max="180" step="10" value="100" disabled title="Adjust the selected document pane's height"><output id="pane-height-label" for="pane-height">100%</output></div>
    </div>
    <div id="workspace-grid" class="workspace-grid phase2-grid">
      <section class="panel document-shell" id="document-shell">
        <div class="document-toolbar" aria-label="Selected document tools">
          <div class="toolbar-group">
            ${tool("zoom-out","Zoom out","zoomOut")}<output id="zoom-label" class="toolbar-number">—</output>${tool("zoom-in","Zoom in","zoomIn")}
            ${tool("rotate","Rotate clockwise","rotate")}
          </div>
          <div class="toolbar-group"><button type="button" class="filter-button" data-tool="fit-width" disabled>Fit width</button><button type="button" class="filter-button" data-tool="fit-page" disabled>Fit page</button></div>
          <div class="toolbar-group page-tools"><button type="button" class="icon-button" data-tool="prev" aria-label="Previous page" title="Previous page" disabled>‹</button><input id="page-input" aria-label="Page number" type="number" min="1" value="1" disabled><span id="page-total" class="muted small">/ —</span><button type="button" class="icon-button" data-tool="next" aria-label="Next page" title="Next page" disabled>›</button><button type="button" class="filter-button" data-tool="jump" disabled>Go</button></div>
          <div class="toolbar-group">${tool("highlight","Highlight selected text","highlighter")}<button type="button" class="filter-button" data-tool="clear-highlights" disabled>Clear marks</button></div>
          <div class="document-search toolbar-group"><input type="search" id="pdf-search" aria-label="Search PDF text" placeholder="Find PDF text…" disabled><button type="button" class="filter-button" data-tool="search" disabled>Find</button><button type="button" class="icon-button" data-tool="search-prev" aria-label="Previous search result" disabled>‹</button><button type="button" class="icon-button" data-tool="search-next" aria-label="Next search result" disabled>›</button><span id="search-status" class="muted small" role="status"></span></div>
        </div>
        <div class="document-type-filters" role="group" aria-label="Open document types">${[["all","All"],["pdf","PDF"],["word","Word"],["ppt","PowerPoint"],["text","Text"],["image","Images"],["video","Videos"]].map(([key,label])=>`<button class="filter-button" type="button" data-doc-filter="${key}" aria-pressed="${key==="all"}">${label}</button>`).join("")}<button id="ink-toggle" type="button" class="filter-button ink-toggle" aria-expanded="false" aria-controls="ink-toolbox" disabled>${icon("pencil",16)} Draw</button></div>
        <div id="ink-toolbox" class="ink-toolbox panel" hidden aria-label="PDF drawing tools">
          <div class="toolbar-group"><button type="button" class="filter-button" data-ink-mode="pen" aria-pressed="true">Pen</button><button type="button" class="filter-button" data-ink-mode="eraser" aria-pressed="false">Eraser</button><button type="button" class="filter-button" data-ink-mode="off" aria-pressed="false">Scroll / select</button></div>
          <div class="toolbar-group"><label for="ink-color">Color</label><input type="color" id="ink-color" value="#e53935"><label for="ink-width">Thickness</label><input id="ink-width" type="range" min="1" max="20" step="1" value="3"><output id="ink-width-label" for="ink-width">3</output></div>
          <div class="toolbar-group"><button type="button" class="filter-button" data-ink-action="undo" disabled>Undo</button><button type="button" class="filter-button" data-ink-action="redo" disabled>Redo</button><button type="button" class="filter-button" data-ink-action="clear">Clear drawings</button><button type="button" class="icon-button" id="ink-close" aria-label="Close drawing tools" title="Close drawing tools">×</button></div>
        </div>
        <div id="document-stack" aria-label="Open documents"></div>
      </section>
      <div id="workspace-utilities">
        <section id="notes-panel" class="panel notes-panel"><div class="section-heading compact"><h2>Chapter notes</h2><button type="button" id="expand-notes" class="icon-button" aria-label="Expand notes panel" title="Expand notes panel">${icon("expand",19)}</button></div>
          <textarea id="chapter-notes" data-chapter-id="${e(chapter.id)}" aria-label="Chapter notes" placeholder="Write your notes here…">${e(chapter.notes||"")}</textarea><p id="note-status" class="muted small" role="status">All changes saved</p></section>
        <section id="answer-panel" class="panel answer-panel"><div class="section-heading compact"><h2>Answer Bank</h2><button type="button" id="expand-answers" class="icon-button" aria-label="Expand answer bank" title="Expand answer bank">${icon("expand",19)}</button></div><div id="answer-bank"></div></section>
      </div>
    </div>
  </div><div id="materials-host" hidden></div>`;
}
// ===== WS 01. CHAPTER WORKSPACE LAYOUT — END =====

// ===== WS 02. CONTROLLER & PERSISTENT WORKSPACE STATE — START =====
export class ChapterWorkspace {
  constructor(root, subject, chapter, api) {
    this.root=root;this.chapter=chapter;this.id=chapter.id;this.api=api;
    this.inkOpen=false;this.inkTool={...DEFAULT_INK};this.inkHistory=new Map();this.inkPending=null;
    this.panes=new Map();this.docFilter="all";this.disposed=false;this.expanded=null;this.stackBeforeExpand=0;
    const base={id:"workspace:"+this.id,type:"workspace",chapterId:this.id,openIds:[],activeId:null,split:70,materialView:"grid",stackScroll:0};
    this.prefs={...base,...api.get(base.id)};
    root.innerHTML=layoutHTML(subject,chapter,api.get(syllabusId(chapter.id))?.status||"not-started");
    this.grid=root.querySelector("#workspace-grid");
    this.stack=root.querySelector("#document-stack");
    // Pause canvas work for documents outside the outer document-stack viewport.
    this.paneObserver=new IntersectionObserver(entries=>{
      for(const entry of entries)this.panes.get(entry.target.dataset.materialId)?.setInView(entry.isIntersecting);
    },{root:this.stack,rootMargin:"90px 0px",threshold:0});
    this.content=root.querySelector("#workspace-content");
    this.documentShell=root.querySelector("#document-shell");
    this.split=root.querySelector("#workspace-split");
    this.paneHeight=root.querySelector("#pane-height");
    this.setSplit(this.prefs.split,false);
    this.materials=new MaterialsHub(root.querySelector("#materials-host"),this.id,{
      all:api.all,commit:api.commit,view:this.prefs.materialView,
      setView:view=>this.updatePrefs({materialView:view}),back:()=>this.hideMaterials(),
      open:material=>this.openMaterial(material),rename:material=>this.renameMaterial(material),
      remove:material=>this.removeMaterial(material)
    });
    this.answers=new AnswerBank(root.querySelector("#answer-bank"),this.id,{
      all:api.all,commit:api.commit,page:()=>this.activePane()?.state.page,count:()=>this.activePane()?.count,
      jump:page=>this.jump(page)
    });
    this.bindEvents();
    for(const id of this.prefs.openIds){
      const material=api.get(id);
      if(material?.type==="material"&&material.chapterId===this.id&&OPEN_KINDS.includes(material.kind))this.addPane(material);
    }
    const openIds=[...this.panes.keys()];
    this.prefs.openIds=openIds;
    this.prefs.activeId=openIds.includes(this.prefs.activeId)?this.prefs.activeId:openIds[0]||null;
    this.select(this.prefs.activeId,false);
    this.applyFilter();
    requestAnimationFrame(()=>{if(!this.disposed)this.stack.scrollTop=this.prefs.stackScroll||0;});
  }
  updatePrefs(fields) {
    this.prefs=updateRecord(this.prefs,fields);
    const snapshot={...this.prefs,openIds:[...this.prefs.openIds]};
    return this.api.commit({put:[snapshot]}).catch(error=>{toast("Workspace settings could not be saved. "+error.message,true);});
  }
  activePane(){return this.panes.get(this.prefs.activeId)||null;}
  renderEmpty(){
    this.stack.querySelector(".document-empty")?.remove();
    if(![...this.panes.values()].some(p=>!p.root.hidden)){
      this.stack.insertAdjacentHTML("beforeend",`<div class="document-empty"><div class="empty-icon">${icon("file",36)}</div><h3>No documents open</h3><p class="muted">Open supported files from your chapter’s Materials Hub or change the file type filter.</p><button id="empty-open-materials" class="button primary" type="button">${icon("folder",17)} Open Materials</button></div>`);
      this.stack.querySelector("#empty-open-materials").addEventListener("click",()=>this.showMaterials());
    }
  }
  addPane(material){
    if(this.panes.has(material.id))return this.panes.get(material.id);
    this.stack.querySelector(".document-empty")?.remove();
    const id=material.id;
    const saved=this.api.get(viewerId(id));
    const Pane=material.kind==="video"?VideoPane:["word","ppt","text"].includes(material.kind)?OfficePane:DocumentPane;
    const pane=new Pane(material,{...DEFAULT_VIEW,...saved?.state},{
      select:()=>this.select(id),expand:()=>this.toggleExpand("doc:"+id),close:()=>this.closePane(id),
      save:state=>this.saveViewer(id,state),update:()=>{if(this.prefs.activeId===id)this.updateToolbar();},
      highlights:()=>this.api.all("highlight").filter(h=>h.materialId===id),
      inkRecords:()=>this.api.all("ink").filter(r=>r.materialId===id),inkChange:change=>this.changeInk(id,change)
    });
    this.panes.set(id,pane);this.stack.append(pane.root);this.paneObserver.observe(pane.root);pane.open();return pane;
  }
  saveViewer(materialId,state){
    if(!this.api.get(materialId)||this.deleting===materialId)return;
    const prev=this.api.get(viewerId(materialId))||{id:viewerId(materialId),type:"viewer",chapterId:this.id,materialId};
    this.api.commit({put:[updateRecord(prev,{state:{...state}})]}).catch(error=>toast("Reading position could not be saved. "+error.message,true));
  }
  select(id,persist=true){
    if(id&&!this.panes.has(id))return;
    const changed=this.prefs.activeId!==id;
    this.prefs.activeId=id;
    for(const [key,pane] of this.panes)pane.setSelected(key===id);
    this.answers.setDocument(this.activePane());
    if(changed||!persist){
      this.root.querySelector("#pdf-search").value=this.activePane()?.searchResult.query||"";
      this.paneHeight.value=String(this.activePane()?.state.paneHeight||100);
    }
    this.updateToolbar();
    if(changed&&persist){this.updatePrefs({activeId:id});if(id)this.recordRecent(id);}
  }
  // Only deliberate material opens/selections count, not background rendering.
  recordRecent(materialId){
    if(!this.api.get(materialId)||this.deleting===materialId)return;
    const id=recentId(materialId),prev=this.api.get(id)||{id,type:"recent-material",chapterId:this.id,materialId};
    this.api.commit({put:[updateRecord(prev,{openedAt:Date.now()})]}).catch(error=>toast("Recent material could not be saved. "+error.message,true));
  }
  openMaterial(material){
    if(this.disposed)return;
    if(this.expanded)this.toggleExpand(this.expanded);
    this.hideMaterials();
    if(this.docFilter!=="all"&&this.docFilter!==material.kind)this.docFilter="all";
    const pane=this.addPane(material);
    this.select(material.id,false);
    this.applyFilter();
    this.updatePrefs({openIds:[...this.panes.keys()],activeId:material.id});
    this.recordRecent(material.id);
    pane.root.scrollIntoView({block:"nearest",behavior:document.documentElement.dataset.motion==="off"||window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  async addVideo(url){
    const id=parseYouTubeId(url);if(!id){toast("Enter a valid YouTube video link.",true);return;}
    const existing=this.api.all("material").find(m=>m.chapterId===this.id&&m.kind==="video"&&parseYouTubeId(m.url)===id);
    if(existing){this.openMaterial(existing);return;}
    const name=await askName({title:"Name this video",initial:"Lecture",field:"Video title"});if(name===null||this.disposed)return;
    const material=createRecord("material",{chapterId:this.id,kind:"video",name,url:"https://www.youtube.com/watch?v="+id,size:0,favourite:false});
    await this.api.commit({put:[material]});if(!this.disposed)this.openMaterial(material);
  }
  closePane(id,{save=true,persist=true}={}){
    const pane=this.panes.get(id);if(!pane)return;
    if(this.expanded==="doc:"+id)this.toggleExpand(this.expanded);
    this.paneObserver.unobserve(pane.root);pane.destroy({save});this.panes.delete(id);
    if(this.prefs.activeId===id)this.select(null,false);
    this.applyFilter();
    if(persist)this.updatePrefs({openIds:[...this.panes.keys()],activeId:this.prefs.activeId});
  }
  renameMaterial(material){this.panes.get(material.id)?.rename(material);this.answers.refreshName(material);this.updateToolbar();}
  async removeMaterial(material){
    const id=material.id;
    if(this.inkPending)await this.inkPending;
    const previous={...this.prefs,openIds:[...this.prefs.openIds]};
    const wasOpen=this.panes.has(id);
    this.deleting=id;
    this.closePane(id,{save:false,persist:false});
    const images=this.api.all("answer-image").filter(r=>r.materialId===id).map(r=>r.id);
    const related=[...this.api.all("answer"),...this.api.all("highlight"),...this.api.all("ink")].filter(r=>r.materialId===id).map(r=>r.id);
    const updated=updateRecord(this.prefs,{openIds:[...this.panes.keys()],activeId:this.prefs.activeId});
    try{
      await this.api.commit({put:[updated],remove:[id,viewerId(id),recentId(id),...related,...images],removeFiles:[id,...images]});
      this.prefs=updated;this.answers.forget(id);this.inkHistory.delete(id);
      toast("Material deleted");
    }catch(error){
      this.prefs=previous;
      if(wasOpen){this.addPane(material);this.select(previous.activeId,false);}
      throw error;
    }finally{this.deleting=null;}
  }
  showMaterials(){
    if(this.disposed)return;
    this.content.hidden=true;this.materials.show();this.root.querySelector("#open-materials").setAttribute("aria-pressed","true");
  }
  hideMaterials(){
    this.materials.hide();this.content.hidden=false;this.root.querySelector("#open-materials").setAttribute("aria-pressed","false");
    for(const pane of this.panes.values())pane.schedule();
  }
  setSplit(value,save=true){
    value=clamp(Number(value)||70,50,85);
    this.grid.style.setProperty("--document-share",value+"%");
    this.grid.style.setProperty("--utility-share",(100-value)+"%");
    this.split.value=String(value);this.root.querySelector("#split-label").textContent=value+"%";
    if(save)this.updatePrefs({split:value});
  }
// ===== WS 02. CONTROLLER & PERSISTENT WORKSPACE STATE — END =====

// ===== WS 03. EXPANSION, TOOLBAR AND ACTIVE DOCUMENT — START =====
  toggleExpand(key){
    const previous=this.expanded;
    this.expanded=previous===key?null:key;
    if(!previous&&this.expanded)this.stackBeforeExpand=this.stack.scrollTop;
    if(this.expanded?.startsWith("doc:"))this.select(this.expanded.slice(4));
    this.grid.classList.toggle("expanded",!!this.expanded);
    this.grid.dataset.expanded=this.expanded||"";
    const documentExpanded=this.expanded?.startsWith("doc:");
    this.documentShell.hidden=!!this.expanded&&!documentExpanded;
    this.root.querySelector("#workspace-utilities").hidden=!!documentExpanded;
    this.root.querySelector("#notes-panel").hidden=this.expanded==="answers";
    this.root.querySelector("#answer-panel").hidden=this.expanded==="notes";
    for(const [id,pane] of this.panes){
      pane.root.hidden=!!documentExpanded&&this.expanded!=="doc:"+id||(!documentExpanded&&this.docFilter!=="all"&&pane.material.kind!==this.docFilter);
      pane.setExpanded(this.expanded==="doc:"+id);
    }
    for(const [id,name] of [["notes","notes panel"],["answers","answer bank"]]){
      const b=this.root.querySelector("#expand-"+id);
      const on=this.expanded===id;
      b.innerHTML=icon(on?"minimize":"expand",19);
      b.setAttribute("aria-label",(on?"Restore ":"Expand ")+name);b.title=(on?"Restore ":"Expand ")+name;
    }
    if(documentExpanded)this.stack.scrollTop=0;
    else if(!this.expanded)requestAnimationFrame(()=>{if(!this.disposed)this.stack.scrollTop=this.stackBeforeExpand;});
    this.updateToolbar();
  }
  // Filter only the visible panes; all open material state remains saved.
  applyFilter(){
    for(const btn of this.root.querySelectorAll("[data-doc-filter]"))btn.setAttribute("aria-pressed",String(btn.dataset.docFilter===this.docFilter));
    for(const [id,pane] of this.panes)pane.root.hidden=this.expanded?.startsWith("doc:")?this.expanded!=="doc:"+id:this.docFilter!=="all"&&pane.material.kind!==this.docFilter;
    if(!this.activePane()||this.activePane().root.hidden)this.select([...this.panes].find(([,p])=>!p.root.hidden)?.[0]||null,false);
    this.renderEmpty();
  }
  updateToolbar(){
    if(this.disposed)return;
    const pane=this.activePane();
    const ready=!!pane?.ready;const pdf=ready&&pane.material.kind==="pdf";
    const office=ready&&["word","ppt","text"].includes(pane.material.kind);
    const height=pane?.state.paneHeight||100;
    this.paneHeight.disabled=!pane||!!this.expanded;
    if(document.activeElement!==this.paneHeight)this.paneHeight.value=String(height);
    this.root.querySelector("#pane-height-label").textContent=height+"%";
    const label=this.root.querySelector("#active-document-label");
    label.textContent=pane?.material.name||"No document selected";label.title=label.textContent;
    this.root.querySelector("#zoom-label").textContent=ready?Math.round(pane.actualScale*100)+"%":"—";
    const input=this.root.querySelector("#page-input");
    input.disabled=!ready||(office&&pane.material.kind!=="ppt");input.max=pane?.count||1;
    if(document.activeElement!==input)input.value=String(pane?.state.page||1);
    this.root.querySelector("#page-total").textContent="/ "+(pane?.count||"—");
    this.root.querySelector("#pdf-search").disabled=!pdf;
    const result=pane?.searchResult;
    this.root.querySelector("#search-status").textContent=result?.status||"";
    for(const button of this.root.querySelectorAll("[data-tool]")){
      const action=button.dataset.tool;
      button.disabled=!ready||(office&&["rotate","fit-page"].includes(action))||
        (office&&pane.material.kind!=="ppt"&&["prev","next","jump"].includes(action))||
        (["search","search-prev","search-next","highlight","clear-highlights"].includes(action)&&!pdf)||
        (["search-prev","search-next"].includes(action)&&!result?.pages.length)||
        (action==="prev"&&pane.state.page<=1)||(action==="next"&&pane.state.page>=pane.count);
      if(["fit-width","fit-page"].includes(action))button.setAttribute("aria-pressed",String(ready&&pane.state.mode===action));
    }
    this.updateInkTools();
  }
  jump(page){if(!this.activePane()?.jump(Number(page)))toast("Enter a valid page number.",true);}
  async toolbarAction(action){
    const pane=this.activePane();if(!pane?.ready)return;
    if(action==="zoom-in")pane.zoom(.15);
    else if(action==="zoom-out")pane.zoom(-.15);
    else if(action==="rotate")pane.rotate();
    else if(action==="fit-width"||action==="fit-page")pane.setMode(action);
    else if(action==="prev")this.jump(pane.state.page-1);
    else if(action==="next")this.jump(pane.state.page+1);
    else if(action==="jump")this.jump(this.root.querySelector("#page-input").value);
    else if(action==="search")pane.search(this.root.querySelector("#pdf-search").value);
    else if(action==="search-prev")pane.searchMove(-1);
    else if(action==="search-next")pane.searchMove(1);
    else if(action==="highlight"){
      const mark=pane.captureHighlight();
      if(!mark){toast("Select text on one page of the active PDF, then click Highlight.",true);return;}
      const record=createRecord("highlight",{...mark,chapterId:this.id,materialId:pane.material.id});
      try{await this.api.commit({put:[record]});pane.refreshHighlights();window.getSelection()?.removeAllRanges();toast("Highlight saved");}
      catch(error){toast("Highlight could not be saved. "+error.message,true);}
    }else if(action==="clear-highlights"){
      const ids=this.api.all("highlight").filter(h=>h.materialId===pane.material.id&&h.page===pane.state.page).map(h=>h.id);
      if(!ids.length){toast("No saved highlights on this page");return;}
      if(await confirmAction("Clear page highlights?","Saved highlights on the current page will be removed. Other pages are unchanged.","Clear")&&!this.disposed){
        try{await this.api.commit({remove:ids});pane.refreshHighlights();toast("Page highlights cleared");}
        catch(error){toast("Highlights could not be removed. "+error.message,true);}
      }
    }
    this.updateToolbar();
  }
  // ===== WS 04. OPTIONAL PDF DRAWING TOOLBOX & UNDO HISTORY — START =====
  historyFor(id){
    if(!this.inkHistory.has(id))this.inkHistory.set(id,{undo:[],redo:[]});
    return this.inkHistory.get(id);
  }
  updateInkTools(){
    if(this.disposed)return;
    const pane=this.activePane(),pdf=!!pane?.ready&&pane.material.kind==="pdf";
    const toggle=this.root.querySelector("#ink-toggle"),box=this.root.querySelector("#ink-toolbox");
    if(!pdf)this.inkOpen=false;
    toggle.disabled=!pdf;toggle.setAttribute("aria-expanded",String(this.inkOpen));
    box.hidden=!this.inkOpen;
    for(const [id,p] of this.panes)p.setInkTool?.({...this.inkTool,mode:this.inkOpen&&id===pane?.material.id?this.inkTool.mode:"off",busy:!!this.inkPending});
    if(!this.inkOpen)return;
    const history=this.historyFor(pane.material.id);
    for(const b of box.querySelectorAll("[data-ink-mode]"))b.setAttribute("aria-pressed",String(b.dataset.inkMode===this.inkTool.mode));
    for(const b of box.querySelectorAll("[data-ink-action]"))b.disabled=!!this.inkPending||
      (b.dataset.inkAction==="undo"&&!history.undo.length)||(b.dataset.inkAction==="redo"&&!history.redo.length);
  }
  toggleInk(open){
    this.inkOpen=open;this.inkTool.mode=open?"pen":"off";this.updateInkTools();
  }
  async applyInk(id,action,direction="new"){
    if(this.inkPending||this.disposed||this.deleting===id||!this.api.get(id))return;
    const history=this.historyFor(id);
    const reverse=direction==="undo";
    const puts=reverse?action.removed:action.added,removes=reverse?action.added:action.removed;
    const pending=this.api.commit({put:puts,remove:removes.map(r=>r.id)});
    this.inkPending=pending.catch(()=>{});this.updateInkTools();
    try{
      await pending;
      if(direction==="undo"){history.undo.pop();history.redo.push(action);}
      else if(direction==="redo"){history.redo.pop();history.undo.push(action);}
      else{history.undo.push(action);history.redo=[];}
      if(history.undo.length>50)history.undo.shift();
    }catch(error){toast("Drawing could not be saved. "+error.message,true);}
    finally{
      this.inkPending=null;this.panes.get(id)?.refreshInk?.();this.updateInkTools();
    }
  }
  changeInk(id,change){
    if(this.inkPending||this.prefs.activeId!==id||!this.inkOpen)return;
    const added=change.stroke&&validInk(change.stroke)?[createRecord("ink",{...change.stroke,chapterId:this.id,materialId:id})]:[];
    const removalIds=new Set(change.remove||[]);
    const removed=this.api.all("ink").filter(r=>r.materialId===id&&removalIds.has(r.id));
    if(added.length||removed.length)this.applyInk(id,{added,removed});
  }
  async inkAction(action){
    const pane=this.activePane();if(!pane?.ready||pane.material.kind!=="pdf"||this.inkPending)return;
    const id=pane.material.id,history=this.historyFor(id);
    if(action==="undo"&&history.undo.length)this.applyInk(id,history.undo.at(-1),"undo");
    else if(action==="redo"&&history.redo.length)this.applyInk(id,history.redo.at(-1),"redo");
    else if(action==="clear"){
      const page=pane.state.page;
      if(!this.api.all("ink").some(r=>r.materialId===id&&r.page===page)){toast("No drawings on this page");return;}
      if(await confirmAction("Clear page drawings?","Only freehand drawings on this page will be removed. Text highlights are unchanged.","Clear")&&!this.disposed){
        const removed=this.api.all("ink").filter(r=>r.materialId===id&&r.page===page);
        if(removed.length)this.applyInk(id,{added:[],removed});
      }
    }
  }
  // ===== WS 04. OPTIONAL PDF DRAWING TOOLBOX & UNDO HISTORY — END =====
  bindEvents(){
    this.root.querySelector("#ink-toggle").addEventListener("click",()=>this.toggleInk(!this.inkOpen));
    this.root.querySelector("#ink-close").addEventListener("click",()=>this.toggleInk(false));
    this.root.querySelector("#ink-color").addEventListener("input",e=>{this.inkTool.color=e.target.value;this.updateInkTools();});
    this.root.querySelector("#ink-width").addEventListener("input",e=>{this.inkTool.width=Number(e.target.value);this.root.querySelector("#ink-width-label").textContent=e.target.value;this.updateInkTools();});
    this.root.querySelector("#ink-toolbox").addEventListener("click",e=>{
      const mode=e.target.closest("[data-ink-mode]");if(mode){this.inkTool.mode=mode.dataset.inkMode;this.updateInkTools();}
      const action=e.target.closest("[data-ink-action]");if(action&&!action.disabled)this.inkAction(action.dataset.inkAction);
    });
    this.root.querySelector("#add-video").addEventListener("click",async()=>{const url=await askName({title:"Add YouTube video",field:"YouTube URL or ID",check:v=>parseYouTubeId(v)?"":"Enter a valid YouTube video link."});if(url!==null)try{await this.addVideo(url);}catch(err){toast(err.message,true);}});
    this.root.querySelector("#open-materials").addEventListener("click",()=>this.materials.visible?this.hideMaterials():this.showMaterials());
    this.root.querySelector("#expand-notes").addEventListener("click",()=>this.toggleExpand("notes"));
    this.root.querySelector("#expand-answers").addEventListener("click",()=>this.toggleExpand("answers"));
    this.split.addEventListener("input",event=>this.setSplit(event.target.value,false));
    this.split.addEventListener("change",event=>this.setSplit(event.target.value));
    this.paneHeight.addEventListener("input",event=>{
      this.activePane()?.setPaneHeight(event.target.value,false);
      this.root.querySelector("#pane-height-label").textContent=event.target.value+"%";
    });
    this.paneHeight.addEventListener("change",event=>this.activePane()?.setPaneHeight(event.target.value,true));
    this.content.addEventListener("click",event=>{
      const filter=event.target.closest("[data-doc-filter]");if(filter){if(this.expanded)this.toggleExpand(this.expanded);this.docFilter=filter.dataset.docFilter;this.applyFilter();return;}
      const tool=event.target.closest("[data-tool]");if(tool&&!tool.disabled)this.toolbarAction(tool.dataset.tool);
    });
    this.content.querySelector('[data-tool="highlight"]').addEventListener("pointerdown",event=>event.preventDefault());
    this.content.querySelector("#page-input").addEventListener("keydown",event=>{if(event.key==="Enter"){this.jump(event.target.value);event.target.blur();}});
    this.content.querySelector("#pdf-search").addEventListener("keydown",event=>{if(event.key==="Enter")this.toolbarAction("search");});
    this.stack.addEventListener("scroll",()=>{
      if(this.expanded||this.materials.visible)return;
      clearTimeout(this.stackTimer);
      this.stackTimer=setTimeout(()=>{if(!this.disposed)this.updatePrefs({stackScroll:this.stack.scrollTop});},250);
    },{passive:true});
    this.visibilityHandler=()=>{if(document.hidden)for(const pane of this.panes.values())pane.saveNow();};
    document.addEventListener("visibilitychange",this.visibilityHandler);
  }
  destroy(){
    if(this.disposed)return;
    clearTimeout(this.stackTimer);
    if(!this.expanded&&!this.materials.visible)this.updatePrefs({stackScroll:this.stack.scrollTop});
    this.disposed=true;
    this.paneObserver.disconnect();
    this.materials.dispose();this.answers.dispose();
    for(const pane of this.panes.values())pane.destroy();
    this.panes.clear();
    document.removeEventListener("visibilitychange",this.visibilityHandler);
  }
}
// ===== WS 03. EXPANSION, TOOLBAR AND ACTIVE DOCUMENT — END =====
