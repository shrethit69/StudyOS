// ===== TOOLS 01. TOOL CATALOGUE AND PINNED SHORTCUTS — START =====
import { icon } from "./icons.js";
import { escapeHTML as e, toast } from "./ui.js";
import { updateRecord } from "../storage/database.js";
import { mountConverter,mountGraph,mountEquation,mountFormulas } from "../tools/engineering.js";
import { StudyTimer,mountTimer,mountSketch,mountTasks,mountRevision } from "../tools/productivity.js";
import { mountYouTube,mountDictionary } from "../tools/reference.js";

const CATALOGUE=[
  {id:"converter",name:"Unit Converter",short:"Units",icon:"ruler",category:"Engineering",mount:mountConverter},
  {id:"graph",name:"Graph Plotter",short:"Graph",icon:"graph",category:"Engineering",mount:mountGraph},
  {id:"equation",name:"Equation Editor",short:"Equation",icon:"sigma",category:"Engineering",mount:mountEquation},
  {id:"formulas",name:"Formula Library",short:"Formulas",icon:"book",category:"Engineering",mount:mountFormulas},
  {id:"sketch",name:"Sketchpad",short:"Sketch",icon:"pencil",category:"Writing",mount:mountSketch},
  {id:"timer",name:"Study Timer",short:"Timer",icon:"clock",category:"Productivity",mount:mountTimer},
  {id:"tasks",name:"Task List",short:"Tasks",icon:"tasks",category:"Productivity",mount:mountTasks},
  {id:"revision",name:"Revision Planner",short:"Revision",icon:"calendar",category:"Productivity",mount:mountRevision},
  {id:"youtube",name:"YouTube",short:"Video",icon:"video",category:"Reference",mount:mountYouTube},
  {id:"dictionary",name:"Dictionary",short:"Glossary",icon:"book",category:"Reference",mount:mountDictionary}
];
const DEFAULT_PINS=["converter","timer","sketch"];
const lookup=id=>CATALOGUE.find(t=>t.id===id);
const clone=value=>structuredClone(value);
// ===== TOOLS 01. TOOL CATALOGUE AND PINNED SHORTCUTS — END =====

// ===== TOOLS 02. PER-CHAPTER TOOL STATE & GLOBAL PREFERENCES — START =====
export class StudyTools {
  constructor(root,chapterId,api){
    this.root=root;this.chapterId=chapterId;this.api=api;this.states=new Map();this.disposed=false;this.suppressed=false;
    this.panel=root.querySelector("#tool-panel");this.dock=root.querySelector("#tool-dock");this.host=root.querySelector("#tool-content");
    this.title=root.querySelector("#tool-title");this.expandButton=root.querySelector("#expand-tool");
    this.pins=(api.get("tool-preferences")?.pins||DEFAULT_PINS).filter(id=>lookup(id));
    this.active=null;this.cleanup=null;this.mountAbort=null;
    this.timer=new StudyTimer(this.context("timer"));
    this.dock.addEventListener("click",ev=>{
      const id=ev.target.closest("[data-open-tool]")?.dataset.openTool;if(id)this.open(id);
    });
    this.expandButton.addEventListener("click",()=>api.onExpand());
    root.querySelector("#close-tool").addEventListener("click",()=>this.close());
    this.renderDock();
    if(api.active&&(api.active==="library"||lookup(api.active)))this.open(api.active,false);
  }
  recordId(id){return "tool:"+this.chapterId+":"+id;}
  stateRecord(id){
    if(!this.states.has(id)){
      const recordId=this.recordId(id);
      this.states.set(id,{id:recordId,type:"tool",chapterId:this.chapterId,toolId:id,state:{},...this.api.get(recordId)});
    }
    return this.states.get(id);
  }
  context(id,signal){
    return {
      host:this.host,chapterId:this.chapterId,all:this.api.all,get:this.api.get,commit:this.api.commit,
      signal,timer:this.timer,openVideo:this.api.openVideo,state:()=>this.stateRecord(id).state,
      update:async(patch,extra={})=>{
        const previous=this.stateRecord(id);
        // Clone snapshots before the queued write so a later drawing or edit cannot
        // mutate a record already waiting to be saved.
        const record=updateRecord(previous,{state:clone({...previous.state,...patch})});
        this.states.set(id,record);
        try{await this.api.commit({put:[record,...(extra.put||[])],remove:extra.remove||[]});return true;}
        catch(err){if(this.states.get(id)===record)this.states.set(id,previous);toast("Tool data could not be saved. "+err.message,true);return false;}
      }
    };
  }
  async togglePin(id){
    if(!lookup(id))return;
    const previous=this.pins;
    this.pins=this.pins.includes(id)?this.pins.filter(p=>p!==id):[...this.pins,id];
    const record=updateRecord(this.api.get("tool-preferences")||{id:"tool-preferences",type:"tool-preferences"},{pins:[...this.pins]});
    this.renderDock();
    try{await this.api.commit({put:[record]});}
    catch(err){this.pins=previous;this.renderDock();toast("Pin could not be saved. "+err.message,true);}
  }
  renderDock(){
    this.dock.innerHTML=`<div class="tool-dock-title"><strong>Study tools</strong><button type="button" class="filter-button" data-open-tool="library">${icon("layers",14)} All tools</button></div><div class="pinned-tools">${this.pins.map(lookup).map(t=>`<button type="button" class="tool-shortcut ${this.active===t.id?"selected":""}" data-open-tool="${t.id}" title="Open ${e(t.name)}" aria-label="Open ${e(t.name)}" aria-pressed="${this.active===t.id}">${icon(t.icon,19)}<span>${e(t.short)}</span></button>`).join("")||'<span class="muted small">Pin tools from the library.</span>'}</div>`;
  }
  stopMount(){
    if(this.cleanup){try{this.cleanup();}catch(err){console.warn("Tool cleanup",err);}this.cleanup=null;}
    this.mountAbort?.abort();this.mountAbort=null;
  }
  open(id,persist=true){
    if(this.disposed||(!lookup(id)&&id!=="library"))return;
    if(this.active===id&&!this.panel.hidden)return;
    this.stopMount();this.active=id;this.panel.hidden=this.suppressed;this.title.textContent=id==="library"?"Tool library":lookup(id).name;this.host.replaceChildren();
    this.mountAbort=new AbortController();
    try{
      if(id==="library")this.mountLibrary();
      else this.cleanup=lookup(id).mount(this.context(id,this.mountAbort.signal))||null;
    }catch(err){this.host.textContent="Unable to open tool. "+err.message;console.error("Tool error",err);}
    this.renderDock();
    if(persist)this.api.setActive(id);
  }
  close(){
    this.stopMount();this.active=null;this.panel.hidden=true;this.host.replaceChildren();
    this.renderDock();this.api.onClose();this.api.setActive(null);
  }
  setExpanded(expanded,suppressed){
    this.suppressed=suppressed;
    this.panel.hidden=suppressed||!this.active;
    this.expandButton.innerHTML=icon(expanded?"minimize":"expand",19);
    this.expandButton.setAttribute("aria-label",expanded?"Restore study tool":"Expand study tool");
    this.expandButton.title=expanded?"Restore study tool":"Expand study tool";
  }
// ===== TOOLS 02. PER-CHAPTER TOOL STATE & GLOBAL PREFERENCES — END =====

// ===== TOOLS 03. SEARCHABLE INTERACTIVE TOOL LIBRARY — START =====
  mountLibrary(){
    const h=this.host;
    h.innerHTML=`<div class="tool-form"><input id="tool-search" placeholder="Search study tools…" aria-label="Search tools"><div id="tool-categories" class="tool-actions">${["All","Engineering","Learning","Writing","Productivity","Reference"].map(category=>`<button type="button" class="filter-button" data-tool-category="${category}">${category}</button>`).join("")}</div><div id="tool-library-grid"></div></div>`;
    let category="All";const search=h.querySelector("#tool-search"),grid=h.querySelector("#tool-library-grid");
    const draw=()=>{
      h.querySelectorAll("[data-tool-category]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.toolCategory===category)));
      grid.innerHTML=CATALOGUE.filter(t=>(category==="All"||t.category===category)&&t.name.toLowerCase().includes(search.value.toLowerCase())).map(t=>`<article class="tool-library-card"><div class="tool-library-card-head">${icon(t.icon,21)}<button class="icon-button ${this.pins.includes(t.id)?"pinned":""}" type="button" data-pin-tool="${t.id}" aria-label="${this.pins.includes(t.id)?"Unpin":"Pin"} ${e(t.name)}" aria-pressed="${this.pins.includes(t.id)}" title="Pin or unpin">${icon("pin",17)}</button></div><strong>${e(t.name)}</strong><button type="button" class="button secondary small-button" data-library-open="${t.id}">Open</button></article>`).join("")||'<p class="muted small">No tools found.</p>';
    };
    search.addEventListener("input",draw);
    h.addEventListener("click",async ev=>{
      const filter=ev.target.closest("[data-tool-category]");if(filter){category=filter.dataset.toolCategory;draw();return;}
      const open=ev.target.closest("[data-library-open]");if(open){this.open(open.dataset.libraryOpen);return;}
      const pin=ev.target.closest("[data-pin-tool]");if(pin){await this.togglePin(pin.dataset.pinTool);if(this.active==="library"&&!this.disposed)draw();}
    },{signal:this.mountAbort.signal});
    draw();
  }
  dispose(){this.stopMount();this.timer.dispose();this.disposed=true;}
}
// ===== TOOLS 03. SEARCHABLE INTERACTIVE TOOL LIBRARY — END =====
