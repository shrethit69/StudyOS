// ===== VIDEO 01. ONLINE VIDEO IN THE DOCUMENT STACK — START =====
import { icon } from "./icons.js";
import { escapeHTML as e } from "./ui.js";
import { parseYouTubeId } from "../tools/reference.js";
export class VideoPane {
  constructor(material,state,cb){
    this.material=material;this.cb=cb;this.state={paneHeight:100,...state};
    this.ready=false;this.count=0;this.searchResult={query:"",pages:[],status:""};this.root=document.createElement("section");
    this.root.className="document-pane video-pane";this.root.dataset.materialId=material.id;
    this.root.innerHTML=`<header class="document-header"><button type="button" class="document-select"><span class="document-kind">${icon("video",17)}</span><span class="document-name">${e(material.name)}</span></button><span class="muted small">Online video</span><button class="icon-button doc-expand" aria-label="Expand document" title="Expand document">${icon("expand",18)}</button><button class="icon-button doc-close" aria-label="Close document" title="Close document">×</button></header><div class="video-pane-body"><div class="video-frame"></div><div class="video-pane-actions"><button class="button secondary video-load">Load video</button><button class="button secondary video-unload" hidden>Stop video</button><a class="button secondary video-external" target="_blank" rel="noopener noreferrer">Open on YouTube</a></div><p class="muted small video-status">Internet required. Press Load video to start.</p></div>`;
    this.id=parseYouTubeId(material.url);this.frame=this.root.querySelector(".video-frame");
    const link=this.root.querySelector(".video-external");if(this.id)link.href="https://www.youtube.com/watch?v="+this.id;else link.hidden=true;
    this.root.querySelector(".document-select").addEventListener("click",()=>cb.select());
    this.root.querySelector(".doc-expand").addEventListener("click",()=>cb.expand());
    this.root.querySelector(".doc-close").addEventListener("click",()=>cb.close());
    this.root.querySelector(".video-load").addEventListener("click",()=>{cb.select();this.load();});
    this.root.querySelector(".video-unload").addEventListener("click",()=>this.stop());
    this.root.addEventListener("pointerdown",ev=>{if(!ev.target.closest(".doc-expand,.doc-close"))cb.select();});
    this.setPaneHeight(this.state.paneHeight,false);
  }
  load(){
    if(!this.id){this.root.querySelector(".video-status").textContent="Invalid YouTube video link. Remove it and add a valid video.";return;}
    const f=document.createElement("iframe");f.title=this.material.name;f.src="https://www.youtube-nocookie.com/embed/"+this.id+"?rel=0";f.allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";this.frame.replaceChildren(f);
    this.root.querySelector(".video-load").hidden=true;this.root.querySelector(".video-unload").hidden=false;
    this.root.querySelector(".video-status").textContent="If embedding is blocked, use Open on YouTube.";
  }
  stop(){this.frame.replaceChildren();this.root.querySelector(".video-load").hidden=false;this.root.querySelector(".video-unload").hidden=true;}
  open(){this.cb.update();}
  setSelected(v){this.root.classList.toggle("document-selected",v);this.root.querySelector(".document-select").setAttribute("aria-pressed",String(v));}
  setPaneHeight(value,save=true){this.state.paneHeight=Math.max(50,Math.min(180,Number(value)||100));this.root.style.setProperty("--pane-height",this.state.paneHeight+"%");if(save)this.saveNow();}
  setExpanded(v){const b=this.root.querySelector(".doc-expand");b.innerHTML=icon(v?"minimize":"expand",18);b.setAttribute("aria-label",v?"Restore document":"Expand document");b.title=v?"Restore document":"Expand document";}
  rename(material){this.material=material;this.root.querySelector(".document-name").textContent=material.name;}
  setInView(){} schedule(){} jump(){return false;}
  saveNow(){this.cb.save({...this.state});}
  destroy({save=true}={}){if(save)this.saveNow();this.stop();this.root.remove();}
}
// ===== VIDEO 01. ONLINE VIDEO IN THE DOCUMENT STACK — END =====
