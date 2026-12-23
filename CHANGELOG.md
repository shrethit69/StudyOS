# Changelog

## 1.0.0 — Visual fixes and first release
- Visible moving CSS ambient glow for all wallpapers; independently optional, respects motion Off/reduced motion.
- Distinct opaque solid, adjustable tinted glass and stronger outlined cards; live preview and clock reflect surface selection.
- No new data format, external runtime dependency, paid service or major feature.
- Verification now checks actual computed surface differences and changing animated transforms, not only stored settings. Source archive and code map for recovery and future edits. Physical-device acceptance pending.

## 0.9.0 — Appearance and visual customization
- Dedicated Customize sidebar page, live preview, eight presets, custom background/panel/accent colors, CSS gradient wallpapers, optional compressed personal images.
- Glass, outline and solid panels, adjustable transparency, radius, native fonts, density, sidebar position/width and clock design/size.
- Subject icons/colors/covers; per-widget width/height presets in addition to visibility/order.
- Configurable motion, optional heavy CSS effects, animated wallpaper and synthesized sounds; reduced-motion support.
- Local persistence, validated backup/restore and asset deletion, offline cache update; no extra bundled assets.

## 0.8.0 — Combined study planning and dashboard
- Syllabus completion status and per-subject progress.
- In-app revision reminders using existing revision records; exam countdown with date management.
- Recorded study statistics for 7/30 days, subject totals, study days and visits.
- Recent materials with direct reopening, customizable widget visibility and ordering.
- Validated backup record types, cascade removal and offline asset updates; no paid services.

## 0.6.1 — Visible build version
- Show the current build beside the StudyOS name and in the browser title, including compact navigation.
- Fetch fresh shell assets on service-worker upgrades to avoid mixing cached release files.

## 0.6.0 — PDF drawing and rendering optimization
- Added a collapsible PDF drawing toolbox: pen, custom color and thickness, stroke eraser, undo/redo, clear page and scroll/text selection mode.
- Store editable PDF-coordinate strokes by material and page; preserve original files, highlights, and existing data; include strokes in validated backups and deletion cascades.
- Limit PDF render jobs to two across the whole workspace; prioritize nearby pages, cancel offscreen jobs and avoid full-document scans on scrolling.
- No bookmarks or thumbnail sidebar. Undo/redo history is session-local.
- Offline shell includes both new modules.

## 0.5.0 — Universal reading workspace and answer images
- Added local read-only DOCX, PPTX and TXT previews and original-file download; no external conversion service.
- Added open-document type filters in the old search row, moving PDF search into the tool bar.
- Added multiple binary image attachments to document-specific answers and full backup/restore, edit, deletion and cascade support.
- Bundled fflate (MIT) for local OOXML reading; cached offline.
- Added browser tests with real generated Office files and backup restoration. Advanced Office layouts remain approximate.

## 0.4.2 — Two-way cloud backup workflow
- Replaced failed direct peer pairing with timestamped private folder backups and mobile share/download.
- Remember the desktop folder; browse history, restore latest or select an older version.
- Include device name and backup time; complete atomic replacement, with recovery download.
- Added backup folder tests and duplicate-prevention integration checks. No external OAuth or background sync.

## 0.4.1 — Direct device sync
- Implemented direct local-network transfers; actual laptop/tablet pairing failed in user testing.
- Superseded by the cloud folder workflow.

## 0.4.0 — Global tools, stacked video and portable storage

- Moved ten retained tools to the global Tabs Bar library, with personal/chapter context and expand/restore. Removed the four unwanted tool interfaces while preserving historical records.
- Added YouTube panes to the existing PDF/image document stack, including saved links, independent height, expand/restore and explicit online loading.
- Added storage statistics, persistent-storage request, binary export/import, backup validation, recovery-download prompt and atomic restore.
- Added PWA manifest, icons and versioned local app-shell caching including PDF/KaTeX assets.
- Added optional Google Drive application-data snapshots using user-authorized OAuth; immutable versions, manual upload/download/restore, no automatic merging.
- Added backup and Phase 4 smoke tests. Tablet hosting and real Google OAuth setup still require user configuration.

## 0.3.0 — Study tools and document height

- Fixed document panes shrinking as multiple PDFs/images are opened. Added independent, saved 50–180% height settings.
- Added all 14 approved study tools with configurable pins, chapter-local data and full-panel expansion.
- Locally bundled KaTeX for equations; added safe scientific calculations, engineering unit conversions and function plotting.
- Added study timer with logged intervals and dashboard totals, sketchpad, text editor, chapter tasks, revision planner, flashcards and quizzes.
- Added engineering glossary with personal definitions and online YouTube embeds with external-link fallback.
- Added maths and tool integration tests; preserved the existing database and document files.
- PWA, backup/export/import, cross-device sync and inline rich-text/handwritten notes remain pending.

## 0.2.0 — Document workspace and Materials Hub

- Bundled PDF.js and fonts/worker assets locally for offline PDF reading.
- Added separate binary document storage in the existing IndexedDB schema.
- Implemented vertically stacked independent PDF/image viewers, lazy page rendering and canvas cleanup.
- Added selected-document toolbar, zoom, clockwise rotation, fit controls, page navigation, text search, selection and persistent page highlights.
- Added persistent document positions, adjustable workspace layout, active document selection, and expandable document/notes/answer panels.
- Added chapter Materials Hub with multi-file uploads, drag/drop, grid/list, thumbnails, favourites, filters, renaming, external links and deletion.
- Added document-specific answer banks with optional page references.
- Added cascading deletion of material metadata, binary files, answer records and highlights.
- Added cache-safe local server for easier upgrades and dedicated integration tests.
- Tool library, richer editing, embedded video, installable PWA, cross-device sync and backup/import/export are pending.

## 0.1.1 — Collapsible navigation sidebar

- Added a narrow icon rail and expand/restore control.
- Added expandable subject groups with direct chapter links and active-page highlighting.
- Sidebar preferences are saved locally without changing the existing storage schema or clearing study data.
- Updated tests and beginner-friendly upgrade instructions.

## 0.1.0 — Foundation

- Fresh responsive, dark StudyOS interface based on the agreed dashboard and chapter structure.
- Added IndexedDB storage, subject and chapter management, archives, tasks, widget settings, actual local chapter-opening statistics, clock and resume.
- Added persistent plain-text chapter notes and expand/restore.
- Added Windows launcher, file map, project specification and smoke test.
- Document viewing, Materials, document answer banks, sync and other tools are pending.
