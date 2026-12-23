// ===== MAT 01. MATERIAL TYPES & FORMATTING — START =====
import { createRecord, updateRecord, readMaterialFile } from "../storage/database.js";
import { escapeHTML as e, askName, confirmAction, toast } from "./ui.js";
import { icon } from "./icons.js";

const icons={pdf:"file",image:"image",video:"video",link:"link"};
const labels={pdf:"PDF",image:"Image",video:"Video",link:"Link"};
const imageTypes={"png":"image/png","jpg":"image/jpeg","jpeg":"image/jpeg","webp":"image/webp","gif":"image/gif","bmp":"image/bmp","avif":"image/avif"};
function fileKind(file) {
  const ext=file.name.split(".").pop().toLowerCase();
  if(file.type==="application/pdf"||ext==="pdf")return {kind:"pdf",mime:"application/pdf"};
  if(Object.values(imageTypes).includes(file.type)||imageTypes[ext])return {kind:"image",mime:Object.values(imageTypes).includes(file.type)?file.type:imageTypes[ext]};
  return null;
}
function formatSize(size) {
  if(size>=1024*1024)return (size/1024/1024).toFixed(1)+" MB";
  if(size>=1024)return Math.round(size/1024)+" KB";
  return size+" B";
}
function isYouTube(host){return host==="youtu.be"||host==="youtube.com"||host.endsWith(".youtube.com");}
function safeURL(value){
  const parsed=new URL(value);
  if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw new Error("Use a normal http or https website address.");
  return parsed;
}
// ===== MAT 01. MATERIAL TYPES & FORMATTING — END =====

// ===== MAT 02. MATERIALS HUB LAYOUT AND EVENTS — START =====
export class MaterialsHub {
  constructor(host, chapterId, api) {
    this.host=host;this.chapterId=chapterId;this.api=api;
    this.view=api.view||"grid";this.filter="all";this.query="";this.urls=[];
    this.visible=false;this.disposed=false;this.generation=0;this.busy=false;
    host.innerHTML=`<section class="materials-panel panel" aria-label="Chapter materials">
      <div class="materials-heading"><div><h2>Materials</h2><p id="material-summary" class="muted small"></p></div>
        <div class="material-actions">
          <button type="button" class="button primary" data-material-action="upload">${icon("plus",16)} Upload files</button>
          <button type="button" class="button secondary" data-material-action="link">${icon("link",16)} Add link</button>
          <button type="button" class="button secondary" data-material-action="back">${icon("back",16)} Workspace</button>
        </div>
      </div>
      <input id="material-upload" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.pdf" multiple hidden>
      <form id="material-link-form" class="material-link-form" hidden>
        <h3>Add a video or website</h3>
        <label for="material-link-name">Name</label><input id="material-link-name" placeholder="e.g. Pelton wheel lecture" maxlength="150" required>
        <label for="material-link-url">Website address</label><input id="material-link-url" type="url" placeholder="https://…" required>
        <div class="material-actions"><button type="submit" class="button primary">Save link</button><button type="button" data-material-action="cancel-link" class="button secondary">Cancel</button></div>
      </form>
      <div class="material-filters">
        <input id="material-search" type="search" placeholder="Search chapter materials…" aria-label="Search materials">
        <div class="material-filter-buttons" role="group" aria-label="File type">
          ${[["all","All"],["pdf","PDFs"],["image","Images"],["video","Videos"],["link","Links"],["favourite","Favourites"]].map(([key,label])=>`<button type="button" class="filter-button" data-material-filter="${key}">${label}</button>`).join("")}
        </div>
        <div class="material-view-buttons" role="group" aria-label="View">
          <button type="button" class="filter-button" data-material-view="grid">Grid</button>
          <button type="button" class="filter-button" data-material-view="list">List</button>
        </div>
      </div>
      <div id="material-drop" class="material-drop">Drop PDF files or images here</div>
      <p id="material-status" class="muted small" role="status"></p>
      <div id="material-grid"></div>
    </section>`;
    this.grid=host.querySelector("#material-grid");
    this.status=host.querySelector("#material-status");
    this.fileInput=host.querySelector("#material-upload");
    this.linkForm=host.querySelector("#material-link-form");
    host.addEventListener("click",event=>this.click(event));
    host.querySelector("#material-search").addEventListener("input",event=>{this.query=event.target.value;this.render();});
    this.fileInput.addEventListener("change",()=>{const files=[...this.fileInput.files];this.fileInput.value="";this.upload(files);});
    this.linkForm.addEventListener("submit",event=>{event.preventDefault();this.addLink();});
    const drop=host.querySelector("#material-drop");
    drop.addEventListener("dragover",event=>{event.preventDefault();drop.classList.add("drag-over");});
    drop.addEventListener("dragleave",()=>drop.classList.remove("drag-over"));
    drop.addEventListener("drop",event=>{
      event.preventDefault();drop.classList.remove("drag-over");
      if(event.dataTransfer?.files?.length)this.upload([...event.dataTransfer.files]);
    });
  }
  items(){return this.api.all("material").filter(m=>m.chapterId===this.chapterId);}
  show(){this.visible=true;this.host.hidden=false;this.render();}
  hide(){this.visible=false;this.host.hidden=true;this.releaseURLs();}
  dispose(){this.disposed=true;this.hide();}
  releaseURLs(){this.generation++;for(const url of this.urls)URL.revokeObjectURL(url);this.urls=[];}
  message(message){if(!this.disposed)this.status.textContent=message;}
  async click(event) {
    if(this.disposed)return;
    const filter=event.target.closest("[data-material-filter]");
    if(filter){this.filter=filter.dataset.materialFilter;this.render();return;}
    const view=event.target.closest("[data-material-view]");
    if(view){this.view=view.dataset.materialView;this.api.setView(this.view);this.render();return;}
    const control=event.target.closest("[data-material-action]");
    if(!control)return;
    const action=control.dataset.materialAction;
    if(action==="back"){this.api.back();return;}
    if(action==="upload"){if(!this.busy)this.fileInput.click();return;}
    if(action==="link"||action==="cancel-link"){this.linkForm.hidden=action==="cancel-link"||!this.linkForm.hidden;return;}
    const material=this.items().find(m=>m.id===control.dataset.id);
    if(!material||this.busy)return;
    if(action==="open"){this.api.open(material);return;}
    this.busy=true;
    try{
      if(action==="favourite"){
        await this.api.commit({put:[updateRecord(material,{favourite:!material.favourite})]});
      }else if(action==="rename"){
        const name=await askName({title:"Rename material",initial:material.name,field:"Material name"});
        if(name===null||this.disposed)return;
        const renamed=updateRecord(material,{name});
        await this.api.commit({put:[renamed]});this.api.rename(renamed);
      }else if(action==="delete"){
        const yes=await confirmAction("Delete material?","This removes "+material.name+", its saved answers and highlights. Other materials and chapter notes stay unchanged.");
        if(!yes||this.disposed)return;
        await this.api.remove(material);
      }
      this.render();
    }catch(error){toast("Material change failed. "+error.message,true);}
    finally{this.busy=false;}
  }
// ===== MAT 02. MATERIALS HUB LAYOUT AND EVENTS — END =====

// ===== MAT 03. FILE UPLOAD AND LINK STORAGE — START =====
  async upload(files) {
    if(this.busy||this.disposed||!files.length)return;
    this.busy=true;this.message("Saving materials…");
    const records=[],blobs=[],skipped=[];
    for(const file of files){
      const info=fileKind(file);
      if(!info||!file.size){skipped.push(file.name);continue;}
      const record=createRecord("material",{chapterId:this.chapterId,name:file.name,kind:info.kind,mime:info.mime,size:file.size,favourite:false});
      records.push(record);blobs.push({id:record.id,blob:file.slice(0,file.size,info.mime)});
    }
    try{
      if(records.length){
        await this.api.commit({put:records,putFiles:blobs});
        // Ask the browser to protect its local data when supported; denial is safe.
        navigator.storage?.persist?.().catch(()=>{});
      }
      if(!this.disposed){
        this.filter="all";this.query="";this.host.querySelector("#material-search").value="";
        this.render();this.message(`${records.length} file(s) saved.${skipped.length?" Skipped unsupported or empty files: "+skipped.join(", "):""}`);
        if(skipped.length)toast("Some files were skipped. Only PDF and supported raster images can be uploaded.",true);
      }
    }catch(error){
      this.message("No files saved. Local storage may be full or unavailable.");
      toast("Upload failed. "+error.message,true);
    }finally{this.busy=false;}
  }
  async addLink() {
    if(this.busy||this.disposed)return;
    const name=this.host.querySelector("#material-link-name").value.trim();
    const value=this.host.querySelector("#material-link-url").value.trim();
    if(!name)return;
    this.busy=true;
    try{
      const parsed=safeURL(value);
      const record=createRecord("material",{chapterId:this.chapterId,name,kind:isYouTube(parsed.hostname)?"video":"link",url:parsed.href,size:0,favourite:false});
      await this.api.commit({put:[record]});
      if(!this.disposed){this.linkForm.reset();this.linkForm.hidden=true;this.filter="all";this.render();this.message("Link saved.");}
    }catch(error){toast("Could not save link. "+error.message,true);}
    finally{this.busy=false;}
  }
// ===== MAT 03. FILE UPLOAD AND LINK STORAGE — END =====

// ===== MAT 04. GALLERY & THUMBNAILS — START =====
  render() {
    if(this.disposed||!this.visible)return;
    this.releaseURLs();
    const gen=this.generation;
    const all=this.items();
    const items=all.filter(m=>(this.filter==="all"||this.filter===m.kind||(this.filter==="favourite"&&m.favourite))&&m.name.toLowerCase().includes(this.query.toLowerCase()));
    const bytes=all.reduce((sum,m)=>sum+(m.size||0),0);
    this.host.querySelector("#material-summary").textContent=all.length+" material(s) · "+formatSize(bytes)+" stored locally";
    for(const button of this.host.querySelectorAll("[data-material-filter]"))button.setAttribute("aria-pressed",String(button.dataset.materialFilter===this.filter));
    for(const button of this.host.querySelectorAll("[data-material-view]"))button.setAttribute("aria-pressed",String(button.dataset.materialView===this.view));
    this.grid.className=this.view==="list"?"material-list":"material-grid";
    this.grid.innerHTML=items.map(m=>{
      const isFile=m.kind==="pdf"||m.kind==="image";
      const canOpen=isFile||m.kind==="video";
      let external="";
      if(!isFile){try{external=safeURL(m.url).href;}catch{}}
      return `<article class="material-card" data-material-card="${e(m.id)}">
        <div class="material-card-top"><span class="type-tag">${labels[m.kind]||"File"}</span><button class="icon-button favourite-button ${m.favourite?"is-favourite":""}" type="button" data-material-action="favourite" data-id="${e(m.id)}" aria-pressed="${!!m.favourite}" aria-label="${m.favourite?"Unfavourite":"Favourite"} ${e(m.name)}" title="${m.favourite?"Unfavourite":"Favourite"}">${icon("star",19)}</button></div>
        <div class="material-preview ${m.kind}" data-preview="${e(m.id)}">${icon(icons[m.kind]||"file",34)}</div>
        <div class="material-details"><h3 title="${e(m.name)}">${e(m.name)}</h3><p class="muted small">${isFile?formatSize(m.size):m.kind==="video"?"YouTube · online":"Website · online"}</p></div>
        <div class="material-card-actions">
          ${canOpen?`<button class="button secondary" type="button" data-material-action="open" data-id="${e(m.id)}">Open</button>`:external?`<a class="button secondary" href="${e(external)}" target="_blank" rel="noopener noreferrer">Open link</a>`:""}
          <button class="icon-button" type="button" data-material-action="rename" data-id="${e(m.id)}" aria-label="Rename ${e(m.name)}" title="Rename">${icon("pencil",17)}</button>
          <button class="icon-button" type="button" data-material-action="delete" data-id="${e(m.id)}" aria-label="Delete ${e(m.name)}" title="Delete">${icon("trash",17)}</button>
        </div>
      </article>`;
    }).join("")||'<div class="empty-card"><h3>No matching materials</h3><p class="muted">Upload PDFs or images, or add a website link.</p></div>';
    // Load thumbnails individually without converting entire documents to base64.
    for(const material of items.filter(m=>m.kind==="image")){
      readMaterialFile(material.id).then(blob=>{
        if(!blob||this.disposed||!this.visible||this.generation!==gen)return;
        const preview=this.grid.querySelector('[data-preview="'+CSS.escape(material.id)+'"]');
        if(!preview)return;
        const url=URL.createObjectURL(blob);this.urls.push(url);
        const img=new Image();img.alt=material.name;img.loading="lazy";img.src=url;
        preview.replaceChildren(img);
      }).catch(()=>{});
    }
  }
// ===== MAT 04. GALLERY & THUMBNAILS — END =====
}
