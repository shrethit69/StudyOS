import {SYLLABUS_STATES,syllabusId,recentId,validDate} from "./planning-model.js";
import {APPEARANCE_ID,WALLPAPER_ID,subjectStyleId,coverId,validAppearance,validSubjectStyle,IMAGE_MAX,COVER_MAX} from "./appearance-model.js";
import {validInk} from "../components/pdf-ink.js";
import {BINARY_KINDS,materialMime,imageMime} from "./material-types.js";
// ===== BACKUP 01. PORTABLE BINARY FORMAT (NO BASE64 FILE INFLATION) — START =====
const MAGIC="STUDYOS1";
const encoder=new TextEncoder(),decoder=new TextDecoder("utf-8",{fatal:true});
const HEADER_LIMIT=32*1024*1024;
const validId=id=>typeof id==="string"&&id.length>0&&id.length<=256;
const knownTypes=new Set(["subject","chapter","settings","navigation","visit","task","material","viewer","workspace","answer","answer-image","highlight","ink","syllabus","exam","recent-material","appearance","appearance-image","subject-style","tool","tool-preferences","study-session","revision","formula","flashcard","glossary"]);
export function encodeSnapshot(snapshot,{device}={}){
  validateSnapshot(snapshot);
  const fileTable=snapshot.files.map(f=>({id:f.id,size:f.blob.size,mime:f.blob.type}));
  const metadata=encoder.encode(JSON.stringify({format:1,createdAt:new Date().toISOString(),...(device?{device:String(device).slice(0,32)}:{}),records:snapshot.records,files:fileTable}));
  if(metadata.byteLength>HEADER_LIMIT)throw new Error("Backup metadata is too large.");
  const header=new Uint8Array(12);header.set(encoder.encode(MAGIC));new DataView(header.buffer).setUint32(8,metadata.byteLength);
  return new Blob([header,metadata,...snapshot.files.map(f=>f.blob)],{type:"application/octet-stream"});
}
export async function decodeSnapshot(blob){
  if(!(blob instanceof Blob)||blob.size<12)throw new Error("Not a StudyOS backup.");
  const header=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  if(decoder.decode(header.slice(0,8))!==MAGIC)throw new Error("Invalid StudyOS backup header.");
  const length=new DataView(header.buffer).getUint32(8);
  if(!length||length>HEADER_LIMIT||12+length>blob.size)throw new Error("Invalid backup metadata size.");
  const meta=JSON.parse(decoder.decode(await blob.slice(12,12+length).arrayBuffer()),(k,v)=>{if(["__proto__","constructor","prototype"].includes(k))throw new Error("Invalid metadata property.");return v;});
  if(meta.format!==1||!Array.isArray(meta.files)||!Array.isArray(meta.records))throw new Error("Unsupported backup format.");
  let offset=12+length;const files=[];
  for(const f of meta.files){
    if(!f||!validId(f.id)||!Number.isSafeInteger(f.size)||f.size<1||f.size>blob.size-offset||typeof f.mime!=="string")throw new Error("Invalid or truncated backup file.");
    files.push({id:f.id,blob:blob.slice(offset,offset+f.size,f.mime)});offset+=f.size;
  }
  if(offset!==blob.size)throw new Error("Unexpected trailing backup data.");
  const snapshot={records:meta.records,files};validateSnapshot(snapshot);return {...snapshot,createdAt:typeof meta.createdAt==="string"?meta.createdAt:null,device:typeof meta.device==="string"?meta.device:null};
}
// ===== BACKUP 01. PORTABLE BINARY FORMAT (NO BASE64 FILE INFLATION) — END =====

// ===== BACKUP 02. VALIDATION BEFORE ANY DESTRUCTIVE WRITE — START =====
export function validateSnapshot({records,files}){
  if(!Array.isArray(records)||!Array.isArray(files))throw new Error("Invalid backup contents.");
  const ids=new Map(),blobs=new Map();
  for(const r of records){
    if(!r||typeof r!=="object"||!validId(r.id)||ids.has(r.id)||!knownTypes.has(r.type))throw new Error("Invalid or duplicate record.");
    if((r.createdAt!==undefined&&typeof r.createdAt!=="string")||(r.updatedAt!==undefined&&typeof r.updatedAt!=="string"))throw new Error("Invalid record timestamp.");
    if(r.type==="settings"&&!Array.isArray(r.widgets))throw new Error("Invalid settings record.");
    if(r.type==="navigation"&&!Array.isArray(r.expandedSubjects))throw new Error("Invalid navigation record.");
    if(r.type==="workspace"&&!Array.isArray(r.openIds))throw new Error("Invalid workspace record.");
    if(r.type==="tool-preferences"&&!Array.isArray(r.pins))throw new Error("Invalid tool pins.");
    if(["task","revision","visit","study-session"].includes(r.type)&&typeof r.date!=="string")throw new Error("Invalid study date.");
    if(r.type==="chapter"&&r.notes!==undefined&&typeof r.notes!=="string")throw new Error("Invalid chapter notes.");
    ids.set(r.id,r);
    if(["subject","chapter","material","task","revision"].includes(r.type)&&typeof r.name!=="string")throw new Error("Record name missing.");
  }
  for(const f of files){
    if(!f||!validId(f.id)||blobs.has(f.id)||!(f.blob instanceof Blob)||!f.blob.size)throw new Error("Invalid or duplicate material file.");
    const m=ids.get(f.id);if(!m||!(m.type==="material"&&BINARY_KINDS.includes(m.kind)||m.type==="answer-image"||m.type==="appearance-image")||f.blob.size!==m.size||f.blob.type!==m.mime)throw new Error("File metadata does not match its material.");
    if(m.type==="appearance-image"?!["image/webp","image/jpeg"].includes(m.mime):m.type==="answer-image"?!imageMime(m.mime):!materialMime(m.kind,m.mime))throw new Error("Unsupported material file type.");
    blobs.set(f.id,f.blob);
  }
  for(const r of records){
    if(r.type==="chapter"&&ids.get(r.subjectId)?.type!=="subject")throw new Error("A chapter is missing its subject.");
    if(r.chapterId&&r.chapterId!=="personal"&&ids.get(r.chapterId)?.type!=="chapter")throw new Error("A record is missing its chapter.");
    if(r.type==="material"){
      if(BINARY_KINDS.includes(r.kind)&&!blobs.has(r.id))throw new Error("A material file is missing.");
      if(![...BINARY_KINDS,"video","link"].includes(r.kind))throw new Error("Unknown material type.");
      if(["video","link"].includes(r.kind)){let url;try{url=new URL(r.url);}catch{throw new Error("Invalid saved link.");}if(!["http:","https:"].includes(url.protocol)||url.username||url.password)throw new Error("Invalid saved link.");}
    }
    if(r.type==="answer-image"){
      const parent=ids.get(r.answerId);
      if(parent?.type!=="answer"||parent.materialId!==r.materialId||parent.chapterId!==r.chapterId||!blobs.has(r.id))throw new Error("An answer image is missing its answer or file.");
    }
    if(r.type==="syllabus"&&(ids.get(r.chapterId)?.type!=="chapter"||r.id!==syllabusId(r.chapterId)||!SYLLABUS_STATES.includes(r.status)))throw new Error("Invalid syllabus progress.");
    if(r.type==="exam"&&(ids.get(r.subjectId)?.type!=="subject"||!validDate(r.date)||typeof r.name!=="string"||!r.name.trim()))throw new Error("Invalid exam record.");
    if(r.type==="recent-material"){
      const parent=ids.get(r.materialId);
      if(r.id!==recentId(r.materialId)||parent?.type!=="material"||parent.chapterId!==r.chapterId||ids.get(r.chapterId)?.type!=="chapter"||!Number.isSafeInteger(r.openedAt)||r.openedAt<0||r.openedAt>8640000000000000)throw new Error("Invalid recent material.");
    }
    if(r.type==="appearance"&&(r.id!==APPEARANCE_ID||!validAppearance(r.values)))throw new Error("Invalid appearance settings.");
    if(r.type==="subject-style"&&(r.id!==subjectStyleId(r.subjectId)||ids.get(r.subjectId)?.type!=="subject"||!validSubjectStyle(r)))throw new Error("Invalid subject appearance.");
    if(r.type==="appearance-image"){
      const isCover=r.kind==="cover";
      if(!["cover","wallpaper"].includes(r.kind)||r.id!==(isCover?coverId(r.subjectId):WALLPAPER_ID)||(isCover&&ids.get(r.subjectId)?.type!=="subject")||!blobs.has(r.id)||r.size>(isCover?COVER_MAX:IMAGE_MAX)||!["image/webp","image/jpeg"].includes(r.mime))throw new Error("Invalid appearance image.");
    }
    if(r.type==="ink"){
      const parent=ids.get(r.materialId);
      if(!validInk(r)||ids.get(r.chapterId)?.type!=="chapter"||parent?.type!=="material"||parent.kind!=="pdf"||parent.chapterId!==r.chapterId)throw new Error("Invalid PDF drawing.");
    }
    if(["viewer","answer","answer-image","highlight"].includes(r.type)&&ids.get(r.materialId)?.type!=="material")throw new Error("A document record is missing its material.");
  }
  return true;
}
export function summarize(snapshot){
  return {subjects:snapshot.records.filter(r=>r.type==="subject").length,chapters:snapshot.records.filter(r=>r.type==="chapter").length,materials:snapshot.records.filter(r=>r.type==="material").length,bytes:snapshot.files.reduce((sum,f)=>sum+f.blob.size,0)};
}
export function downloadBackup(blob,name="StudyOS-backup-"+new Date().toISOString().replace(/[:.]/g,"-")+".studyos"){
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export function formatBytes(n){return n>=1024**3?(n/1024**3).toFixed(2)+" GB":n>=1024**2?(n/1024**2).toFixed(1)+" MB":n>=1024?Math.round(n/1024)+" KB":n+" B";}
// ===== BACKUP 02. VALIDATION BEFORE ANY DESTRUCTIVE WRITE — END =====
