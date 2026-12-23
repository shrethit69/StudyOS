// ===== PLAN 01. DASHBOARD PREFERENCES & SYLLABUS — START =====
// Keep calculation helpers independent of DOM and storage, for easy testing.
export const WIDGET_NAMES=["Clock","Quick Resume","Study Activity","Today's Tasks","Syllabus Progress","Revision Reminders","Exam Countdown","Recent Materials"];
export const NEW_WIDGETS=WIDGET_NAMES.slice(4);
export const SYLLABUS_STATES=["not-started","studying","complete"];
export const SYLLABUS_LABELS={"not-started":"Not started",studying:"Studying",complete:"Complete"};
export const syllabusId=chapterId=>"syllabus:"+chapterId;
export const recentId=materialId=>"recent:"+materialId;
export function dashboardPreferences(settings){
  const widgets=[...new Set((Array.isArray(settings.widgets)?settings.widgets:WIDGET_NAMES).filter(w=>WIDGET_NAMES.includes(w)))];
  if(settings.dashboardVersion!==1)for(const name of NEW_WIDGETS)if(!widgets.includes(name))widgets.push(name);
  return {widgets,dashboardVersion:1,activityDays:settings.activityDays===30?30:7};
}
export function syllabusProgress(chapters,syllabus){
  const status=new Map(syllabus.map(r=>[r.chapterId,r.status]));
  const counts={total:chapters.length,complete:0,studying:0,notStarted:0,percent:0};
  for(const c of chapters){
    const s=status.get(c.id);
    if(s==="complete")counts.complete++;else if(s==="studying")counts.studying++;else counts.notStarted++;
  }
  counts.percent=counts.total?Math.round(100*counts.complete/counts.total):0;
  return counts;
}
// ===== PLAN 01. DASHBOARD PREFERENCES & SYLLABUS — END =====

// ===== PLAN 02. LOCAL CALENDAR DATES & REMINDERS — START =====
export function calendarDate(date=new Date()){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
export function validDate(date){
  if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  const stamp=Date.parse(date+"T00:00:00Z");
  return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===date;
}
export function daysUntil(date,today=calendarDate()){
  if(!validDate(date)||!validDate(today))return null;
  return Math.round((Date.parse(date+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000);
}
export function activeRevisions(revisions,chapters,subjects){
  const active=new Set(subjects.filter(s=>!s.archived).map(s=>s.id));
  const chapterIds=new Set(chapters.filter(c=>active.has(c.subjectId)).map(c=>c.id));
  return revisions.filter(r=>(!r.chapterId||r.chapterId==="personal"||chapterIds.has(r.chapterId))&&validDate(r.date)).sort((a,b)=>a.date.localeCompare(b.date));
}
export const reminderLabel=days=>days===null?"Invalid date":days<0?Math.abs(days)+"d overdue":days===0?"Today":days===1?"Tomorrow":"In "+days+" days";
// ===== PLAN 02. LOCAL CALENDAR DATES & REMINDERS — END =====

// ===== PLAN 03. RECORDED STUDY ACTIVITY — START =====
export function activityStats(visits,sessions,chapters,subjects,range=7,now=new Date()){
  range=range===30?30:7;
  const days=Array.from({length:range},(_,i)=>{
    const date=new Date(now);date.setDate(date.getDate()-range+1+i);
    return {date:calendarDate(date),label:new Intl.DateTimeFormat(undefined,{weekday:"short"}).format(date),visits:0,ms:0};
  });
  const byDate=new Map(days.map(d=>[d.date,d])),byChapter=new Map(chapters.map(c=>[c.id,c])),bySubject=new Map(subjects.map(s=>[s.id,s]));
  const groups=new Map();
  for(const v of visits){const d=byDate.get(v.date);if(d)d.visits++;}
  for(const s of sessions){
    const d=byDate.get(s.date),ms=s.durationMs;
    if(!d||!Number.isFinite(ms)||ms<=0)continue;
    d.ms+=ms;
    const subject=bySubject.get(byChapter.get(s.chapterId)?.subjectId),id=subject?.id||"personal";
    const g=groups.get(id)||{id,name:subject?subject.name+(subject.archived?" (archived)":""):"Personal",ms:0};g.ms+=ms;groups.set(id,g);
  }
  return {days,totalMs:days.reduce((sum,d)=>sum+d.ms,0),visits:days.reduce((sum,d)=>sum+d.visits,0),studyDays:days.filter(d=>d.ms>0).length,subjects:[...groups.values()].sort((a,b)=>b.ms-a.ms)};
}
export function formatDuration(ms){
  const seconds=Math.max(0,Math.floor(ms/1000)),hours=Math.floor(seconds/3600),minutes=Math.floor(seconds/60)%60;
  return hours?hours+"h "+minutes+"m":minutes?minutes+"m":seconds+"s";
}
// ===== PLAN 03. RECORDED STUDY ACTIVITY — END =====
