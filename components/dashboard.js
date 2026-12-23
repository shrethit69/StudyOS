// ===== DASH 01. DASHBOARD & SUBJECT CARDS — START =====
import { icon } from "./icons.js";
import { escapeHTML as e, button, iconButton, localDate, formatDate } from "./ui.js";
const widgetNames = ["Clock","Quick Resume","Study Activity","Today's Tasks"];
const colours = ["#8baafa","#c6a1ec","#efb18b","#8cccb6","#f2cd8a","#9cbce0"];

function subjectCard(subject, index, chapters) {
  const count=chapters.filter(c=>c.subjectId===subject.id).length;
  return `<article class="subject-card" style="--subject-color:${colours[index%colours.length]}">
    <div class="card-head"><div class="subject-symbol">${icon("book",25)}</div><div class="icon-actions">
      ${iconButton("rename-subject","Rename "+subject.name,"pencil",subject.id)}
      ${iconButton("archive-subject","Archive "+subject.name,"archive",subject.id)}
      ${iconButton("delete-subject","Delete "+subject.name,"trash",subject.id)}
    </div></div>
    <a class="subject-title" href="#/subject/${e(subject.id)}">${e(subject.name)}</a>
    <p class="muted small">${count} ${count===1?"chapter":"chapters"}</p>
    <a class="subject-open" href="#/subject/${e(subject.id)}">Open subject ${icon("arrow",16)}</a>
  </article>`;
}

export function renderDashboard({ subjects, chapters, tasks, visits, sessions=[], settings }, customOpen) {
  const active=subjects.filter(s=>!s.archived);
  const enabled=settings.widgets;
  const last=chapters.find(c=>c.id===settings.lastChapter);
  const lastSubject=last&&active.find(s=>s.id===last.subjectId);
  const today=localDate();
  const todaysTasks=tasks.filter(t=>t.date===today);
  return `<header class="page-heading"><div><div class="eyebrow">PERSONAL WORKSPACE</div><h1>Dashboard</h1><p class="muted">Everything you need for your next study session.</p></div>${button("customize","Customize","settings","secondary")}</header>
    ${customOpen?`<section class="panel settings-panel"><h2>Dashboard widgets</h2><div class="widget-options">${widgetNames.map(w=>`<label class="check-row"><input type="checkbox" data-widget="${e(w)}" ${enabled.includes(w)?"checked":""}> ${e(w)}</label>`).join("")}</div></section>`:""}
    ${enabled.includes("Clock")?`<section class="clock-panel"><div><p class="clock-date" id="clock-date">${formatDate(new Date())}</p><div class="live-clock" id="live-clock"></div></div><div class="clock-art" aria-hidden="true"><i></i><i></i><i></i><i></i><b>✦</b></div></section>`:""}
    <div class="section-heading"><div><h2>Subjects</h2><p class="muted small">${active.length} active</p></div>${button("new-subject","New subject","plus","primary")}</div>
    <section class="subject-grid">
      ${active.map((s,i)=>subjectCard(s,i,chapters)).join("")}
      ${active.length===0?`<div class="empty-card"><div class="empty-icon">${icon("book",30)}</div><h3>Create your first subject</h3><p class="muted">Organize your study material into subjects and chapters.</p>${button("new-subject","Create subject","plus","primary")}</div>`:""}
    </section>
    <div class="widget-grid">
      ${enabled.includes("Quick Resume")?`<section class="panel resume-panel"><div class="resume-icon">${icon("restore",25)}</div><div class="resume-copy"><p class="muted small">Continue studying</p><h3>${lastSubject?e(last.name):"Ready when you are"}</h3><p class="muted small">${lastSubject?e(lastSubject.name):"Open a chapter to start."}</p></div>${lastSubject?`<a class="button primary" href="#/subject/${e(lastSubject.id)}/chapter/${e(last.id)}">Resume ${icon("arrow",16)}</a>`:""}</section>`:""}
      ${enabled.includes("Study Activity")?activityWidget(visits,sessions):""}
      ${enabled.includes("Today's Tasks")?`<section class="panel"><div class="section-heading compact"><div><h2>Today's tasks</h2><p class="muted small">${todaysTasks.filter(t=>t.done).length} of ${todaysTasks.length} complete</p></div>${button("new-task","Add","plus","secondary")}</div>
        ${todaysTasks.length?todaysTasks.map(t=>`<div class="task-row"><label class="check-row ${t.done?"done":""}"><input type="checkbox" data-task="${e(t.id)}" ${t.done?"checked":""}><span>${e(t.name)}</span></label>${iconButton("delete-task","Remove task","trash",t.id)}</div>`).join(""):`<p class="muted">No tasks planned for today.</p>`}</section>`:""}
    </div>
    <a class="archive-link" href="#/archive">${icon("archive",18)} Archived subjects <span>${subjects.filter(s=>s.archived).length}</span></a>`;
}
// ===== DASH 01. DASHBOARD & SUBJECT CARDS — END =====

// ===== DASH 02. ACTIVITY WIDGET — START =====
// Recorded study timer intervals provide duration; opening counts remain useful.
function activityWidget(visits,sessions) {
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date();date.setDate(date.getDate()-6+i);const day=localDate(date);
    return {label:new Intl.DateTimeFormat(undefined,{weekday:"short"}).format(date),count:visits.filter(v=>v.date===day).length,ms:sessions.filter(v=>v.date===day).reduce((sum,v)=>sum+(v.durationMs||0),0)};
  });
  const duration=days.reduce((sum,d)=>sum+d.ms,0);
  const total=days.reduce((sum,d)=>sum+d.count,0);
  const format=ms=>{const seconds=Math.floor(ms/1000);const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60;return h?h+"h "+m+"m":m?m+"m":seconds+"s";};
  const peak=Math.max(1,...days.map(d=>duration?d.ms:d.count));
  return `<section class="panel activity-panel"><p class="muted small">Study activity · last 7 days</p><div class="activity-total">${duration?format(duration):total}</div><p class="muted small">${duration?"Recorded study time · "+total+" chapter openings":"Chapter openings · start a study timer to track time"}</p><div class="activity-chart" aria-label="${days.map(d=>d.label+" "+(duration?format(d.ms):d.count)).join(", ")}">${days.map(d=>{const v=duration?d.ms:d.count;return `<div class="chart-col"><div class="bar-track"><div class="bar" style="height:${v?Math.max(8,100*v/peak):3}%"></div></div><span>${d.label}</span></div>`;}).join("")}</div></section>`;
}
export function updateClock() {
  const clock=document.querySelector("#live-clock");
  if(clock)clock.textContent=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());
  const date=document.querySelector("#clock-date");if(date)date.textContent=formatDate(new Date());
}
// ===== DASH 02. ACTIVITY WIDGET — END =====
