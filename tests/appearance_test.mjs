// ===== Appearance model / backup tests =====
import assert from "node:assert/strict";
import {THEMES,DEFAULT_APPEARANCE,normalizeAppearance,validAppearance,paletteFor,contrastRatio,subjectStyleId,coverId,WALLPAPER_ID} from "../storage/appearance-model.js";
import {encodeSnapshot,decodeSnapshot,validateSnapshot} from "../storage/backup.js";
const cleaned=normalizeAppearance({theme:"bad",radius:999,accent:"url(evil)",font:"unsafe",opacity:0,widgetSizes:{"Study Activity":{width:"full",height:"tall"},evil:{width:"full"}}});
assert.equal(cleaned.theme,"dark");assert.equal(cleaned.radius,28);assert.equal(cleaned.opacity,70);assert.equal(cleaned.accent,"");
assert.deepEqual(cleaned.widgetSizes,{"Study Activity":{width:"full",height:"tall"}});
assert(validAppearance(normalizeAppearance(DEFAULT_APPEARANCE)));
assert(!validAppearance({...cleaned,radius:999}));
for(const theme of [...Object.keys(THEMES),"custom"]){
  const p=paletteFor({theme,accent:"#797979",customPanel:"#767676"});
  for(const [a,b] of [[p.ink,p.panel],[p.buttonText,p.accent],[p.text,p.panel],[p.muted,p.panel]])assert(contrastRatio(a,b)>=4.49,`contrast ${theme}: ${a} ${b}`);
}
const blob=new Blob(["test image bytes"],{type:"image/webp"});
const records=[{id:"s",type:"subject",name:"Engineering"},{id:"appearance",type:"appearance",values:normalizeAppearance({theme:"oled",heavyEffects:true})},{id:subjectStyleId("s"),type:"subject-style",subjectId:"s",color:"#abc123",icon:"ruler",cover:"image"},{id:coverId("s"),type:"appearance-image",kind:"cover",subjectId:"s",size:blob.size,mime:blob.type},{id:WALLPAPER_ID,type:"appearance-image",kind:"wallpaper",size:blob.size,mime:blob.type}];
const snap={records,files:[{id:coverId("s"),blob},{id:WALLPAPER_ID,blob}]};
assert.deepEqual((await decodeSnapshot(encodeSnapshot(snap))).records,records);
assert.throws(()=>validateSnapshot({...snap,records:records.map(r=>r.id===subjectStyleId("s")?{...r,color:"bad"}:r)}));
assert.throws(()=>validateSnapshot({...snap,files:snap.files.slice(1)}));
assert.throws(()=>validateSnapshot({...snap,records:records.map(r=>r.id==="appearance"?{...r,values:{...r.values,theme:"unknown"}}:r)}));
console.log("PASS: setting normalization, palette contrast, subject personalization and binary image backup validation.");
