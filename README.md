# StudyOS 1.0.0 — First release

A free, personal, local-first study workspace for your Windows laptop and Android tablet. Core tools and locally stored materials do not require the internet.

## 1. Open or upgrade on Windows

1. Stop the previous server using Ctrl+C.
2. Extract this ZIP into a new folder. Keep the old folder as a source backup.
3. Open the inner `StudyOS` folder in VS Code.
4. Run `py -3 start.py` in the terminal (or double-click `start-studyos.bat`).
5. Open `http://127.0.0.1:8765/` in the same browser profile as before. Press Ctrl+F5 if necessary. Keep the server running for initial installation.
6. Visit **Storage & sync → Export workspace** to save a recovery copy.

The database stays at the same address and browser profile, so changing the extracted folder does not delete the old data. A different browser, profile, host or port creates a separate local database.

## New in 1.0.0
- The optional animated wallpaper now moves a visible CSS glow across any wallpaper, including plain colors and personal images. Subtle motion uses a 12-second sweep; lively uses 8 seconds. No external animation libraries or asset downloads.
- **Solid** surfaces are opaque, **Glass** surfaces have adjustable transparency, a tinted highlight and optional heavy blur, and **Outlined** surfaces use a strong accent border and lighter fill. The live preview shows these same styles.
- Heavy effects, background animation and sounds remain opt-in. Motion Off and device reduced-motion settings stop the animation. PDF and Office document pages retain their original appearance.
- This release retains the same IndexedDB and snapshot format as 0.9.0. No data migration or reset is needed. Export a workspace snapshot before updating, and use the same browser profile and website address. Full physical-device acceptance testing remains pending.
- The source archive contains program files, tests and documentation, not your study materials. Export a separate workspace backup for subjects, PDFs, notes, answers and preferences.

## New in 0.9.0
- Open **Customize** in the sidebar for live appearance controls: eight built-in palettes, custom colors, solid or gradient backgrounds, glass/solid/outline panels, transparency, corner radius, system fonts and density.
- Optional personal wallpaper and subject cover image uploads are resized and compressed locally (400 KiB and 160 KiB respectively). Built-in covers and wallpapers are CSS-generated; no additional downloaded assets or paid services.
- Customize each subject's icon, color and cover; choose sidebar position/width and digital, analog or minimal clock. Dashboard widgets have visibility, order and width/height presets, rather than unrestricted drag resizing.
- Motion intensity, heavy glass blur/3D hover, animated wallpaper and synthesized interface sounds are configurable. Heavy effects, animated wallpaper and sounds are off initially; system reduced-motion preferences are respected. Original document content is unchanged.
- Appearance settings, subject styles and optional photos are local, offline-ready and included in workspace backups. Update both devices before exchanging backups using these new records. Reset appearance returns interface settings to defaults without deleting subject styles, uploaded images or study data.
- Code: `storage/appearance-model.js` (defaults, validation and palettes), `components/appearance-runtime.js` (theme application and image processing), `components/appearance-hub.js` (controls), `styles/appearance.css` (visual styling).

## New in 0.8.0 (combined 0.7 + 0.8)
- Chapter progress (Not started, Studying, Complete) in each subject and chapter; syllabus completion percentages on subject cards and dashboard. Only chapters explicitly marked Complete count toward completion.
- Revision reminders are the same records as the existing Revision Planner, with overdue/due dates, quick add, completion, reschedule, rename, delete, personal or chapter context. Due count appears in navigation. Reminders are in-app only, not background notifications.
- Exam countdown with subject, name, and local calendar date; edit dates, rename, delete, past exams.
- Activity statistics: persisted 7/30-day view, recorded timer duration, study days, chapter openings, subject breakdown. Timer segments are recorded when paused or completed; opening a chapter is not counted as time.
- Recently opened materials: explicit opens/selections, one record per material, latest six on home dashboard, direct reopen. Old material recency before this release is not inferred.
- Widget customization: show/hide, reorder, reset; previously chosen widgets retained and new widgets enabled on first upgrade. Clock and Subjects retain their fixed positions.
- All data stays local, works offline, and is included in existing full-workspace backups. Both devices need this release before exchanging backups containing the new record types.
- Code: `storage/planning-model.js` (calendar, progress, activity), `components/planning-widgets.js` (dashboard cards), `app.js` (planning and storage actions).

## New in 0.6.1
- The current build version is displayed beside StudyOS and in the browser tab. Use it to confirm a release has loaded.

## New in 0.6.0
- Select a PDF and click **Draw** on the right of the document filters. Pen, eraser, color, thickness, scroll/text selection, undo, redo and clear current page are available only when expanded. Close Draw to return to normal reading.
- Mouse, touch and stylus pointer input; drawings stay attached to their original PDF page through zoom, rotation and reopening. Eraser removes complete strokes. Undo/redo remembers the last 50 actions per document during the current chapter visit; drawings themselves persist. No PDF files are modified.
- Drawing data is included in workspace backups. Update both devices before transferring a backup with drawings; previous backups remain compatible with 0.6.0.
- Two simultaneous PDF render jobs across all open documents, with fair scheduling, offscreen cancellation and visible-page-only work. Actual device speed depends on document complexity and hardware.
- No page bookmarks or thumbnail sidebar.
- Code: `components/pdf-ink.js` handles page drawing; `components/pdf-render-queue.js` handles the shared render budget; `components/workspace.js` manages drawing controls and persistence.

## New in 0.5.0
- Read DOCX, PPTX and TXT alongside PDFs, raster images and YouTube videos. The original files are kept locally and included in backups. Office preview is read-only, supports basic Word text/formatting, tables and embedded raster images, and static PowerPoint slide text and images. Complex layout, charts, animations, equations, legacy DOC/PPT and editing are not guaranteed; use Download original for full fidelity. Preview limits: 64 MB Office archives, 128 MB expanded supported parts, 250 slides, 8 MB TXT.
- The document-type filter bar occupies the former PDF search row. PDF text search is now part of the document toolbar; All preserves the fully stacked workspace.
- Attach up to eight raster images to each answer (20 MB per image). Image-only answers are supported; deleting an answer, material or chapter also removes its attached images.
- The service worker caches the offline readers. Update both devices before restoring a backup containing new formats or answer images; older versions cannot read those new records.

## 2. What's new in 0.4.0

- **Tabs Bar → Tools:** the ten remaining tools share a library accessible from any screen. The panel opens over your current workspace without destroying the chapter. Expand it for more space; close it to return. Choose Personal tools or a chapter from the context menu. Pins are global; individual tool contents are kept in that context.
- **Removed tools:** Calculator, Text Editor, Flashcards and Quiz no longer appear and their executable interface code is removed. Their historical records are deliberately preserved in backup and local storage. Existing chapter notes and answers are not removed.
- **Video in the document stack:** click Add video in a chapter, paste a YouTube link or ID and name it. Or select the YouTube tool, pick a chapter context, then Open in chapter workspace. Saved video materials open from the Materials Hub just like PDFs. Press Load video to initiate the online player. Select its header to resize/expand/close; PDF-specific controls are disabled for video. Stop video removes the player. Video links and height are saved, not the streaming video or exact playback position.
- **Storage & sync:** view local counts, binary material size, browser quota estimate and request persistent storage.
- **Backup and restore:** a portable .studyos file holds all records and the original PDF/image blobs. Restore validates the file, offers a recovery download, asks for confirmation and replaces the current database transactionally.
- **Offline PWA:** app shell, local PDF engine, fonts and tools are cached after the first successful online load. Your documents remain in IndexedDB. On compatible browsers you can install StudyOS as an app. YouTube and cloud file transfer require internet.
- **Cloud folder backups:** write timestamped backups to a remembered desktop folder, choose older backups or restore latest, and use the Android cloud file picker and upload/share workflow in either direction. No developer account or API credentials needed.

## 3. Tool library

Pinned by default for new users: Unit Converter, Study Timer, Sketchpad. Add/remove pins in All tools. Previous pins that refer to removed tools are filtered.

| Tool | Function |
| --- | --- |
| Unit Converter | Engineering unit conversions, including temperature |
| Graph Plotter | Plot functions of x |
| Equation Editor | Local KaTeX formula preview; save to formula library |
| Formula Library | Built-in and personal equations |
| Study Timer | Countdown, stopwatch, logged study intervals |
| Sketchpad | Freehand strokes, undo/redo and PNG download |
| Task List | Tasks for selected chapter or personal context |
| Revision Planner | Dated revision tasks |
| YouTube | Online preview, saved links, open in chapter stack |
| Dictionary | Offline engineering glossary and personal definitions |

Timers use saved timestamps. When a timer's scope is not mounted, its elapsed time is calculated upon reopening that scope, rather than providing a background OS notification.

## 4. Existing workspace

- Home clock, customizable widgets, resume, tasks and study activity.
- Subjects, chapters, archive/restore, collapsible navigation and direct chapter links.
- Multiple independently scrolling PDF/image/video panes. Default each pane is 100% of stack height; change selected height (50–180%). Viewer width and expand/restore remain available.
- Selected PDF toolbar: zoom, rotation, fit modes, page navigation, search and stored text highlights. Scanned PDFs without text layers do not support text-selection/search.
- Materials Hub: local PDF and raster image uploads, drag/drop, grid/list, thumbnails, favourites, search, rename, delete and video/link management.
- Persistent chapter notes and document-specific answer entries. Video panes do not use page-based answer banks.

## 5. Backup and safe device transfer

On the source device:
1. Close other StudyOS browser tabs and save your work.
2. Open Storage & sync and click Export workspace.
3. Confirm that a .studyos file has downloaded. Keep this file in a safe folder. You can transfer it through your own Google Drive, OneDrive or a USB copy.

On the destination device:
1. Open StudyOS.
2. Open Storage & sync → Restore backup and select the .studyos file.
3. StudyOS shows the counts and downloads a recovery snapshot of the existing destination data. Confirm that it saved before approving replacement.
4. StudyOS reloads with the restored workspace.

A restore **replaces all local subjects, chapters and materials**; it is not a merge. Close other tabs first. Backups contain personal notes and materials in readable form, not encrypted; keep them private. Keep original files elsewhere until you have verified your backup. Clearing browser data, storage eviction or deleting the browser profile may remove local StudyOS data.

## 6. Install and access on a tablet

On the laptop, open StudyOS online once with the local server running. In Storage & sync, check offline readiness. Chrome/Edge may show an install icon or an Install app option in the menu.

The loopback address `127.0.0.1` only works on the laptop itself. For an Android tablet, use a **static HTTPS host** that you are authorized to use (a free static hosting plan is sufficient for this source-only app, subject to its terms and limits). Upload only the contents of the inner StudyOS source folder, including the vendor, assets, manifest and service worker. Do not upload private documents, backup files or credentials into the website or repository. Use the resulting HTTPS address in Chrome, then choose Install app or Add to Home screen if available. After the shell is cached, use Restore backup to move your data from the laptop to the tablet.

No hosting account has been created or connected in this version. The first visit needs internet; offline use works only after the service worker successfully caches its assets. A hosted domain uses a different database from localhost. Export first, then restore on the new origin. A server is not needed for normal offline use after caching. Before upgrading a hosted version, retain a backup; reload after the new service worker activates.

## 7. Two-way backup workflow (0.4.2)

**One initial setup on your laptop:** use your existing private Drive or OneDrive desktop sync folder. Create a dedicated StudyOS Backups subfolder, open StudyOS in Chrome or Edge, go to Storage & sync, select Choose backup folder, and choose that subfolder. Grant read/write permission. StudyOS remembers the folder when supported. Your sync app must be running and signed in; confirm its upload finishes before changing devices.

- **Laptop to tablet:** set the device name to Laptop. Back up workspace writes a timestamped file into the chosen folder. Wait for your cloud app to finish uploading. On the tablet select Restore backup and use the Google Drive file picker to choose the newest file. Review its time, source and totals, download the recovery backup, then confirm replacement.
- **Tablet to laptop:** set the device name to Tablet. Back up workspace prepares a file. If Share prepared backup is available, use it to choose Drive and the same backup folder. Otherwise the file downloads: open Drive, choose Upload, select the downloaded .studyos file, and put it in the same backup folder. Confirm upload finishes. On the laptop select Refresh backups and Restore latest backup or choose the tablet's timestamped version.
- **Backup history:** desktop folder history is based on timestamped filenames and excludes recovery backups. The tablet uses the Android file picker (the browser cannot automatically enumerate cloud folders there).
- **Replacement:** restore completely replaces records and files on only the current device. No merge or duplicates. Confirm the correct version; a local recovery download is made first. Keep recovery copies outside active history.
- This is manual snapshot transfer via your normal cloud service, not live sync. No API setup, public study files, cloud credentials in StudyOS or background upload by StudyOS. If a browser does not permit direct folder access or sharing, use the portable Download/Restore backup workflow. Always check cloud upload completion and free storage.

## 8. Find each part of the code

| Path | Contents |
| --- | --- |
| index.html | Application shell, Tabs Bar, dialogs |
| app.js | Navigation, records, subject/chapter/task actions, global tools and offline startup |
| components/sidebar.js | Tabs Bar / subject tree |
| components/dashboard.js | Dashboard, clock, activity, tasks |
| components/planning-widgets.js, storage/planning-model.js | Syllabus, revisions, exams, activity and recent materials |
| components/appearance-hub.js | Customize page markup and event handlers |
| components/appearance-runtime.js | Apply theme, local photo compression and optional sounds |
| storage/appearance-model.js | Presets, defaults, color contrast and validated settings |
| styles/appearance.css | Theme chrome, wallpapers, glass/outline surfaces, motion and responsive controls |
| components/pdf-ink.js, components/pdf-render-queue.js | Drawing geometry and two-job rendering budget |
| components/chapters.js | Subject chapter hub and archive |
| components/workspace.js | Chapter workspace, selection and expand/restore |
| components/office-reader.js | Local DOCX, PPTX and TXT read-only parsing |
| components/office-pane.js | Universal document viewer controls |
| storage/material-types.js | Shared upload and backup MIME rules |
| components/document-viewer.js | PDF/image rendering, individual scroll, annotations |
| components/video-pane.js | Embedded YouTube document pane |
| components/materials.js | Material gallery, uploads and links |
| components/answer-bank.js | Document-specific answers |
| components/global-tools.js | Global Tools tab, personal/chapter context |
| components/study-tools.js | Tool catalogue, pinning and persistent tool state |
| tools/math-engine.js | Safe math parser and unit conversions |
| tools/engineering.js | Converter, graph, equations and formulas |
| tools/productivity.js | Timer, sketchpad, tasks and revision planner |
| tools/reference.js | YouTube and engineering glossary |
| components/storage-panel.js | Storage dashboard, backup/restore and cloud controls |
| storage/database.js | IndexedDB records/files and atomic replacement |
| storage/backup.js | Binary backup serialization, validation and file download |
| storage/backup-folder.js | Timestamped names, folder access, safe writes and backup history |
| components/backup-folder-panel.js | Two-way folder and mobile backup controls |
| manifest.webmanifest, service-worker.js, offline-assets.js | Installable offline app shell |
| styles/main.css, styles/workspace.css, styles/tools.css, styles/phase4.css | Interface styling |
| start.py, start-studyos.bat | Windows local server |
| vendor/pdfjs, vendor/katex, vendor/fflate | Locally bundled third-party engines and licences — don't edit |
| tests/ | Developer tests |
| docs/PROJECT_SPEC.md | Requirements and coding rules |

Search numbered section markers with Ctrl+F or Ctrl+Shift+F. No Python libraries or Node.js packages are needed to run StudyOS. Developer tests use Node.js and optionally Playwright/Chromium, PyMuPDF, Pillow. PDF.js (Apache 2.0) and KaTeX (MIT) are bundled locally.

## 9. Verification and remaining work

Run each `tests/*_test.mjs` with Node.js (current version with ES module support). Browser tests use Python, Playwright, Chromium, PyMuPDF, Pillow, python-docx and python-pptx. Run each `tests/*smoke.py` separately; optionally set CHROMIUM_PATH to a local Chromium executable. No test dependencies are necessary to use the app.

The 1.0.0 verification includes theme/surface changes, actual animated glow transforms, reduced motion, image compression, dashboard layout, persisted notes and document display, backup roundtrip, offline reopening and the existing workspace/tool/planning suites. Tests simulate multiple browser profiles and tablet viewport sizes, not actual Android hardware. YouTube availability, Google Drive/Android sharing behavior, audio playback and real device performance require user acceptance testing. Automatic cloud synchronization, Office editing and advanced Office layout fidelity remain outside this release.

### Safe upgrades and code modifications
- Keep the source ZIP and a separate recent workspace export. A source ZIP cannot restore your personal study data.
- For hosted use, keep the website address unchanged; don't clear browser site storage. Refresh after GitHub Pages deployment, then check the version beside StudyOS.
- Before editing a module, locate it in the table above and read the numbered section comments. Save an untouched version first; make small, testable changes and update the service-worker version when deploying a new release.
- If a new build fails, use the previous release source from Git history and keep a copy of the current workspace export. Never erase locally stored data as a first troubleshooting step.
