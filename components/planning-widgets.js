// ===== PLAN UI 01. SYLLABUS TRACKER — START =====
import {escapeHTML as e,button,iconButton,localDate} from "./ui.js";
import {icon} from "./icons.js";
import {syllabusProgress,SYLLABUS_LABELS,daysUntil,reminderLabel,activeRevisions,activityStats,formatDuration} from "../storage/planning-model.js";
export function progressMeter(progress){
  return `<div class="syllabus-meter"><div class="progress-caption"><span>${progress.complete} of ${progress.total} complete</span><strong>${progress.percent}%</strong></div><progress max="100" value="${progress.percent}" aria-label="Syllabus completion"></progress></div>`;
}
export function syllabusWidget(subjects,chapters,syllabus){
  const active=subjects.filter(s=>!s.archived),relevant=chapters.filter(c=>active.some(s=>s.id===c.subjectId));
  const p=syllabusProgress(relevant,syllabus);
  return `<section class="panel planner-widget" data-widget-panel="Syllabus Progress"><div class="section-heading compact"><h2>Syllabus progress</h2>${icon("check",22)}</div>
    <div class="activity-total">${p.percent}%</div>${progressMeter(p)}<p class="muted small">${p.studying} studying · ${p.notStarted} not started</p>
    <div class="planner-list">${active.map(s=>`<a class="planner-subject-row" href="#/subject/${e(s.id)}"><span>${e(s.name)}</span>${progressMeter(syllabusProgress(relevant.filter(c=>c.subjectId===s.id),syllabus))}</a>`).join("")||'<p class="muted small">Create subjects and chapters to track progress.</p>'}</div></section>`;
}
// ===== PLAN UI 01. SYLLABUS TRACKER — END =====

// ===== PLAN UI 02. SHARED REVISION REMINDERS — START =====
function dateLabel(date){return new Intl.DateTimeFormat(undefined,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));}
function chapterOptions(subjects,chapters){
  return '<option value="personal">Personal</option>'+subjects.filter(s=>!s.archived).map(s=>`<optgroup label="${e(s.name)}">${chapters.filter(c=>c.subjectId===s.id).map(c=>`<option value="${e(c.id)}">${e(c.name)}</option>`).join("")}</optgroup>`).join("");
}
export function revisionWidget(subjects,chapters,revisions,today=localDate()){
  const rows=activeRevisions(revisions,chapters,subjects),pending=rows.filter(r=>!r.done),completed=rows.filter(r=>r.done);
  const context=r=>{const c=chapters.find(c=>c.id===r.chapterId),s=subjects.find(s=>s.id===c?.subjectId);return c?`${s?.name||""} / ${c.name}`:"Personal";};
  function row(r){
    const days=daysUntil(r.date,today);
    return `<div class="planner-row"><div class="planner-row-main"><label class="check-row ${r.done?"done":""}"><input type="checkbox" data-revision-done="${e(r.id)}" ${r.done?"checked":""}><span>${e(r.name)}</span></label><span class="muted small">${e(context(r))}</span>${!r.done?`<span class="date-chip ${days<=0?"date-due":""}">${e(reminderLabel(days))}</span>`:""}</div><div class="planner-row-actions"><input class="planner-date-edit" type="date" data-revision-date="${e(r.id)}" aria-label="Reschedule ${e(r.name)}" value="${e(r.date)}">${iconButton("rename-revision","Rename "+r.name,"pencil",r.id)}${iconButton("delete-revision","Delete "+r.name,"trash",r.id)}</div></div>`;
  }
  return `<section class="panel planner-widget" data-widget-panel="Revision Reminders"><div class="section-heading compact"><div><h2>Revision reminders</h2><p class="muted small">${pending.filter(r=>r.date<today).length} overdue · ${pending.filter(r=>r.date===today).length} due today</p></div>${icon("calendar",22)}</div>
    <form class="planner-form" id="revision-quick-form"><input name="name" required maxlength="120" aria-label="Revision topic" placeholder="Revision topic"><div class="planner-form-line"><select name="chapterId" aria-label="Revision chapter">${chapterOptions(subjects,chapters)}</select><input name="date" type="date" required value="${today}" aria-label="Revision date"><button type="submit" class="button primary small-button">Add revision</button></div></form>
    <div class="planner-list">${pending.map(row).join("")||'<p class="muted small">No pending revisions.</p>'}</div>
    ${completed.length?`<details class="planner-completed"><summary>Completed (${completed.length})</summary><div class="planner-list">${completed.map(row).join("")}</div></details>`:""}
    <p class="muted small">Shared with the Revision Planner in Study Tools. Reminders appear inside StudyOS.</p></section>`;
}
// ===== PLAN UI 02. SHARED REVISION REMINDERS — END =====

// ===== PLAN UI 03. EXAM COUNTDOWN — START =====
export function examsWidget(subjects,exams,today=localDate()){
  const active=subjects.filter(s=>!s.archived),rows=exams.filter(r=>active.some(s=>s.id===r.subjectId)&&daysUntil(r.date,today)!==null).sort((a,b)=>a.date.localeCompare(b.date));
  const upcoming=rows.filter(r=>r.date>=today),past=rows.filter(r=>r.date<today);
  function row(r){
    const days=daysUntil(r.date,today);
    return `<div class="planner-row"><div class="planner-row-main"><strong>${e(r.name)}</strong><p class="muted small">${e(active.find(s=>s.id===r.subjectId)?.name)} · ${e(dateLabel(r.date))}</p><span class="date-chip ${days===0?"date-due":""}">${days<0?Math.abs(days)+"d ago":e(reminderLabel(days))}</span></div><div class="planner-row-actions"><input class="planner-date-edit" type="date" data-exam-date="${e(r.id)}" aria-label="Reschedule ${e(r.name)}" value="${e(r.date)}">${iconButton("rename-exam","Rename "+r.name,"pencil",r.id)}${iconButton("delete-exam","Delete "+r.name,"trash",r.id)}</div></div>`;
  }
  return `<section class="panel planner-widget" data-widget-panel="Exam Countdown"><div class="section-heading compact"><h2>Exam countdown</h2>${icon("clock",22)}</div>
    ${upcoming.length?`<div class="exam-hero"><div><span class="activity-total">${daysUntil(upcoming[0].date,today)}</span> <span class="muted">days</span></div><div><strong>${e(upcoming[0].name)}</strong><p class="muted small">${e(active.find(s=>s.id===upcoming[0].subjectId)?.name)} · ${e(dateLabel(upcoming[0].date))}</p></div></div>`:""}
    ${active.length?`<form class="planner-form" id="exam-quick-form"><input name="name" maxlength="120" placeholder="Exam name" aria-label="Exam name" required><div class="planner-form-line"><select name="subjectId" aria-label="Exam subject" required>${active.map(s=>`<option value="${e(s.id)}">${e(s.name)}</option>`).join("")}</select><input name="date" type="date" value="${today}" aria-label="Exam date" required><button type="submit" class="button primary small-button">Add exam</button></div></form>`:'<p class="muted small">Create a subject before scheduling exams.</p>'}
    <div class="planner-list">${upcoming.map(row).join("")||'<p class="muted small">No upcoming exams.</p>'}</div>
    ${past.length?`<details class="planner-completed"><summary>Past exams (${past.length})</summary><div class="planner-list">${past.map(row).join("")}</div></details>`:""}</section>`;
}
// ===== PLAN UI 03. EXAM COUNTDOWN — END =====

// ===== PLAN UI 04. STUDY ACTIVITY & RECENT MATERIALS — START =====
export function activityWidget(visits,sessions,chapters,subjects,range){
  const stats=activityStats(visits,sessions,chapters,subjects,range),days=stats.days,peak=Math.max(1,...days.map(d=>d.ms));
  return `<section class="panel activity-panel planner-widget" data-widget-panel="Study Activity"><div class="section-heading compact"><h2>Study activity</h2><select id="activity-range" aria-label="Activity period"><option value="7" ${range===7?"selected":""}>7 days</option><option value="30" ${range===30?"selected":""}>30 days</option></select></div>
    <div class="activity-metrics"><div><strong>${formatDuration(stats.totalMs)}</strong><span>Recorded study time</span></div><div><strong>${stats.studyDays}</strong><span>Study days</span></div><div><strong>${stats.visits}</strong><span>Chapter openings</span></div></div>
    <div class="activity-chart ${range===30?"activity-chart-month":""}" aria-label="${e(days.map(d=>d.date+" "+formatDuration(d.ms)).join(", "))}">${days.map((d,i)=>`<div class="chart-col" title="${e(d.date+" · "+formatDuration(d.ms))}"><div class="bar-track"><div class="bar" style="height:${d.ms?Math.max(5,100*d.ms/peak):2}%"></div></div><span>${range===30?(i%5===0||i===29?d.date.slice(8):"&nbsp;"):e(d.label)}</span></div>`).join("")}</div>
    <div class="planner-list activity-subjects">${stats.subjects.map(s=>`<div class="activity-subject"><span>${e(s.name)}</span><progress max="${stats.totalMs||1}" value="${s.ms}" aria-label="${e(s.name)} study time"></progress><strong>${formatDuration(s.ms)}</strong></div>`).join("")||'<p class="muted small">Start a Study Timer and pause or finish it to record time.</p>'}</div></section>`;
}
export function recentWidget(subjects,chapters,materials,recent){
  const active=new Set(subjects.filter(s=>!s.archived).map(s=>s.id));
  const byChapter=new Map(chapters.filter(c=>active.has(c.subjectId)).map(c=>[c.id,c]));
  const byMaterial=new Map(materials.map(m=>[m.id,m]));
  const rows=recent.map(r=>({r,m:byMaterial.get(r.materialId),c:byChapter.get(r.chapterId)})).filter(x=>x.m&&x.c&&x.m.chapterId===x.c.id).sort((a,b)=>b.r.openedAt-a.r.openedAt).slice(0,6);
  return `<section class="panel planner-widget" data-widget-panel="Recent Materials"><div class="section-heading compact"><h2>Recent materials</h2>${icon("file",22)}</div><div class="planner-list">${rows.map(({m,c,r})=>`<button class="recent-material" type="button" data-action="open-recent" data-id="${e(m.id)}" title="Open ${e(m.name)}"><span class="recent-material-icon">${icon(m.kind==="video"?"video":m.kind==="image"?"image":"file",20)}</span><span class="recent-material-name"><strong>${e(m.name)}</strong><span class="muted small">${e(subjects.find(s=>s.id===c.subjectId)?.name||"")} / ${e(c.name)}</span></span><span class="muted small">${e(new Date(r.openedAt).toLocaleDateString(undefined,{day:"numeric",month:"short"}))}</span>${icon("arrow",16)}</button>`).join("")||'<p class="muted small">Open a material in a chapter to see it here.</p>'}</div></section>`;
}
// ===== PLAN UI 04. STUDY ACTIVITY & RECENT MATERIALS — END =====
