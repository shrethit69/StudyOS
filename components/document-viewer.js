// ===== VIEW 01. LOCAL PDF ENGINE & DEFAULTS — START =====
import { readMaterialFile } from "../storage/database.js";
import { escapeHTML as e } from "./ui.js";
import { icon } from "./icons.js";
import { InkLayer, DEFAULT_INK } from "./pdf-ink.js";
import { pdfRenderQueue } from "./pdf-render-queue.js";

const vendor = new URL("../vendor/pdfjs/", import.meta.url);
let enginePromise;
function pdfEngine() {
  if (!enginePromise) enginePromise = import(new URL("pdf.min.mjs", vendor).href).then(pdf => {
    pdf.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", vendor).href;
    return pdf;
  }).catch(error => { enginePromise = null; throw error; });
  return enginePromise;
}
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const DEFAULT_VIEW = {page:1, offset:0, left:0, zoom:1, mode:"fit-width", rotation:0, paneHeight:100};
const MAX_PIXELS = 9000000; // Prevent oversized canvas allocations.
const MAX_JOBS = 2;         // Limit concurrent PDF renders per document.
// ===== VIEW 01. LOCAL PDF ENGINE & DEFAULTS — END =====

// ===== VIEW 02. INDIVIDUAL DOCUMENT PANE — START =====
export class DocumentPane {
  constructor(material, state, callbacks) {
    this.material = material;
    this.state = {...DEFAULT_VIEW, ...state};
    this.cb = callbacks;
    this.items = [];
    this.jobs = new Set();
    this.liveItems = new Set();
    this.inkTool = {...DEFAULT_INK};
    this.wanted = new Set();
    this.revision = 0;
    this.searchVersion = 0;
    this.searchResult = {query:"", pages:[], index:-1, status:""};
    this.ready = false;
    this.destroyed = false;
    this.actualScale = 1;
    this.inView = false;
    this.hasLayout = false;
    this.root = document.createElement("section");
    this.root.className = "document-pane";
    this.root.dataset.materialId = material.id;
    this.state.paneHeight=clamp(Number(this.state.paneHeight)||100,50,180);
    this.root.style.setProperty("--pane-height",this.state.paneHeight+"%");
    this.root.innerHTML = `<header class="document-header">
      <button type="button" class="document-select" title="Select this document"><span class="document-kind">${icon(material.kind==="pdf"?"file":"image",17)}</span><span class="document-name">${e(material.name)}</span></button>
      <span class="document-page-label muted small">Loading…</span>
      <button type="button" class="icon-button doc-expand" aria-label="Expand document" title="Expand document">${icon("expand",18)}</button>
      <button type="button" class="icon-button doc-close" aria-label="Close document" title="Close document">×</button>
      </header><div class="viewer-scroll" tabindex="0" aria-label="${e(material.name)} viewer"><div class="document-loading">Opening document…</div></div>`;
    this.scroll = this.root.querySelector(".viewer-scroll");
    this.headerPage = this.root.querySelector(".document-page-label");
    this.root.addEventListener("pointerdown", event => {
      if (!event.target.closest(".doc-close,.doc-expand")) this.cb.select();
    });
    this.root.querySelector(".document-select").addEventListener("click",()=>this.cb.select());
    this.root.querySelector(".doc-expand").addEventListener("click",()=>this.cb.expand());
    this.root.querySelector(".doc-close").addEventListener("click",()=>this.cb.close());
    this.scroll.addEventListener("focus",()=>this.cb.select());
    this.scroll.addEventListener("scroll",()=>this.schedule(),{passive:true});
    // Opening the toolbox can change fit-page dimensions. Let a live stroke
    // finish before rebuilding the page so a resize never drops that gesture.
    const finishResize=()=>{
      if(!this.ready || this.destroyed || !this.scroll.clientWidth || !this.scroll.clientHeight)return;
      if([...this.liveItems].some(item=>item.ink?.gesture)){this.resizeTimer=setTimeout(finishResize,100);return;}
      if(!this.hasLayout)this.layout(true);
      else if(this.state.mode!=="manual" && Math.abs(this.computeScale()-this.actualScale)>0.012)this.layout();
      else this.schedule();
    };
    this.resizeObserver = new ResizeObserver(()=>{
      clearTimeout(this.resizeTimer);this.resizeTimer=setTimeout(finishResize,100);
    });
    this.resizeObserver.observe(this.scroll);
  }
  setSelected(selected) {
    this.root.classList.toggle("document-selected",selected);
    this.root.querySelector(".document-select").setAttribute("aria-pressed",String(selected));
  }
  // Height belongs to each viewer. Opening another file never changes it.
  setPaneHeight(value,save=true){
    this.state.paneHeight=clamp(Number(value)||100,50,180);
    this.root.style.setProperty("--pane-height",this.state.paneHeight+"%");
    if(save)this.cb.save({...this.state});
  }
  setExpanded(expanded) {
    const button=this.root.querySelector(".doc-expand");
    button.setAttribute("aria-label",expanded?"Restore document":"Expand document");
    button.title=expanded?"Restore document":"Expand document";
    button.innerHTML=icon(expanded?"minimize":"expand",18);
  }
  rename(material) {
    this.material=material;
    this.root.querySelector(".document-name").textContent=material.name;
    this.scroll.setAttribute("aria-label",material.name+" viewer");
  }
  async open() {
    try{
      const blob=await readMaterialFile(this.material.id);
      if(this.destroyed)return;
      if(!blob)throw new Error("This file is missing from local storage.");
      if(this.material.kind==="image")await this.openImage(blob);
      else await this.openPDF(blob);
    }catch(error){
      if(this.destroyed)return;
      this.scroll.innerHTML=`<div class="viewer-error"><strong>Unable to open file</strong><p>${e(error?.message||"Unknown error")}</p></div>`;
      this.headerPage.textContent="Error";
      this.cb.update();
    }
  }
  async openPDF(blob) {
    const pdfjs=await pdfEngine();
    if(this.destroyed)return;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    if(this.destroyed)return;
    this.loadingTask=pdfjs.getDocument({
      data:bytes,
      cMapUrl:new URL("cmaps/",vendor).href, cMapPacked:true,
      standardFontDataUrl:new URL("standard_fonts/",vendor).href,
      wasmUrl:new URL("wasm/",vendor).href,
      iccUrl:new URL("iccs/",vendor).href,
      isEvalSupported:false, enableXfa:false
    });
    this.pdf=await this.loadingTask.promise;
    if(this.destroyed){await this.pdf.destroy();return;}
    this.pdfjs=pdfjs;
    this.count=this.pdf.numPages;
    const first=await this.pdf.getPage(1);
    if(this.destroyed)return;
    this.firstPage=first;
    this.buildPages(this.count);
    this.items[0].page=first;
    this.ready=true;
    this.layout(true);
  }
  async openImage(blob) {
    this.imageURL=URL.createObjectURL(blob);
    const image=new Image();
    image.alt=this.material.name;
    await new Promise((resolve,reject)=>{
      image.onload=resolve; image.onerror=()=>reject(new Error("This image could not be decoded."));
      image.src=this.imageURL;
    });
    if(this.destroyed)return;
    this.image=image; this.count=1; this.buildPages(1);
    this.items[0].el.append(image);this.items[0].el.classList.add("image-paper");
    this.ready=true;this.layout(true);
  }
  buildPages(count) {
    this.pages=document.createElement("div");
    this.pages.className="document-pages";
    const fragment=document.createDocumentFragment();
    for(let n=1;n<=count;n++){
      const el=document.createElement("div");
      el.className="pdf-page";el.dataset.page=String(n);
      el.setAttribute("aria-label","Page "+n);
      this.items.push({number:n,el,page:null,rendered:false,job:null,error:false});
      fragment.append(el);
    }
    this.pages.append(fragment);
    this.scroll.replaceChildren(this.pages);
  }
  baseSize(item) {
    if(this.image){
      const swap=this.state.rotation%180!==0;
      return {width:swap?this.image.naturalHeight:this.image.naturalWidth,height:swap?this.image.naturalWidth:this.image.naturalHeight};
    }
    const page=item?.page||this.firstPage;
    return page.getViewport({scale:1,rotation:(page.rotate+this.state.rotation)%360});
  }
  computeScale() {
    if(this.state.mode==="manual")return clamp(this.state.zoom,0.25,4);
    const base=this.baseSize(this.items[Math.max(0,(this.state.page||1)-1)]);
    const width=Math.max(80,this.scroll.clientWidth-34);
    const height=Math.max(80,this.scroll.clientHeight-24);
    const scale=this.state.mode==="fit-page"?Math.min(width/base.width,height/base.height):width/base.width;
    return clamp(scale,0.1,4);
  }
  currentPosition() {
    if(!this.ready || !this.items.length || this.scroll.clientHeight===0)return {page:this.state.page,offset:this.state.offset,left:this.state.left};
    const top=Math.max(0,this.scroll.scrollTop);
    let low=0,high=this.items.length-1;
    while(low<high){
      const mid=Math.floor((low+high+1)/2);
      if(this.items[mid].el.offsetTop<=top+35)low=mid;else high=mid-1;
    }
    // At the bottom, a fully visible final page may not reach the top.
    if(this.scroll.scrollHeight-this.scroll.clientHeight-top<3 && this.items.length>1)low=this.items.length-1;
    const item=this.items[low];
    const leftMax=Math.max(0,this.scroll.scrollWidth-this.scroll.clientWidth);
    return {page:item.number,offset:clamp((top-item.el.offsetTop)/Math.max(1,item.el.offsetHeight),0,0.99),left:leftMax?this.scroll.scrollLeft/leftMax:0};
  }
  restorePosition(position) {
    const item=this.items[clamp(position.page||1,1,this.items.length)-1];
    if(!item)return;
    this.scroll.scrollTop=Math.max(0,item.el.offsetTop+(position.offset||0)*item.el.offsetHeight-6);
    this.scroll.scrollLeft=(position.left||0)*Math.max(0,this.scroll.scrollWidth-this.scroll.clientWidth);
  }
  layout(initial=false, positionOverride=null) {
    if(!this.ready||this.destroyed||!this.scroll.clientWidth)return;
    const position=positionOverride || (initial?{page:this.state.page,offset:this.state.offset,left:this.state.left}:this.currentPosition());
    this.revision++;
    this.hasLayout=true;
    this.actualScale=this.computeScale();
    if(!this.image)for(const item of this.liveItems)this.release(item);
    for(const item of this.items){
      if(item.error){item.el.replaceChildren();item.error=false;}
      this.resizePaper(item);
    }
    if(this.image){
      this.image.style.width=(this.image.naturalWidth*this.actualScale)+"px";
      this.image.style.height=(this.image.naturalHeight*this.actualScale)+"px";
      this.image.style.transform=`translate(-50%,-50%) rotate(${this.state.rotation}deg)`;
    }
    this.restorePosition(position);
    this.schedule();
    this.cb.update();
  }
  resizePaper(item) {
    const size=this.baseSize(item);
    item.el.style.width=Math.max(1,size.width*this.actualScale)+"px";
    item.el.style.height=Math.max(1,size.height*this.actualScale)+"px";
  }
  setMode(mode) {
    if(!this.ready)return;
    const position=this.currentPosition();
    this.state.mode=mode;
    this.layout(false,position);this.saveNow();
  }
  zoom(delta) {
    if(!this.ready)return;
    const position=this.currentPosition();
    this.state.mode="manual";this.state.zoom=clamp(this.actualScale+delta,0.25,4);
    this.layout(false,position);this.saveNow();
  }
  rotate() {
    if(!this.ready)return;
    const position=this.currentPosition();
    this.state.rotation=(this.state.rotation+90)%360;
    this.layout(false,position);this.saveNow();
  }
  jump(page) {
    if(!this.ready||!Number.isInteger(page)||page<1||page>this.count)return false;
    this.restorePosition({page,offset:0,left:this.currentPosition().left});
    this.state.page=page;this.state.offset=0;
    this.schedule();this.saveNow();return true;
  }
  schedule() {
    if(this.destroyed||!this.ready||this.frame)return;
    this.frame=requestAnimationFrame(()=>{
      this.frame=0;
      if(this.destroyed||!this.scroll.clientHeight)return;
      const pos=this.currentPosition();
      const changed=pos.page!==this.state.page||Math.abs(pos.offset-this.state.offset)>0.001||Math.abs(pos.left-this.state.left)>0.001;
      Object.assign(this.state,pos);
      this.headerPage.textContent=`${pos.page} / ${this.count}`;
      if(changed)this.saveSoon();
      if(!this.image&&this.inView)this.updateVisiblePages();
      this.cb.update();
    });
  }
  saveSoon() {
    clearTimeout(this.saveTimer);this.saveTimer=setTimeout(()=>this.saveNow(),220);
  }
  saveNow() {
    clearTimeout(this.saveTimer);this.saveTimer=null;
    if(this.ready&&!this.destroyed){
      if(this.hasLayout&&this.scroll.clientHeight)Object.assign(this.state,this.currentPosition());
      this.cb.save({...this.state});
    }
  }
// ===== VIEW 02. INDIVIDUAL DOCUMENT PANE — END =====

// ===== VIEW 03. LAZY PDF RENDERING & MEMORY MANAGEMENT — START =====
  setInView(visible) {
    if(this.inView===visible)return;
    this.inView=visible;
    if(visible){if(this.ready&&!this.hasLayout)this.layout(true);this.schedule();}
    else if(!this.image){
      this.wanted.clear();pdfRenderQueue.drop(this);
      for(const item of this.liveItems)this.release(item);
    }
  }
  updateVisiblePages() {
    const scrollTop=this.scroll.scrollTop;
    const height=this.scroll.clientHeight;
    // Binary search for the first nearby page. Do not read every page's layout
    // on each scroll in a large textbook.
    const start=scrollTop-height*0.65,end=scrollTop+height*1.65;
    const wanted=new Set();
    let low=0,high=this.items.length-1;
    while(low<high){
      const mid=Math.floor((low+high)/2),el=this.items[mid].el;
      if(el.offsetTop+el.offsetHeight<start)low=mid+1;else high=mid;
    }
    for(let i=low;i<this.items.length;i++){
      const item=this.items[i];
      if(item.el.offsetTop>end)break;
      wanted.add(item.number);
    }
    this.wanted=wanted;
    for(const item of this.liveItems)if(!wanted.has(item.number))this.release(item);
    this.pump();
  }
  pump(){if(!this.destroyed&&this.inView)pdfRenderQueue.request(this);}
  nextRender(){
    if(this.destroyed||!this.inView||this.jobs.size>=MAX_JOBS)return null;
    const item=[...this.wanted].map(n=>this.items[n-1]).filter(i=>!i.rendered&&!i.job&&!i.error)
      .sort((a,b)=>Math.abs(a.number-this.state.page)-Math.abs(b.number-this.state.page))[0];
    if(!item)return null;
    const job={revision:this.revision,cancelled:false,task:null,text:null};
    item.job=job;this.jobs.add(job);this.liveItems.add(item);
    return this.renderPage(item,job).catch(error=>{
      if(!job.cancelled&&!this.destroyed&&error?.name!=="RenderingCancelledException"){
        item.error=true;this.release(item);
        const msg=document.createElement("div");msg.className="page-render-error";msg.textContent="Page "+item.number+" could not be rendered.";item.el.append(msg);
        console.warn("PDF page render",error);
      }
    }).finally(()=>{
      this.jobs.delete(job);if(item.job===job)item.job=null;
      if(job.cancelled&&!item.job&&!item.rendered)item.page?.cleanup?.();
      this.pump();
    });
  }
  validJob(item,job) {
    return !this.destroyed&&!job.cancelled&&job.revision===this.revision&&item.job===job;
  }
  async renderPage(item,job) {
    const page=item.page||await this.pdf.getPage(item.number);
    if(!this.validJob(item,job))return;
    if(!item.page){
      const previous=item.el.offsetHeight;
      item.page=page;this.resizePaper(item);
      if(item.number<this.state.page)this.scroll.scrollTop+=item.el.offsetHeight-previous;
    }
    const viewport=page.getViewport({scale:this.actualScale,rotation:(page.rotate+this.state.rotation)%360});
    item.viewport=viewport;
    const canvas=document.createElement("canvas");
    canvas.className="pdf-canvas";
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(MAX_PIXELS/(viewport.width*viewport.height)));
    canvas.width=Math.max(1,Math.round(viewport.width*ratio));
    canvas.height=Math.max(1,Math.round(viewport.height*ratio));
    canvas.style.width="100%";canvas.style.height="100%";
    item.el.replaceChildren(canvas);item.el.style.setProperty("--total-scale-factor",String(viewport.scale*(page.userUnit||1)));
    job.task=page.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
    await job.task.promise;
    if(!this.validJob(item,job))return;
    item.rendered=true;
    this.paintHighlights(item);
    item.ink=new InkLayer(item,()=>this.cb.inkRecords().filter(r=>r.page===item.number),change=>this.cb.inkChange(change),this.inkTool);
    item.el.append(item.ink.root);
    // Text selection is optional for scans and is independent of canvas rendering.
    try{
      const text=await page.getTextContent();
      if(!this.validJob(item,job))return;
      const layer=document.createElement("div");layer.className="textLayer";item.el.append(layer);
      job.text=new this.pdfjs.TextLayer({textContentSource:text,container:layer,viewport});
      await job.text.render();
      if(this.validJob(item,job)){this.markSearch(item);}
    }catch(error){
      if(!job.cancelled&&!this.destroyed)console.warn("PDF text layer",error);
    }
  }
  release(item) {
    this.liveItems.delete(item);
    item.ink?.destroy();item.ink=null;
    const job=item.job;
    if(job){
      job.cancelled=true;try{job.task?.cancel();}catch{}try{job.text?.cancel();}catch{}
      item.job=null;
    }
    if(item.rendered||item.el.childNodes.length){
      const canvas=item.el.querySelector("canvas");
      if(canvas){canvas.width=0;canvas.height=0;}
      item.el.replaceChildren();
    }
    item.rendered=false;item.viewport=null;
    if(!job)item.page?.cleanup?.();
  }
// ===== VIEW 03. LAZY PDF RENDERING & MEMORY MANAGEMENT — END =====

// ===== VIEW 04. SEARCH AND PDF HIGHLIGHTS — START =====
  async search(query) {
    if(!this.pdf||!this.ready)return;
    const token=++this.searchVersion;
    query=query.trim();this.searchResult={query,pages:[],index:-1,status:query?"Searching…":""};
    for(const item of this.liveItems)this.markSearch(item);
    this.cb.update();
    if(!query)return;
    const needle=query.toLocaleLowerCase().replace(/\s+/g," ");
    try{
      for(let n=1;n<=this.count;n++){
        if(this.destroyed||token!==this.searchVersion)return;
        const page=await this.pdf.getPage(n);
        const text=await page.getTextContent();
        if(this.destroyed||token!==this.searchVersion)return;
        const content=text.items.map(i=>i.str||"").join(" ").toLocaleLowerCase().replace(/\s+/g," ");
        if(content.includes(needle))this.searchResult.pages.push(n);
        if(n%8===0){this.searchResult.status=`Searching ${n}/${this.count}…`;this.cb.update();}
      }
      this.searchResult.status=this.searchResult.pages.length?`${this.searchResult.pages.length} matching page(s)`:"No matches";
      if(this.searchResult.pages.length)this.searchMove(1);
      for(const item of this.liveItems)this.markSearch(item);
      this.cb.update();
    }catch(error){
      if(token===this.searchVersion&&!this.destroyed){this.searchResult.status="Search failed";this.cb.update();}
    }
  }
  searchMove(direction) {
    const result=this.searchResult;const n=result.pages.length;
    if(!n)return;
    result.index=(result.index+direction+n)%n;
    this.jump(result.pages[result.index]);
    this.cb.update();
  }
  markSearch(item) {
    const query=this.searchResult.query.toLocaleLowerCase();
    item.el.querySelectorAll(".textLayer span").forEach(span=>span.classList.toggle("text-search-match",!!query&&span.textContent.toLocaleLowerCase().includes(query)));
  }
  captureHighlight() {
    if(!this.pdf)return null;
    const selection=window.getSelection();
    if(!selection?.rangeCount||selection.isCollapsed)return null;
    const range=selection.getRangeAt(0);
    const first=range.startContainer.parentElement?.closest(".pdf-page");
    const last=range.endContainer.parentElement?.closest(".pdf-page");
    if(!first||first!==last||!this.root.contains(first))return null;
    const item=this.items[Number(first.dataset.page)-1];
    if(!item?.viewport)return null;
    const base=first.getBoundingClientRect();
    const rects=[];
    for(const r of range.getClientRects()){
      if(r.width<1||r.height<1)continue;
      const left=Math.max(base.left,r.left),right=Math.min(base.right,r.right),top=Math.max(base.top,r.top),bottom=Math.min(base.bottom,r.bottom);
      if(right<=left||bottom<=top)continue;
      rects.push([...item.viewport.convertToPdfPoint(left-base.left,top-base.top),...item.viewport.convertToPdfPoint(right-base.left,bottom-base.top)]);
    }
    if(!rects.length)return null;
    return {page:item.number,rects,text:selection.toString().slice(0,2000)};
  }
  paintHighlights(item) {
    item.el.querySelector(".highlight-layer")?.remove();
    if(!item.viewport)return;
    const layer=document.createElement("div");
    layer.className="highlight-layer";
    for(const mark of this.cb.highlights().filter(m=>m.page===item.number)){
      for(const rect of mark.rects){
        const [a,b]=item.viewport.convertToViewportPoint(rect[0],rect[1]);
        const [c,d]=item.viewport.convertToViewportPoint(rect[2],rect[3]);
        const box=document.createElement("div");
        box.className="pdf-highlight";
        box.style.left=Math.min(a,c)+"px";box.style.top=Math.min(b,d)+"px";
        box.style.width=Math.abs(c-a)+"px";box.style.height=Math.abs(d-b)+"px";
        layer.append(box);
      }
    }
    item.el.append(layer);
  }
  refreshHighlights(){for(const item of this.liveItems)if(item.rendered)this.paintHighlights(item);}
  setInkTool(tool){
    if(Object.keys(tool).every(key=>tool[key]===this.inkTool[key]))return;
    this.inkTool=tool;for(const item of this.liveItems)item.ink?.setTool(tool);
  }
  refreshInk(){for(const item of this.liveItems)item.ink?.refresh();}
// ===== VIEW 04. SEARCH AND PDF HIGHLIGHTS — END =====

// ===== VIEW 05. DISPOSAL — START =====
  destroy({save=true}={}) {
    if(this.destroyed)return;
    if(save&&this.ready)this.saveNow();
    this.destroyed=true;this.searchVersion++;this.revision++;pdfRenderQueue.drop(this);
    clearTimeout(this.saveTimer);clearTimeout(this.resizeTimer);
    if(this.frame)cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    if(!this.image)for(const item of this.liveItems)this.release(item);
    if(this.imageURL)URL.revokeObjectURL(this.imageURL);
    if(this.loadingTask)this.loadingTask.destroy().catch(()=>{});
    this.root.remove();
  }
}
// ===== VIEW 05. DISPOSAL — END =====
