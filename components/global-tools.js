// ===== GLOBAL TOOLS 01. TABS BAR LIBRARY & STUDY CONTEXT — START =====
import { StudyTools } from "./study-tools.js";
import { icon } from "./icons.js";
import { escapeHTML as e,toast } from "./ui.js";
export class GlobalTools {
  constructor(host,api){
    this.host=host;this.api=api;this.scope=null;this.controller=null;this.expanded=false;
    host.addEventListener("cancel",ev=>{ev.preventDefault();this.close();});
  }
  show(preferred){
    const chapter=this.api.currentChapter();
    const scope=preferred||chapter?.id||"personal";
    this.mount(scope);
    if(!this.host.open)this.host.showModal();
  }
  mount(scope){
    if(this.controller&&this.scope===scope){
      const chapters=this.api.all("chapter");const subjects=this.api.all("subject");
      const select=this.host.querySelector("#tool-scope");const available=chapters.filter(c=>subjects.some(s=>s.id===c.subjectId&&!s.archived));
      select.innerHTML='<option value="personal">Personal tools</option>'+available.map(c=>`<option value="${e(c.id)}">${e(subjects.find(s=>s.id===c.subjectId)?.name)} / ${e(c.name)}</option>`).join("");select.value=scope;this.controller.open("library");return;
    }
    this.controller?.dispose();this.scope=scope;this.expanded=false;this.host.classList.remove("tool-dialog-expanded");
    const subjects=this.api.all("subject").filter(s=>!s.archived);
    const chapters=this.api.all("chapter").filter(c=>subjects.some(s=>s.id===c.subjectId));
    const options=chapters.map(c=>`<option value="${e(c.id)}">${e(subjects.find(s=>s.id===c.subjectId)?.name)} / ${e(c.name)}</option>`).join("");
    this.host.innerHTML=`<div class="global-tool-heading"><div><h2>Study Tools</h2><p class="muted small">Choose where your tool data is saved.</p></div><button id="global-tools-close" class="icon-button" aria-label="Close Tools">×</button></div><label class="global-tool-scope">Study context<select id="tool-scope"><option value="personal">Personal tools</option>${options}</select></label><div id="tool-dock" class="tool-dock panel"></div><section id="tool-panel" class="panel tool-panel" hidden><div class="section-heading compact"><h2 id="tool-title">Tool library</h2><div class="icon-actions"><button id="expand-tool" class="icon-button" aria-label="Expand study tool">${icon("expand",19)}</button><button id="close-tool" class="icon-button" aria-label="Back to tool library">${icon("back",19)}</button></div></div><div id="tool-content"></div></section>`;
    const select=this.host.querySelector("#tool-scope");select.value=scope;select.addEventListener("change",()=>this.mount(select.value));
    this.host.querySelector("#global-tools-close").addEventListener("click",()=>this.close());
    this.controller=new StudyTools(this.host,scope,{
      ...this.api,active:"library",setActive:()=>{},
      openVideo:scope==="personal"?null:async url=>{try{this.close();await this.api.openVideo(scope,url);}catch(err){toast(err.message,true);}},
      onExpand:()=>{this.expanded=!this.expanded;this.host.classList.toggle("tool-dialog-expanded",this.expanded);this.controller.setExpanded(this.expanded,false);},
      onClose:()=>{this.controller.open("library");}
    });
  }
  close(){if(this.host.open){this.controller?.open("library",false);this.host.close();this.api.onClose?.();}}
  dispose(){this.controller?.dispose();this.controller=null;this.scope=null;this.close();}
}
// ===== GLOBAL TOOLS 01. TABS BAR LIBRARY & STUDY CONTEXT — END =====
