// ===== CH 01. SUBJECT HUB — START =====
import { icon } from "./icons.js";
import { escapeHTML as e, button, iconButton } from "./ui.js";
import {syllabusProgress,SYLLABUS_STATES,SYLLABUS_LABELS} from "../storage/planning-model.js";
import {progressMeter} from "./planning-widgets.js";
export function renderSubject(subject, chapters, syllabus=[],look={icon:"book",color:"#8baafa"}) {
  const list=chapters.filter(c=>c.subjectId===subject.id);
  return `<a class="breadcrumb" href="#/">${icon("back",16)} All subjects</a>
  <header class="page-heading"><div><div class="eyebrow subject-heading-icon" style="--subject-color:${look.color}">${icon(look.icon,20)} SUBJECT</div><h1>${e(subject.name)}</h1><p class="muted">${list.length} ${list.length===1?"chapter":"chapters"}</p></div>${button("new-chapter","New chapter","plus","primary",subject.id)}</header>
  <section class="panel subject-progress"><div><h2>Syllabus completion</h2><p class="muted small">Mark each chapter as you study.</p></div>${progressMeter(syllabusProgress(list,syllabus))}</section>
  <div class="chapter-list">${list.map((c,i)=>`<article class="chapter-card"><div class="chapter-icon">${icon("folder",24)}</div><div class="chapter-details"><p class="muted small">Chapter ${i+1}</p><h3><a href="#/subject/${e(subject.id)}/chapter/${e(c.id)}">${e(c.name)}</a></h3></div><label class="chapter-status"><span class="muted small">Progress</span><select aria-label="Progress for ${e(c.name)}" data-syllabus-chapter="${e(c.id)}">${SYLLABUS_STATES.map(status=>`<option value="${status}" ${(syllabus.find(r=>r.chapterId===c.id)?.status||"not-started")===status?"selected":""}>${SYLLABUS_LABELS[status]}</option>`).join("")}</select></label><div class="icon-actions">${iconButton("rename-chapter","Rename "+c.name,"pencil",c.id)}${iconButton("delete-chapter","Delete "+c.name,"trash",c.id)}</div><a class="button secondary" href="#/subject/${e(subject.id)}/chapter/${e(c.id)}">Open ${icon("arrow",16)}</a></article>`).join("")}
  ${list.length?"":`<div class="empty-card"><div class="empty-icon">${icon("folder",30)}</div><h3>Your chapters go here</h3><p class="muted">Add a chapter to create its own study workspace.</p>${button("new-chapter","Add chapter","plus","primary",subject.id)}</div>`}</div>`;
}
// ===== CH 01. SUBJECT HUB — END =====

// Chapter workspace is implemented in components/workspace.js.

// ===== CH 03. ARCHIVED SUBJECTS — START =====
export function renderArchive(subjects, chapters) {
  const list=subjects.filter(s=>s.archived);
  return `<a class="breadcrumb" href="#/">${icon("back",16)} Dashboard</a><header class="page-heading"><div><h1>Archive</h1><p class="muted">Keep completed subjects for future reference.</p></div></header>
    <section class="chapter-list">${list.map(s=>`<article class="chapter-card"><div class="chapter-icon">${icon("archive",24)}</div><div class="chapter-details"><h3>${e(s.name)}</h3><p class="muted small">${chapters.filter(c=>c.subjectId===s.id).length} chapters</p></div>${button("restore-subject","Restore","restore","secondary",s.id)}${iconButton("delete-subject","Delete "+s.name,"trash",s.id)}</article>`).join("")}
    ${list.length?"":`<div class="empty-card"><div class="empty-icon">${icon("archive",30)}</div><h3>No archived subjects</h3><p class="muted">Archive a subject from the dashboard and restore it whenever needed.</p></div>`}</section>`;
}
// ===== CH 03. ARCHIVED SUBJECTS — END =====
