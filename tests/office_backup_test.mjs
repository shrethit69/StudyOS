import assert from "node:assert/strict";
import {encodeSnapshot,decodeSnapshot,validateSnapshot} from "../storage/backup.js";
import {identifyFile,FILE_MIMES} from "../storage/material-types.js";
const records=[{id:"s",type:"subject",name:"FMM"},{id:"c",type:"chapter",name:"Pumps",subjectId:"s"},
{id:"m",type:"material",name:"Doc.docx",chapterId:"c",kind:"word",mime:FILE_MIMES.word,size:3},
{id:"a",type:"answer",chapterId:"c",materialId:"m",question:"Draw",answer:""},
{id:"i",type:"answer-image",name:"Image",answerId:"a",chapterId:"c",materialId:"m",mime:"image/png",size:3}];
const files=[{id:"m",blob:new Blob(["doc"],{type:FILE_MIMES.word})},{id:"i",blob:new Blob(["img"],{type:"image/png"})}];
const decoded=await decodeSnapshot(encodeSnapshot({records,files}));
assert.equal(decoded.records.length,5);assert.equal(await decoded.files[1].blob.text(),"img");
assert.throws(()=>validateSnapshot({records:records.filter(r=>r.id!=="a"),files}),/answer/);
assert.throws(()=>validateSnapshot({records,files:files.slice(0,1)}),/answer/);
assert.throws(()=>validateSnapshot({records,files:[files[0],{id:"i",blob:new Blob(["img"],{type:"text/html"})}]}),/metadata/);
assert.equal(identifyFile({name:"Sample.PPTX",type:""}).kind,"ppt");
assert.equal(identifyFile({name:"Legacy.doc",type:""}),null);
console.log("PASS: new file type metadata and binary attachment backup, rejection of orphan and mismatched images");
