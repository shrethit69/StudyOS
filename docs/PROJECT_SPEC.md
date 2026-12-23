# StudyOS project specification

## Foundation

- Personal, study-oriented, modular workspace for the user's Windows laptop and Android tablet.
- Browser-first with installable progressive web app shell implemented in 0.4.0; tablet HTTPS hosting requires configuration.
- Free operation with no recurring charges or automatic billing; use open-source libraries and free services. Any paid service requires explicit user approval.
- Core offline functionality, local-first data and optional online enhancements.
- Synchronize subjects, chapters, materials, notes and progress via private cloud folder snapshots. Both devices can create and restore; a restore fully replaces local workspace data. No developer account is needed.
- No semester hierarchy; completed subjects may be archived and restored. Archived cloud files still count toward their provider's quota.

## Approved interface

### Dashboard
- Subject cards with create, rename, open, archive and delete controls.
- Customizable live clock, quick resume, study activity and today's tasks.
- Archive accessible from home.
- Collapsible left Tabs Bar inspired by vertical browser tabs, with Dashboard, expandable subject groups, direct chapter links, and Archive. Highlight the current page, retain layout preferences, and preserve the main workspace when toggling the sidebar.
- Attractive modern dark theme, responsive on desktop and tablet.

### Subject hub
- Each subject has independent chapters with create, rename, open and delete controls.
- A chapter is a persistent study workspace.

### Chapter workspace
- Adjustable document-to-utilities split, with initial design 70/30 and adjustable through 50/50.
- Multiple vertically stacked PDF/image viewers. Each viewer scrolls its document independently; the outer stack scrolls between viewers via its own scrollbar/touch-friendly control.
- Selecting a viewer switches the common top toolbar and associated answer bank. Each document preserves its own zoom, rotation, page, reading position and independent viewer height (100% default, adjustable 50–180%).
- Toolbar includes zoom, rotation, navigation, search, highlighting, and full-panel expand/restore as appropriate.
- Chapter-wide notes, plain and rich text plus basic handwriting/sketch support.
- Document-specific answer banks, with optional links to PDF pages/questions.
- All major panels expand to fill the workspace and restore previous layout/content.
- Materials opens from the chapter without losing document state.

### Materials hub
- Grid by default; list optional. Chapter-specific document, image, video and link management.
- Upload multiple files, drag/drop, thumbnails/previews, filenames, sizes, renaming, deletion, search, filters, favourites.
- Opening a compatible item adds/selects the document viewer. Online videos and websites are handled by suitable tools, without claiming offline access to external content.

### Tool library
- Open tools in the workspace, pin frequent tools, expand/restore and preserve contents.
- Pin defaults: Unit Converter, Study Timer, Sketchpad.
- Other implemented tools: Graph Plotter, Equation Editor, Formula Library, Task List, Revision Planner, YouTube and Dictionary. Calculator, Text Editor, Flashcards and Quiz removed at user request; historical records remain preserved. The Tools tab is globally available, with personal and chapter contexts. YouTube opens directly in the document stack.
- Additional useful free tools may be added over time; avoid needless clutter.

## Development sequence

1. Foundation: dashboard, navigation, subject/chapter CRUD, storage, archive, basic notes and Windows launcher.
2. Workspace: efficient PDF rendering, multiple document panes, image viewing, materials, independent scrolling and document state, answer banks.
3. Tools: implement the approved library in small testable batches.
4. PWA, offline cache, backup/export/import, synchronization and storage management.
5. Final polishing, laptop and tablet verification and performance tests.

Local storage and sync are designed together from the start. Phase 2 uses record-based IndexedDB with stable IDs, timestamps, separately stored binary files, and atomic file/metadata writes. The 0.4.0 release includes adjustable document panes, ten retained tools in a global library, online YouTube panes, offline app-shell caching, portable binary backup and atomic restore, and private cloud folder snapshots as of 0.4.2. The dictionary is an offline engineering glossary. Actual cloud-folder uploads and Android sharing must be checked on the user’s devices. Automatic background sync/merging, rich notes, inline handwriting, broader annotation tools and final polish remain planned.

## Coding and change management

- User has no coding background. Use descriptive names, readable file organization, explanatory comments and searchable numbered START/END section markers.
- Keep features in separate modules. Explain what each file contains in README.
- Work in tested stages. Group related functionality when reliable. Avoid requiring the user to copy individual snippets when a complete working file or version is available.
- Give exact filename, search marker, replacement instructions, expected result and verification for any manual edit.
- Preserve previous working releases and version history; record changes in CHANGELOG.
- Every release must update the visible build version beside StudyOS and in the browser title (`index.html`), the service-worker cache version, README and CHANGELOG together.
- Test both the changed feature and relevant existing functionality. State clearly which features are implemented, which are placeholders and any remaining limitations.
- Never silently lose data; surface failed saves and preserve recovery options. Use a non-destructive route for archiving, and explicit confirmation for permanent deletion.
- Prefer the balanced coding model and avoid large repeated full-code generations. Suggest a model switch only when materially helpful.

## 0.5.0 and following phases
- Universal local reading: PDF, DOCX, PPTX, TXT, images and video; Office is read-only.
- Type filters in former search row; PDF search in document tools.
- Answer bank supports binary image attachments with backup and cascade deletion.
- Further approved work: syllabus completion tracker, revision reminders, study activity statistics, customizable dashboard widgets, exam countdown, recently opened materials, light/dark theme, smooth animations. Separate handwritten notes and Office editing deferred.

## 0.6.0 — PDF drawing and rendering
- Collapsible pen, color, thickness, whole-stroke eraser, undo/redo, clear-page drawings and navigation mode; no bookmarks or thumbnails.
- PDF-space page-scoped strokes saved separately from original PDFs, included in backups; history lasts for the active chapter visit.
- Shared two-job PDF rendering queue and nearby-page tracking; existing document tools preserved.

## 0.8.0 — Study planning and dashboard (combined phases 0.7 and 0.8)
- Track chapter status manually and use explicit completion for syllabus progress. Reuse revision records across dashboard and tools. Add subject-linked exam dates, countdown and past exams. In-app reminders, not background push.
- Timer-based recorded study time, distinct from chapter openings; 7/30-day chart and subject breakdown. Recent material history from deliberate opens/selections; retain widget choices, add optional new widgets, order and reset controls.
- Backup, offline and cascade deletion cover all new records; update both devices before transferring new snapshots. Theme and animation polish remains next.


## 0.9.0 — Appearance and visual customization
- Independent Customize route with eight built-in palettes, custom colors, CSS gradient and solid wallpapers, glass/outline/solid panels, adjustable transparency/radius, native font choices and density.
- Subject icon, color, CSS cover and optional personal image; optional wallpaper and cover uploads compressed locally. No new external assets, custom font downloads or paid resources.
- Sidebar position/width; three clock styles and size presets; dashboard widget visibility/order and width/height presets.
- Motion intensity and independent opt-in heavy glass/3D hover, wallpaper movement and synthesized interface sounds. Respect reduced-motion preferences; keep PDF and Office page content unaffected.
- Store appearance, subject styles and compressed image assets in local IndexedDB with validated full backup/restore, offline support and cascade cleanup. Keep existing study data unchanged.


## 1.0.0 — First release and acceptance
- Make animated wallpaper visible with one optional moving CSS glow; maintain existing independent switches, motion Off and reduced-motion behavior.
- Distinguish solid, glass and outlined cards visibly in real views and preview. Heavy blur optional; preserve document content.
- Retain IndexedDB and backup schema; no destructive migration. Bundle a source-only recovery ZIP and maintain the code map. Workspace snapshots separately contain user data.
- Automated browser and model regressions required before publication; physical laptop and tablet tests determine final acceptance. Automatic background cloud sync is not included.
