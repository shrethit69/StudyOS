// ===== OFFICE 01. LOCAL OOXML ARCHIVE AND RELATIONSHIPS — START =====
// Original documents stay in IndexedDB. No cloud conversion, macros,
// embedded scripts, external relations or arbitrary HTML are executed.
import {IMAGE_MIMES} from "../storage/material-types.js";
const MAX_ARCHIVE=64*1024*1024,MAX_EXPANDED=128*1024*1024,MAX_XML=12*1024*1024;
const dec=new TextDecoder();
const children=(node,name)=>Array.from(node?.children||[]).filter(el=>el.localName===name);
const child=(node,name)=>children(node,name)[0];
const descendants=(node,name)=>Array.from(node?.getElementsByTagNameNS("*",name)||[]);
const attr=(node,name)=>Array.from(node?.attributes||[]).find(a=>a.localName===name)?.value||"";
function resolvePart(base,target){
  if(!target||/[:\\?#]/.test(target))return null;
  const parts=(target.startsWith("/")?target.slice(1):base.slice(0,base.lastIndexOf("/")+1)+target).split("/"),out=[];
  for(const p of parts){if(p===".."&&!out.length)return null;if(p==="..")out.pop();else if(p&&p!==".")out.push(p);}
  return out.join("/");
}
function relationsPath(part){const i=part.lastIndexOf("/");return part.slice(0,i+1)+"_rels/"+part.slice(i+1)+".rels";}
function xml(bytes){
  if(!bytes||bytes.length>MAX_XML)throw new Error("Document XML is missing or exceeds the reader limit.");
  const text=dec.decode(bytes);
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error("Unsupported XML declaration.");
  const doc=new DOMParser().parseFromString(text,"application/xml");
  if(doc.getElementsByTagName("parsererror").length)throw new Error("Invalid Office document XML.");
  return doc;
}
async function archive(blob){
  if(blob.size>MAX_ARCHIVE)throw new Error("Office reading currently supports files up to 64 MB. Download the original to view externally.");
  const {unzipSync}=await import("../vendor/fflate/fflate.mjs");
  const data=new Uint8Array(await blob.arrayBuffer());let total=0,count=0;const seen=new Set();
  return unzipSync(data,{filter:item=>{
    if(!/^(word|ppt)\/[\w. /-]+$/i.test(item.name)||!(/\.xml$|\.rels$/i.test(item.name)||IMAGE_MIMES[item.name.split(".").pop().toLowerCase()]))return false;
    if(item.name.split("/").some(p=>p===".."||p==="__proto__"||p==="constructor")||seen.has(item.name))throw new Error("Invalid Office archive path.");
    seen.add(item.name);total+=item.originalSize;count++;
    if(total>MAX_EXPANDED||count>3000||item.originalSize>MAX_EXPANDED)throw new Error("Office document exceeds the safe reader limit.");
    return true;
  }});
}
function relationshipMap(files,part){
  const bytes=files[relationsPath(part)],map=new Map();if(!bytes)return map;
  for(const rel of descendants(xml(bytes),"Relationship")){
    if(attr(rel,"TargetMode").toLowerCase()==="external")continue;
    const target=resolvePart(part,attr(rel,"Target"));if(target)map.set(attr(rel,"Id"),target);
  }
  return map;
}
function make(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
function image(files,rels,id,urls){
  const path=rels.get(id),mime=path&&IMAGE_MIMES[path.split(".").pop().toLowerCase()];
  if(!mime||!files[path])return null;
  const img=make("img");img.alt="Embedded document image";img.loading="lazy";
  const url=URL.createObjectURL(new Blob([files[path]],{type:mime}));urls.push(url);img.src=url;return img;
}
// ===== OFFICE 01. LOCAL OOXML ARCHIVE AND RELATIONSHIPS — END =====

// ===== OFFICE 02. WORD READING: TEXT, BASIC FORMATTING, TABLES AND IMAGES — START =====
function wordParagraph(node,files,rels,urls){
  const prop=child(node,"pPr"),style=attr(child(prop,"pStyle"),"val"),heading=/heading\s*([1-6])/i.exec(style);
  const p=make(heading?"h"+Math.min(4,Number(heading[1])):"p");
  if(child(prop,"numPr"))p.append("• ");
  const align=attr(child(prop,"jc"),"val");if(["center","left","right","justify"].includes(align))p.style.textAlign=align;
  for(const run of descendants(node,"r")){
    const span=make("span"),rp=child(run,"rPr");
    const on=k=>child(rp,k)&&!["0","false","off"].includes(attr(child(rp,k),"val"));
    if(on("b"))span.style.fontWeight="bold";if(on("i"))span.style.fontStyle="italic";if(on("u"))span.style.textDecoration="underline";
    for(const el of run.children){
      if(el.localName==="t")span.append(el.textContent);
      else if(el.localName==="tab")span.append("  ");
      else if(["br","cr"].includes(el.localName))span.append(make("br"));
      else for(const blip of descendants(el,"blip")){
        const img=image(files,rels,attr(blip,"embed"),urls);if(img)span.append(img);
      }
    }
    p.append(span);
  }
  if(!p.textContent&&!p.querySelector("img"))p.append(make("br"));return p;
}
function wordBlock(node,files,rels,urls){
  if(node.localName==="p")return wordParagraph(node,files,rels,urls);
  if(node.localName==="tbl"){
    const table=make("table"),body=make("tbody");table.append(body);
    for(const row of children(node,"tr")){
      const tr=make("tr");body.append(tr);
      for(const cell of children(row,"tc")){
        const td=make("td"),span=Number(attr(child(child(cell,"tcPr"),"gridSpan"),"val"));if(span>1&&span<50)td.colSpan=span;
        for(const item of cell.children){const b=wordBlock(item,files,rels,urls);if(b)td.append(b);}
        tr.append(td);
      }
    }
    const wrap=make("div",undefined,"office-table-wrap");wrap.append(table);return wrap;
  }
  return null;
}
function wordPages(files,urls){
  const part="word/document.xml",doc=xml(files[part]),rels=relationshipMap(files,part),body=descendants(doc,"body")[0];
  if(!body)throw new Error("Word document has no readable body.");
  const page=make("article",undefined,"office-page word-page");
  for(const item of body.children){const block=wordBlock(item,files,rels,urls);if(block)page.append(block);}
  if(!page.childNodes.length)page.textContent="No supported readable content found.";
  return [page];
}
// ===== OFFICE 02. WORD READING — END =====

// ===== OFFICE 03. POWERPOINT READING: ORDERED STATIC SLIDE PREVIEW — START =====
function pptPages(files,urls){
  const part="ppt/presentation.xml",doc=xml(files[part]),rels=relationshipMap(files,part);
  const size=descendants(doc,"sldSz")[0],width=Number(attr(size,"cx"))||9144000,height=Number(attr(size,"cy"))||6858000;
  const list=descendants(doc,"sldId").map(n=>rels.get(Array.from(n.attributes).find(a=>a.localName==="id"&&a.namespaceURI?.includes("relationships"))?.value)).filter(Boolean);
  if(!list.length)throw new Error("No readable slides found.");
  if(list.length>250)throw new Error("This presentation exceeds the 250-slide reader limit.");
  return list.map((path,index)=>{
    const slide=xml(files[path]),relationships=relationshipMap(files,path),page=make("article",undefined,"office-page ppt-page");
    const label=make("div","Slide "+(index+1),"office-slide-label");page.append(label);
    const stage=make("div",undefined,"office-slide");stage.style.aspectRatio=width+" / "+height;page.append(stage);
    const tree=descendants(slide,"spTree")[0];
    for(const node of tree?.children||[]){
      if(!["sp","pic","graphicFrame","grpSp"].includes(node.localName))continue;
      const xfrm=descendants(node,"xfrm")[0],off=child(xfrm,"off"),ext=child(xfrm,"ext");
      const cx=Number(attr(ext,"cx")),cy=Number(attr(ext,"cy")),x=Number(attr(off,"x")),y=Number(attr(off,"y"));
      const el=make("div",undefined,"office-shape");
      if(cx>0&&cy>0&&[x,y,cx,cy].every(Number.isFinite)){
        el.style.position="absolute";el.style.left=x/width*100+"%";el.style.top=y/height*100+"%";el.style.width=cx/width*100+"%";el.style.height=cy/height*100+"%";
      }else el.classList.add("office-shape-flow");
      if(node.localName==="pic"){
        const blip=descendants(node,"blip")[0],img=image(files,relationships,attr(blip,"embed"),urls);if(img)el.append(img);
      }else{
        for(const p of descendants(node,"p")){
          const t=descendants(p,"t").map(n=>n.textContent).join("");if(t){const row=make("div",t);const sz=Number(attr(descendants(p,"rPr")[0],"sz"));if(sz>0)row.style.fontSize="clamp(10px, "+Math.min(12,Math.max(1,sz/100/720*100))+"cqw, 40px)";el.append(row);}
        }
      }
      if(el.childNodes.length)stage.append(el);
    }
    if(!stage.childNodes.length)stage.textContent="No supported slide text or images.";
    return page;
  });
}
// ===== OFFICE 03. POWERPOINT READING — END =====
export async function readOffice(blob,kind,urls){
  if(kind==="text"){
    if(blob.size>8*1024*1024)throw new Error("Text preview is limited to 8 MB.");
    return [make("pre",await blob.text(),"office-page text-page")];
  }
  const files=await archive(blob);
  return kind==="word"?wordPages(files,urls):pptPages(files,urls);
}
