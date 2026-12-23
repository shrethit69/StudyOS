// ===== DASH 01. DASHBOARD & SUBJECT CARDS — START =====
import { icon } from "./icons.js";
import { escapeHTML as e, button, iconButton, localDate, formatDate } from "./ui.js";
import {WIDGET_NAMES,syllabusProgress} from "../storage/planning-model.js";
import {progressMeter,syllabusWidget,revisionWidget,examsWidget,activityWidget,recentWidget} from "./planning-widgets.js";
import {subjectStyle,subjectStyleId,coverId} from "../storage/appearance-model.js";

function subjectCard(subject, index, chapters, syllabus,styles) {
  const look=subjectStyle(styles.find(r=>r.id===subjectStyleId(subject.id)),index);
  const count=chapters.filter(c=>c.subjectId===subject.id).length;
  return `<article class="subject-card" style="--subject-color:${look.color}">
    ${look.cover!=="none"?`<div class="subject-cover cover-${look.cover}">${look.cover==="image"?`<img data-appearance-image="${e(coverId(subject.id))}" alt="" hidden>`:""}</div>`:""}
    <div class="card-head"><div class="subject-symbol">${icon(look.icon,25)}</div><div class="icon-actions">
      ${iconButton("rename-subject","Rename "+subject.name,"pencil",subject.id)}
      ${iconButton("archive-subject","Archive "+subject.name,"archive",subject.id)}
      ${iconButton("delete-subject","Delete "+subject.name,"trash",subject.id)}
    </div></div>
    <a class="subject-title" href="#/subject/${e(subject.id)}">${e(subject.name)}</a>
    <p class="muted small">${count} ${count===1?"chapter":"chapters"}</p>
    ${progressMeter(syllabusProgress(chapters.filter(c=>c.subjectId===subject.id),syllabus))}
    <a class="subject-open" href="#/subject/${e(subject.id)}">Open subject ${icon("arrow",16)}</a>
  </article>`;
}

export function renderDashboard({ subjects, chapters, tasks, visits, sessions=[], settings,syllabus=[],revisions=[],exams=[],materials=[],recent=[],subjectStyles=[] }, customOpen) {
  const active=subjects.filter(s=>!s.archived);
  const enabled=settings.widgets;
  const order=enabled.filter(w=>w!=="Clock");
  const last=chapters.find(c=>c.id===settings.lastChapter);
  const lastSubject=last&&active.find(s=>s.id===last.subjectId);
  const today=localDate();
  const todaysTasks=tasks.filter(t=>t.date===today);
  const widgets={
    "Quick Resume":()=>`<section class="panel resume-panel" data-widget-panel="Quick Resume"><div class="resume-icon">${icon("restore",25)}</div><div class="resume-copy"><p class="muted small">Continue studying</p><h3>${lastSubject?e(last.name):"Ready when you are"}</h3><p class="muted small">${lastSubject?e(lastSubject.name):"Open a chapter to start."}</p></div>${lastSubject?`<a class="button primary" href="#/subject/${e(lastSubject.id)}/chapter/${e(last.id)}">Resume ${icon("arrow",16)}</a>`:""}</section>`,
    "Study Activity":()=>activityWidget(visits,sessions,chapters,subjects,settings.activityDays===30?30:7),
    "Today's Tasks":()=>`<section class="panel" data-widget-panel="Today's Tasks"><div class="section-heading compact"><div><h2>Today's tasks</h2><p class="muted small">${todaysTasks.filter(t=>t.done).length} of ${todaysTasks.length} complete</p></div>${button("new-task","Add","plus","secondary")}</div>
        ${todaysTasks.length?todaysTasks.map(t=>`<div class="task-row"><label class="check-row ${t.done?"done":""}"><input type="checkbox" data-task="${e(t.id)}" ${t.done?"checked":""}><span>${e(t.name)}</span></label>${iconButton("delete-task","Remove task","trash",t.id)}</div>`).join(""):`<p class="muted">No tasks planned for today.</p>`}</section>`,
    "Syllabus Progress":()=>syllabusWidget(subjects,chapters,syllabus),
    "Revision Reminders":()=>revisionWidget(subjects,chapters,revisions,today),
    "Exam Countdown":()=>examsWidget(subjects,exams,today),
    "Recent Materials":()=>recentWidget(subjects,chapters,materials,recent)
  };
  const widgetRows=["Clock",...order,...WIDGET_NAMES.filter(w=>w!=="Clock"&&!order.includes(w))];
  return `<header class="page-heading"><div><div class="eyebrow">PERSONAL WORKSPACE</div><h1>Dashboard</h1><p class="muted">Everything you need for your next study session.</p></div>${button("customize","Customize","settings","secondary")}</header>
    ${customOpen?`<section class="panel settings-panel"><div class="section-heading compact"><h2>Dashboard widgets</h2>${button("reset-widgets","Reset","restore","secondary")}</div><div class="widget-options widget-order">${widgetRows.map(w=>`<div class="widget-option"><label class="check-row"><input type="checkbox" data-widget="${e(w)}" ${enabled.includes(w)?"checked":""}> ${e(w)}</label>${w!=="Clock"&&enabled.includes(w)?`<div class="widget-order-actions"><button type="button" class="icon-button" data-action="move-widget-up" data-id="${e(w)}" aria-label="Move ${e(w)} up" ${order.indexOf(w)===0?"disabled":""}>↑</button><button type="button" class="icon-button" data-action="move-widget-down" data-id="${e(w)}" aria-label="Move ${e(w)} down" ${order.indexOf(w)===order.length-1?"disabled":""}>↓</button></div>`:""}</div>`).join("")}</div><p class="muted small">Choose visible widgets and change their order. The clock stays above Subjects.</p></section>`:""}
    ${enabled.includes("Clock")?`<section class="clock-panel"><div><p class="clock-date" id="clock-date">${formatDate(new Date())}</p><div class="live-clock" id="live-clock"></div></div><div class="analog-clock" aria-hidden="true"><div class="analog-face"><i class="clock-hour"></i><i class="clock-minute"></i><b class="clock-second"></b><span></span></div></div><div class="clock-art" aria-hidden="true"><i></i><i></i><i></i><i></i><b>✦</b></div></section>`:""}
    <div class="section-heading"><div><h2>Subjects</h2><p class="muted small">${active.length} active</p></div>${button("new-subject","New subject","plus","primary")}</div>
    <section class="subject-grid">
      ${active.map((s,i)=>subjectCard(s,i,chapters,syllabus,subjectStyles)).join("")}
      ${active.length===0?`<div class="empty-card"><div class="empty-icon">${icon("book",30)}</div><h3>Create your first subject</h3><p class="muted">Organize your study material into subjects and chapters.</p>${button("new-subject","Create subject","plus","primary")}</div>`:""}
    </section>
    <div class="widget-grid">
      ${order.map(name=>widgets[name]?.()||"").join("")}
    </div>
    <a class="archive-link" href="#/archive">${icon("archive",18)} Archived subjects <span>${subjects.filter(s=>s.archived).length}</span></a>`;
}
// ===== DASH 01. DASHBOARD & SUBJECT CARDS — END =====

// ===== DASH 02. LIVE CLOCK — START =====
export function updateClock() {
  const now=new Date(),face=document.querySelector(".analog-face");
  if(face){face.style.setProperty("--hour-angle",((now.getHours()%12)*30+now.getMinutes()*.5)+"deg");face.style.setProperty("--minute-angle",(now.getMinutes()*6+now.getSeconds()*.1)+"deg");face.style.setProperty("--second-angle",(now.getSeconds()*6)+"deg");}
  const clock=document.querySelector("#live-clock");
  if(clock)clock.textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());
  const date=document.querySelector("#clock-date");if(date)date.textContent=formatDate(new Date());
}
// ===== DASH 02. LIVE CLOCK — END =====
