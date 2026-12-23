// ===== OFFICE 04. SHARED WORKSPACE PANE — START =====
import {readMaterialFile} from "../storage/database.js";
import {TYPE_LABELS} from "../storage/material-types.js";
import {escapeHTML as e} from "./ui.js";
import {icon} from "./icons.js";
import {readOffice} from "./office-reader.js";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export class OfficePane{
  constructor(material,state,cb){
    this.material=material;this.cb=cb;this.state={page:1,offset:0,zoom:1,mode:"fit-width",paneHeight:100,...state};
    this.ready=false;this.count=0;this.actualScale=1;this.searchResult={query:"",pages:[],status:""};this.urls=[];this.destroyed=false;
    this.root=document.createElement("section");this.root.className="document-pane office-pane";this.root.dataset.materialId=material.id;
    this.root.innerHTML=`<header class="document-header"><button class="document-select" type="button"><span class="document-kind">${icon("file",17)}</span><span class="document-name">${e(material.name)}</span></button><span class="document-page-label muted small">Loading…</span><button class="icon-button doc-download" title="Download original" aria-label="Download original">↓</button><button class="icon-button doc-expand" aria-label="Expand document" title="Expand document">${icon("expand",18)}</button><button class="icon-button doc-close" aria-label="Close document" title="Close document">×</button></header><div class="office-hint">${e(TYPE_LABELS[material.kind])} · read-only preview · advanced formatting may differ</div><div class="viewer-scroll office-scroll" tabindex="0"><div class="document-loading">Opening document…</div></div>`;
    this.scroll=this.root.querySelector(".viewer-scroll");this.label=this.root.querySelector(".document-page-label");
    this.root.addEventListener("pointerdown",ev=>{if(!ev.target.closest(".doc-close,.doc-expand,.doc-download"))cb.select();});
    this.root.querySelector(".document-select").onclick=()=>cb.select();this.root.querySelector(".doc-expand").onclick=()=>cb.expand();this.root.querySelector(".doc-close").onclick=()=>cb.close();
    this.root.querySelector(".doc-download").onclick=async()=>{const blob=await readMaterialFile(this.material.id);if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=this.material.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);};
    this.scroll.addEventListener("scroll",()=>this.schedule(),{passive:true});this.setPaneHeight(this.state.paneHeight,false);
  }
  async open(){
    try{
      const blob=await readMaterialFile(this.material.id);if(this.destroyed)return;if(!blob)throw new Error("File missing from local storage.");
      const pages=await readOffice(blob,this.material.kind,this.urls);
      if(this.destroyed){this.release();return;}
      this.pages=pages;this.count=pages.length;
      const body=document.createElement("div");body.className="office-document-body";body.append(...pages);this.scroll.replaceChildren(body);this.body=body;
      const previousPage=clamp(Number(this.state.page)||1,1,this.count),offset=Number(this.state.offset)||0;
      this.ready=true;this.applyZoom();this.state.page=previousPage;
      requestAnimationFrame(()=>{if(this.destroyed)return;this.scroll.scrollTop=(this.pages[previousPage-1].offsetTop)+offset;this.schedule();});
      this.updateLabel();this.cb.update();
    }catch(error){if(this.destroyed)return;this.release();this.scroll.innerHTML=`<div class="viewer-error"><strong>Unable to preview file</strong><p>${e(error.message)}</p><p>Use Download original to open it externally.</p></div>`;this.label.textContent="Error";this.cb.update();}
  }
  updateLabel(){this.label.textContent=this.material.kind==="ppt"?this.state.page+" / "+this.count:"Read only";}
  setSelected(v){this.root.classList.toggle("document-selected",v);this.root.querySelector(".document-select").setAttribute("aria-pressed",String(v));}
  setExpanded(v){const b=this.root.querySelector(".doc-expand");b.innerHTML=icon(v?"minimize":"expand",18);b.setAttribute("aria-label",v?"Restore document":"Expand document");b.title=v?"Restore document":"Expand document";}
  setPaneHeight(n,save=true){this.state.paneHeight=clamp(Number(n)||100,50,180);this.root.style.setProperty("--pane-height",this.state.paneHeight+"%");if(save)this.saveNow();}
  rename(m){this.material=m;this.root.querySelector(".document-name").textContent=m.name;}
  setInView(){} 
  schedule(){if(!this.ready||this.destroyed)return;clearTimeout(this.timer);this.timer=setTimeout(()=>{this.readPosition();this.saveNow();},150);}
  readPosition(){if(!this.pages?.length)return;let page=0;for(let i=0;i<this.pages.length;i++){if(this.pages[i].offsetTop<=this.scroll.scrollTop+30)page=i;else break;}this.state.page=page+1;this.state.offset=Math.max(0,this.scroll.scrollTop-(this.pages[page].offsetTop));this.updateLabel();this.cb.update();}
  jump(n){if(!this.ready||!Number.isInteger(n)||n<1||n>this.count)return false;this.scroll.scrollTop=this.pages[n-1].offsetTop;this.state.page=n;this.state.offset=0;this.updateLabel();this.cb.update();this.saveNow();return true;}
  applyZoom(){this.actualScale=clamp(Number(this.state.zoom)||1,.5,2.5);if(this.body){this.body.style.width=this.actualScale*100+"%";this.body.style.fontSize=14*this.actualScale+"px";}this.cb.update();}
  zoom(delta){this.state.mode="manual";this.state.zoom=clamp(this.actualScale+delta,.5,2.5);this.applyZoom();this.saveNow();}
  setMode(mode){this.state.mode=mode;this.state.zoom=1;this.applyZoom();this.saveNow();}
  saveNow(){if(this.ready&&!this.destroyed)this.cb.save({...this.state});}
  release(){for(const u of this.urls)URL.revokeObjectURL(u);this.urls=[];}
  destroy({save=true}={}){clearTimeout(this.timer);if(save){this.readPosition();this.saveNow();}this.destroyed=true;this.release();this.root.remove();}
}
// ===== OFFICE 04. SHARED WORKSPACE PANE — END =====
