# StudyOS 0.4.0 — Tabs Bar, video workspace and portable storage

A free, personal, local-first study workspace for your Windows laptop and Android tablet. Core tools and locally stored materials do not require the internet.

## 1. Open or upgrade on Windows

1. Stop the previous server using Ctrl+C.
2. Extract this ZIP into a new folder. Keep the old folder as a source backup.
3. Open the inner `StudyOS` folder in VS Code.
4. Run `py -3 start.py` in the terminal (or double-click `start-studyos.bat`).
5. Open `http://127.0.0.1:8765/` in the same browser profile as before. Press Ctrl+F5 if necessary. Keep the server running for initial installation.
6. Visit **Storage & sync → Export workspace** to save a recovery copy.

The database stays at the same address and browser profile, so changing the extracted folder does not delete the old data. A different browser, profile, host or port creates a separate local database.

## 2. What's new in 0.4.0

- **Tabs Bar → Tools:** the ten remaining tools share a library accessible from any screen. The panel opens over your current workspace without destroying the chapter. Expand it for more space; close it to return. Choose Personal tools or a chapter from the context menu. Pins are global; individual tool contents are kept in that context.
- **Removed tools:** Calculator, Text Editor, Flashcards and Quiz no longer appear and their executable interface code is removed. Their historical records are deliberately preserved in backup and local storage. Existing chapter notes and answers are not removed.
- **Video in the document stack:** click Add video in a chapter, paste a YouTube link or ID and name it. Or select the YouTube tool, pick a chapter context, then Open in chapter workspace. Saved video materials open from the Materials Hub just like PDFs. Press Load video to initiate the online player. Select its header to resize/expand/close; PDF-specific controls are disabled for video. Stop video removes the player. Video links and height are saved, not the streaming video or exact playback position.
- **Storage & sync:** view local counts, binary material size, browser quota estimate and request persistent storage.
- **Backup and restore:** a portable .studyos file holds all records and the original PDF/image blobs. Restore validates the file, offers a recovery download, asks for confirmation and replaces the current database transactionally.
- **Offline PWA:** app shell, local PDF engine, fonts and tools are cached after the first successful online load. Your documents remain in IndexedDB. On compatible browsers you can install StudyOS as an app. YouTube and Google Drive require internet.
- **Optional Google Drive snapshots:** upload/download/restore versioned private app-data snapshots, with explicit confirmation. No secrets, charging or automatic upload. Existing remote versions are never silently overwritten.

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

## 7. Optional Google Drive snapshot sync

**There is no configured Google OAuth client included.** This is optional; ordinary backup transfer works without it.

For someone who already has an authorized Google web OAuth client for a Drive API-enabled project:
- Use a client whose approved JavaScript origins include the exact StudyOS origin, e.g. `http://127.0.0.1:8765` or the chosen HTTPS origin. Follow Google consent and account eligibility rules. The project must permit the Google Drive application-data scope and your account. Use the same project/client and Google account on both devices.
- In Storage & sync, enter only the public Web client ID (ends in `.apps.googleusercontent.com`). Never enter a client secret, password or API key.
- Select Prepare Google sign-in, then Connect Drive. The official Google authorization popup requests only application-data storage access. Tokens remain in memory, not in database backups.
- On the source device choose Upload snapshot. Each upload creates a separate private appDataFolder file. On the destination, connect and Refresh snapshots, then Restore this snapshot on the correct version.
- Download or delete older cloud snapshots using explicit controls if needed. Cloud copies count toward your Drive quota. Retain good snapshots. Disconnect ends the local session; manage Google permissions in your account if you want to revoke authorization.

The integration uses the documented Google Identity token flow and Drive API v3 private application storage. A valid OAuth client, approved origin and active authorization are required; the live Google connection has not been configured or verified on your account. This is user-triggered snapshot synchronization, not automatic background merging. Large uploads require a stable connection and enough Drive quota. If you have no eligible client, do not create a paid/billing-enabled account just for StudyOS: use the portable backup workflow instead. No paid service is required by the application itself.

Reference documentation:
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/workspace/drive/api/guides/appdata
- https://developers.google.com/workspace/drive/api/guides/manage-uploads

## 8. Find each part of the code

| Path | Contents |
| --- | --- |
| index.html | Application shell, Tabs Bar, dialogs |
| app.js | Navigation, records, subject/chapter/task actions, global tools and offline startup |
| components/sidebar.js | Tabs Bar / subject tree |
| components/dashboard.js | Dashboard, clock, activity, tasks |
| components/chapters.js | Subject chapter hub and archive |
| components/workspace.js | Chapter workspace, selection and expand/restore |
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
| storage/drive-sync.js | Optional scoped Google Drive snapshot operations |
| manifest.webmanifest, service-worker.js, offline-assets.js | Installable offline app shell |
| styles/main.css, styles/workspace.css, styles/tools.css, styles/phase4.css | Interface styling |
| start.py, start-studyos.bat | Windows local server |
| vendor/pdfjs, vendor/katex | Locally bundled third-party engines and licences — don't edit |
| tests/ | Developer tests |
| docs/PROJECT_SPEC.md | Requirements and coding rules |

Search numbered section markers with Ctrl+F or Ctrl+Shift+F. No Python libraries or Node.js packages are needed to run StudyOS. Developer tests use Node.js and optionally Playwright/Chromium, PyMuPDF, Pillow. PDF.js (Apache 2.0) and KaTeX (MIT) are bundled locally.

## 9. Verification and remaining work

Run the maths and binary-backup tests with `node tests/math_test.mjs` and `node tests/backup_test.mjs`. Mocked Drive request test: `node tests/drive_test.mjs`. Browser tests: `tests/smoke.py`, `tests/workspace_smoke.py`, `tests/phase4_smoke.py`, `tests/global_tools_smoke.py`. The Phase 4 test uses a mocked YouTube response; actual video playback depends on YouTube. Actual Android testing and live Google authorization require your devices/account. Rich/handwritten inline notes, broader PDF annotation editing, continuous background sync and final polishing remain future work.
