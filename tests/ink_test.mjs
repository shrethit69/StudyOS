// PDF geometry, shared render budget and backup validation.
import assert from "node:assert/strict";
import {validInk,distanceToSegment} from "../components/pdf-ink.js";
import {RenderQueue} from "../components/pdf-render-queue.js";
import {encodeSnapshot,decodeSnapshot,validateSnapshot} from "../storage/backup.js";
const stroke={id:"ink",type:"ink",chapterId:"c",materialId:"m",page:1,color:"#ff0000",width:3,points:[[10,20],[15,25]]};
assert(validInk(stroke));assert(!validInk({...stroke,width:21}));assert(!validInk({...stroke,points:[[1,Infinity]]}));
assert(!validInk({...stroke,color:"red"}));assert.equal(distanceToSegment([5,3],[0,0],[10,0]),3);
const blob=new Blob(["pdf"],{type:"application/pdf"});
const snapshot={records:[{id:"s",type:"subject",name:"Subject"},{id:"c",type:"chapter",name:"Chapter",subjectId:"s"},{id:"m",type:"material",name:"File",chapterId:"c",kind:"pdf",size:blob.size,mime:blob.type},stroke],files:[{id:"m",blob}]};
const decoded=await decodeSnapshot(encodeSnapshot(snapshot));assert.deepEqual(decoded.records.at(-1),stroke);
for(const change of [{materialId:"missing"},{chapterId:"personal"},{points:[]},{width:0},{page:0}])assert.throws(()=>validateSnapshot({...snapshot,records:[...snapshot.records.slice(0,-1),{...stroke,...change}]}));
const queue=new RenderQueue(2),order=[],releases=[];let active=0,peak=0;
const pane=name=>({remaining:3,nextRender(){if(!this.remaining--)return null; if(this.remaining<0)return null;order.push(name);active++;peak=Math.max(peak,active);return new Promise(resolve=>releases.push(()=>{active--;resolve();}));}});
const a=pane("a"),b=pane("b"),c=pane("c");for(const p of [a,b,c])queue.request(p);
const tick=()=>new Promise(r=>setTimeout(r,0));
await tick();assert.deepEqual(order,["a","b"]);assert.equal(active,2);
while(releases.length){releases.shift()();await tick();}
assert.equal(peak,2);assert.equal(order.length,9);assert.equal(order[2],"c");assert.equal(active,0);
console.log("PASS: PDF drawing geometry, backup validity and roundtrip, fair shared two-job limit.");
