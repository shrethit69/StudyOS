// ===== NAV 01. SIDEBAR LAYOUT AND SUBJECT TREE — START =====
// The sidebar is independent of the main workspace. Changing its width or
// opening a subject's navigation group does not recreate the chapter content.
import { icon } from "./icons.js";
import { escapeHTML as e } from "./ui.js";
import {subjectStyle,subjectStyleId} from "../storage/appearance-model.js";

const shell = document.querySelector(".app-shell");
const toggle = document.querySelector("#sidebar-toggle");
const tree = document.querySelector("#subject-navigation");

const currentPage = active => active ? ' aria-current="page"' : "";

export function renderSidebar({ subjects, chapters, route, preferences,subjectStyles=[] }) {
  const collapsed = preferences.collapsed;
  shell.classList.toggle("sidebar-collapsed", collapsed);
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  toggle.setAttribute("aria-label", toggleLabel);
  toggle.setAttribute("title", toggleLabel);
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.innerHTML = icon(collapsed ? "panelOpen" : "panelClose", 20);

  document.querySelectorAll("[data-nav]").forEach(link => {
    const active = link.dataset.nav === (["archive","home","storage","appearance"].includes(route.screen)?route.screen:"");
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  tree.innerHTML = subjects.filter(subject => !subject.archived).map((subject,index) => {
    const look=subjectStyle(subjectStyles.find(r=>r.id===subjectStyleId(subject.id)),index);
    const groupOpen = preferences.expandedSubjects.includes(subject.id);
    const subjectActive = route.subject?.id === subject.id;
    const subjectPage = subjectActive && route.screen === "subject";
    const list = chapters.filter(chapter => chapter.subjectId === subject.id);
    return `<div class="nav-subject-group">
      <div class="nav-subject-row ${subjectActive ? "subject-active" : ""}">
        <a class="nav-subject-link ${subjectPage ? "active" : ""}" href="#/subject/${e(subject.id)}" title="${e(subject.name)}" aria-label="${e(subject.name)}" data-nav-subject="${e(subject.id)}"${currentPage(subjectPage)}>
          <span class="nav-subject-icon" style="--subject-color:${look.color}">${icon(look.icon, 18)}</span><span class="nav-label">${e(subject.name)}</span>
        </a>
        <button type="button" class="nav-tree-toggle" data-toggle-subject="${e(subject.id)}" title="${groupOpen ? "Collapse" : "Expand"} ${e(subject.name)}" aria-label="${groupOpen ? "Collapse" : "Expand"} ${e(subject.name)}" aria-expanded="${groupOpen}" aria-controls="nav-chapters-${e(subject.id)}">
          ${icon(groupOpen ? "chevronDown" : "arrow", 15)}
        </button>
      </div>
      <div class="nav-chapter-list" id="nav-chapters-${e(subject.id)}" ${groupOpen ? "" : "hidden"}>
        ${list.map(chapter => {
          const active = route.chapter?.id === chapter.id;
          return `<a href="#/subject/${e(subject.id)}/chapter/${e(chapter.id)}" data-nav-chapter="${e(chapter.id)}" class="nav-chapter-link ${active ? "active" : ""}" title="${e(chapter.name)}"${currentPage(active)}><span class="nav-chapter-dot"></span><span>${e(chapter.name)}</span></a>`;
        }).join("")}
        ${list.length ? "" : '<p class="nav-empty">No chapters yet</p>'}
      </div>
    </div>`;
  }).join("");
  if (!subjects.some(s => !s.archived)) {
    tree.innerHTML = '<p class="nav-empty nav-label">Your subjects appear here.</p>';
  }
}
// ===== NAV 01. SIDEBAR LAYOUT AND SUBJECT TREE — END =====
