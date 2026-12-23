// Pure model tests: dates, progress, upgrade preservation and real timer statistics.
import assert from "node:assert/strict";
import {WIDGET_NAMES,dashboardPreferences,syllabusProgress,validDate,daysUntil,activeRevisions,activityStats,formatDuration} from "../storage/planning-model.js";
import {encodeSnapshot,decodeSnapshot,validateSnapshot} from "../storage/backup.js";
const prefs=dashboardPreferences({widgets:["Clock","Today's Tasks"],activityDays:30});
assert.deepEqual(prefs.widgets,["Clock","Today's Tasks",...WIDGET_NAMES.slice(4)]);
assert.deepEqual(dashboardPreferences({...prefs,widgets:["Clock"]}).widgets,["Clock"]);
assert(validDate("2028-02-29"));assert(!validDate("2027-02-29"));assert(!validDate("2026-04-31"));
assert.equal(daysUntil("2027-01-01","2026-12-31"),1);assert.equal(daysUntil("2026-03-09","2026-03-07"),2);
const subjects=[{id:"s",type:"subject",name:"Mechanics"},{id:"a",type:"subject",name:"Archive",archived:true}];
const chapters=[{id:"c",type:"chapter",subjectId:"s",name:"Pumps"},{id:"c2",type:"chapter",subjectId:"s",name:"Turbines"},{id:"ca",type:"chapter",subjectId:"a",name:"Old"}];
const status={id:"syllabus:c",type:"syllabus",chapterId:"c",status:"complete"};
assert.deepEqual(syllabusProgress(chapters.slice(0,2),[status]),{total:2,complete:1,studying:0,notStarted:1,percent:50});
const revisions=[{id:"r",type:"revision",chapterId:"c",name:"Review",date:"2026-12-22",done:false},{id:"ra",type:"revision",chapterId:"ca",name:"Old",date:"2026-12-21",done:false}];
assert.equal(activeRevisions(revisions,chapters,subjects).length,1);
const stats=activityStats([{date:"2026-12-23"},{date:"2026-12-23"}],[{date:"2026-12-23",chapterId:"c",durationMs:60000},{date:"2026-12-22",chapterId:"personal",durationMs:120000},{date:"2026-10-10",chapterId:"c",durationMs:5000}],chapters,subjects,7,new Date(2026,11,23));
assert.equal(stats.totalMs,180000);assert.equal(stats.visits,2);assert.equal(stats.studyDays,2);assert.equal(stats.subjects[1].name,"Mechanics");assert.equal(formatDuration(stats.totalMs),"3m");
const blob=new Blob(["test"],{type:"application/pdf"});
const records=[...subjects,...chapters,status,...revisions,{id:"exam",type:"exam",name:"Final",date:"2027-01-01",subjectId:"s"},{id:"m",type:"material",chapterId:"c",name:"PDF",kind:"pdf",mime:blob.type,size:blob.size},{id:"recent:m",type:"recent-material",chapterId:"c",materialId:"m",openedAt:1234}];
const snapshot={records,files:[{id:"m",blob}]};
assert.deepEqual((await decodeSnapshot(encodeSnapshot(snapshot))).records,records);
for(const [id,change] of [["syllabus:c",{status:"maybe"}],["exam",{date:"2026-02-30"}],["exam",{subjectId:"missing"}],["recent:m",{chapterId:"c2"}],["recent:m",{openedAt:-1}]]){
  assert.throws(()=>validateSnapshot({...snapshot,records:records.map(r=>r.id===id?{...r,...change}:r)}));
}
console.log("PASS: dates, status totals, archive exclusion, preferences migration, recorded study statistics, validated backup roundtrip.");
