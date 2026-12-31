# nmms.ceosvg.in — Sivagangai District NMMS Exam Preparation Portal (v1.46)

Official NMMS (National Means-cum-Merit Scholarship) Exam Preparation Portal for **Government (1G)** & **Government-Aided (2A)** schools in Sivagangai District, Tamil Nadu.

## What's New in v1.46
- **Exam-Focused Clean Home Tab**: Removed the Daily Practice Goal & Parent Report (`#holidayChallengeCard`) banner ahead of the January 9 NMMS examination so students stay focused directly on MAT Topics, 180-Q Full Mocks, and SAT Drills.

## What's New in v1.29
- **Full Papers Tab Redesign (`#stuPanePyq`)**:
  - Distinct **Teal/Green (`MAT`)** vs **Royal Blue (`SAT`)** color coding and balanced row heights with clean uniform titles (`TN NMMS YYYY — MAT / SAT`).
  - Added quick filter pills (`All (6)`, `MAT Only (3)`, `SAT Only (3)`, `Pending Only`) + live completion badge (`X / 6 Done`).
  - Added **Official Year-Wise 180-Q Combined Exams (`#pyqCombinedYearCard`, `startCombinedYearCbt`)** for **2026**, **2025**, and **2024** (combining each year's official 90 MAT + 90 SAT questions into one 180-minute CBT exam).

## What's New in v1.28
- **Authentic 180-Question Full NMMS Mock (`startQuiz('MOCK')`)**: Upgraded Full Mock Test from the legacy 40-question starter pool to the full **1,260 verified PYQ bank**, assembling an authentic **180-question / 180-minute TN NMMS blueprint** (`90 MAT + 20 Maths + 35 Science + 35 Social`). Daily Quick Sprint (`20 Qs`) and 10-Min Daily Sprint (`10 Qs`) also draw fresh questions from the 1,260 PYQ bank.
- **Streamlined Student Home Tab**: Removed the redundant legacy 20-Q MAT & SAT cards (replaced with a crisp 2-card row: Daily Quick 20Q + Authentic Full Mock 180Q), fixed the duplicate `⚡ MAT சூத்திரங்கள்` button (moved cleanly to the MAT Topics tab header), and renamed the seasonal Holiday card to **Daily Practice Goal & Parent Report** for year-round use.

## What's New in v1.27
- **Wrong-Answer Revision Bank (`NMMS_CEOSVG_WRONG_BANK_V1`)**: Automatically collects wrong answers per student across all CBT tests, displays a one-click revision banner on the Home tab, and auto-removes questions once answered correctly during revision.
- **MAT Shortcuts & Formula Sheet (`#matShortcutsModal`)**: 5-tab bilingual quick-reference modal covering `A–Z & EJOTY`, `Squares (1²–25²) / Cubes (1³–12³) / Primes`, `Clock & Calendar Formulas`, `Directions / Dice / Figure Counting`, and `Mirror & Water Symmetry`.
- **SAT 15-Q & 30-Q Micro-Drills (`startSatMicroDrill`)**: Fast randomized subject drills (Maths 15Q, Science 15Q, Social 15Q, Mixed 30Q) drawn directly from the 540-question 2024–2026 official TN NMMS SAT pool.
- **School Weak-Topic Analytics (`#schWeakTopicCard`)**: Automatically aggregates school attempts by MAT topic and SAT subject, sorted from lowest to highest average percentage so Headmasters and Guide Teachers can target weak topics.
- **OMR & Exam-Day Readiness Guide (`#examDayGuideModal`)**: Covers TN NMMS exam pattern (90+90 Qs, No Negative Marks), 90-minute 3-pass time strategy, OMR shading rules, and category cutoffs.

## What's New in v1.26
- **Zero-Lag Tab Switching & Performance Boost**:
  - Upgraded `public/sw.js` to pre-cache both `nmms-pyq-sat.js?v=1.26` and `nmms-mat-topics.js?v=1.26` and serve all `/data/*` assets **Cache-First** (eliminating ~1.2 MB repeat downloads on slow mobile connections).
  - Removed eager 430 KB `xlsx.full.min.js` from `<head>` and lazy-loaded it on demand only when entering Admin Dashboard (`ensureXlsxLoaded()`).
  - Added dirty-signature memoization (`_matGridSig`) in `renderMatTopicsGrid()`, `content-visibility: auto` on `.compact-row`, `preconnect` hints for fonts & D1 Worker, and smooth 140ms pane fade-in transitions.

## What's New in v1.25
- **Compact App-Style Row List (`.compact-list-grid`, `.compact-row`)**: Replaced tall repetitive cards in both **MAT Topics (16)** and **Full PYQ Papers (6)** with slim, scannable 2-column desktop / 1-column mobile rows featuring circular completion badges (`01`–`16` / `✓`), clean single-line titles, concise metadata (`வினா • நிமி. • படம்`), inline SAT subject chips, and compact `▶ தொடங்கு` / `↻ மீண்டும்` buttons.

## What's New in v1.24
- **Student Dashboard 4-Tab Navigation Menu (`#stuTabBar`, `switchStudentTab`)**: Reorganized the student dashboard into 4 distraction-free tabs — **Home (`முகப்பு`)**, **MAT Topics (`MAT தலைப்புகள் • 16`)**, **Full Papers (`முழு தேர்வுகள் • 6`)**, and **My Progress (`எனது மதிப்பெண்கள்`)** — cutting vertical scroll length by ~75% on desktop and mobile.
- **MAT 3-Part Section Filter (`#matFilterBar`)**: Added quick filter pills inside the MAT Topics tab (`All (16)`, `Number & Verbal (01–05)`, `Logic & Math (06–12)`, `Figures & Graphs (13–16)`, and `Pending Only`) so students never feel overwhelmed.
- **Guided Next-Step MAT Card (`#matNextStepCard`)**: Added a smart progress & recommendation card at the top of the Home tab that tracks `X / 16` MAT topic completion and gives a 1-click button to launch the next uncompleted MAT topic test (or lowest-scoring revision topic once all 16 are completed).

## What's New in v1.23
- **MAT Topic-Wise Practice — Complete Bank (Phase 3 Added)**: Added the final 4 Non-Verbal MAT topic tests (`QP-13` to `QP-16`, Topics 30–38: Figure Series, Figure Analogy, Odd Figure, Mirror & Water Images, Embedded Figures, Missing Part, Input-Output & Graphs — **+170 verified questions** and **+150 crisp WebP diagrams**), bringing the MAT Topic-Wise bank to **all 16 tests • 720 verified 2018–2026 PYQ questions • 231 WebP diagrams** + 169-term English–Tamil Glossary.
- **Critical Bug Fix (MAT Topic Grid Loading & CBT Launch)**: Fixed the `ReferenceError: getAllAttempts is not defined` bug inside `renderMatTopicsGrid()` that kept the MAT card stuck on `"MAT தலைப்பு வினாக்கள் ஏற்றப்படுகின்றன..."` in v1.22, and fixed `startMatTopicCbt()` header (`quizHeaderTitle`) and timer (`startQuizTimer()`) bindings plus script `onload` auto-render.

## What's New in v1.22
- **MAT Topic-Wise Practice (2018–2026 PYQ — Phase 2 Complete)**: Added 7 more topic-wise MAT CBT tests (`QP-06` to `QP-12`, Topics 10–29, **+335 verified questions** + **67 WebP diagrams**), bringing the MAT Topic-Wise Mastery bank to **12 tests / 550 verified questions + 80 WebP diagrams**.
- **Admin Dashboard 5-Tab Navigation Menu**: Reorganized the District CEO Admin Dashboard into a clean, responsive 5-tab menu (`Analytics & Top-50`, `Schools Monitoring`, `CEO Broadcasts`, `Middle Schools & EMIS`, `Question Bank & PYQ`) with a full-width Schools Monitoring table.

## What's New in v1.21
- **MAT Topic-Wise Practice (2018–2026 PYQ — Phase 1)**: Added 5 topic-wise MAT CBT tests (`QP-01` to `QP-05`, covering Topics 01–09, **215 verified questions** + **13 WebP diagrams** for Geometric Figure Counting & Venn Diagrams) in a dedicated `public/data/nmms-mat-topics.js` module with offline PWA caching.
- **Searchable MAT English–Tamil Glossary**: Added a 169-term English–Tamil MAT Glossary modal (`#matGlossaryModal`) on the Student Dashboard with instant bilingual search.

## What's New in v1.20
- **Official TN EMIS 43-Column Student List Support**: Directly supports school-downloaded TN EMIS Excel exports (`EMIS Id`, `Name`, `Name in Tamil`, `Class`, `Section`, `Data of Birth`, `Gender`, `Medium of Instruction`, `Community`), automatically handling the EMIS `"Data of Birth"` header spelling and `"Hindu SC-Others"` community strings.
- **Privacy-First Import**: Automatically ignores Aadhaar, Phone Number, Address, Parent details, Blood Group, and Religion — storing only minimal NMMS fields in Cloudflare D1.
- **1-Click Student Login List CSV**: School HMs can download a ready-to-print CSV with each student's `EMIS ID` and auto-generated `<last4>@<BirthYear>` password.


## v1.33
- Added Option A Phase 2: Tamil Nadu Samacheer Kalvi Class 7 & 8 Combined SAT Science Chapter-Wise Bank (6 Units • 150 verified bilingual MCQs with explanations), bringing SAT Chapters to 12 units / 270 Qs and total portal bank to 1,570 Qs.


## v1.33
- Completed Option A Phase 3: Tamil Nadu Samacheer Kalvi Class 7 & 8 Combined SAT Social Science Chapter-Wise Bank (6 Units • 150 verified bilingual MCQs), completing all 18 SAT units (420 Qs) and bringing total portal bank to 1,720 Qs.

## v1.34
- **MAT Topic-Wise Practice — Round of 10 Upgrade**: Upgraded all 16 MAT Topic Tests to clean multiples of 10 (**40, 50, 60, 70 questions & matching minutes** — 1 min/Q) by adding **+70 verified bilingual Tamil + English practice questions** tagged `[மாதிரிப் பயிற்சி வினா]` / `[Practice Q]`. All 720 official 2018–2026 PYQs preserved untouched (`720 PYQ + 70 Practice = 790 MAT Qs`).
- **13 New Crisp WebP Diagrams (`QP-13`–`QP-16`)**: Added `v134_qp13_q40.webp`, `v134_qp14_q38..40.webp`, `v134_qp15_odd1..4.webp`, `v134_qp15_mir1..2.webp`, `v134_qp15_wat1..2.webp`, and `v134_qp16_graph.webp`.
- **Total Portal Bank**: Expanded from 1,720 → **1,790 verified bilingual questions** (`790 MAT Topics + 540 Official PYQ + 420 Samacheer SAT + 40 Starter`).

## v1.35
- **Added Official TN NMMS 2023 MAT Full Paper (`TN_NMMS_2023_MAT`, `CODE VIII I 23`)**: 90 verified bilingual Tamil + English MCQs + 34 watermark-cleaned crisp WebP diagrams (`public/data/pyq2023mat/m23_*.webp`, covering Q23–32, Q44–51, Q71–90).
- **Full Answer Key Audit (90/90 Questions)**: Verified **88/90** marked answers in the PDF as mathematically/logically/visually accurate; transparently flagged **Q18** (`AF : 11 :: GL : ?` — ambiguous positional rule, provisional key `(4) 8`) and **Q54** (`Actors - Theatre` — subtle Stage vs. Theatre distinction per official key).
- **Total Portal Bank**: Expanded from 1,790 → **1,880 verified bilingual questions** (`790 MAT Topics + 630 Official PYQ [7 papers] + 420 Samacheer SAT + 40 Starter`).

## v1.46
- **Web App / PWA Refresh Button (`🔄 புதுப்பி / Refresh`)**: Added an instant app refresh button across Login, Student, School, and Admin headers (`refreshWebApp()`) that checks for Service Worker updates, clears stale cache when online, protects active exams with auto-save confirmation, and reloads cleanly.
- **Added Official TN NMMS 2023 SAT Full Paper (`TN_NMMS_2023_SAT`, `CODE VIII II 23`)**: 90 verified bilingual Tamil + English MCQs (Maths 20 + Science 35 + Social Science 35) + 2 clean WebP diagrams (`s23_q102.webp`, `s23_q129.webp`). All **90/90** answers verified (including `altAns: [2, 3]` for Q98 accepting both Trinomial & Polynomial).
- **4 Complete Official Years (2026, 2025, 2024, 2023)**: 8 PYQ papers (720 Qs) + automatic **TN NMMS 2023 Combined 180-Q Full Exam** (`MAT 90 + SAT 90`).
- **Total Portal Bank**: Expanded from 1,880 → **2,150 verified bilingual questions** (`790 MAT Topics + 720 Official PYQ + 420 Samacheer SAT + 40 Starter`).

## v1.47 — Dedicated Cloudflare D1 (`NMMS_DB`) & Independent `SESSION_SECRET` Backend
- Implemented full Cloudflare D1 KV backend in `workers/nmms-worker.js` bound to `env.NMMS_DB` (`nmms_kv_store` auto-initialized).
- Independent authentication: `POST /api/auth/login` and `POST /api/auth/sso-exchange` verify credentials via `ceosvg-fb-cache` and re-sign fresh HMAC-SHA256 Bearer tokens using `nmms-ceosvg`'s own `SESSION_SECRET`.
- Real signed tokens for Middle Schools via `POST /api/auth/middle-school-login`, plus self-service `POST /api/middle-school/profile` and `POST /api/auth/middle-school-change-pin`.
- Scoped unauthenticated student EMIS writes strictly allowed for `ceosvg_live/nmms/schools/<uNo>/(attempts|task_completions|active_sessions)` — resolves School Dashboard `0 / 137` permanently.
- Transparent fallback & lazy caching on `GET /api/d1/get` from legacy `ceosvg-fb-cache` D1 so zero existing school/student data is lost.
- Updated `public/sw.js` to bypass `/api/` requests from Service Worker cache.

## v1.48 — Fix `/api/*` Routing in Cloudflare Workers Static Assets
- Added `run_worker_first = ["/api/*"]` under `[assets]` in `wrangler.toml` so `/api/health`, `/api/auth/*`, and `/api/d1/*` invoke `src/index.js` before SPA `index.html` fallback.

## v1.49 — Practice Modes Stats Fix, School Exam Reset & Multi-Select Daily Tasks
- Fixed Practice Modes Participation table to match actual student attempt modes (`SAT_DRILL_Maths/Science/Social/MIXED`, `QUICK`/`QUICK_10`/`HOLIDAY_10`, `MOCK`, `MAT_TOPIC_*`, `SAT_CHAP_*`, `WRONG_BANK`, `OMR_*`).
- Added School Exam Reset controls (single attempt, per student, and full school reset) synced with `profile` reset log so student browser auto-backfill never re-uploads reset attempts.
- Upgraded School Daily Tasks with searchable, categorized Multi-Select Exam checkboxes to assign multiple exams in one click.

## v1.50 — Selective Exam Reset Modal (Per-Student & School Exam-Wise) + Stale Token Notice
- Upgraded student `🔄 Reset` button to open a Checkbox Selective Reset Modal (choose exact attempts, `0% / Trial only`, or `All`).
- Added `🎯 தேர்வு வாரியாக Reset` modal on School Dashboard to filter by exam type and selectively reset attempts across students.
- Added clear Tamil prompt in `d1Upsert()` when an old pre-`v1.48` session token hits the new `SESSION_SECRET` (`401 Invalid token signature`).

## v1.51 — Fix Middle School Direct Login (`middle_schools_v1` Key Alignment)
- Fixed `workers/nmms-worker.js` Middle School login, PIN change, and profile endpoints to use `ceosvg_live/nmms/middle_schools_v1` matching `public/index.html`.

## v1.52 — Official Tamil Nadu Government Emblem Across All Header Banners
- Added the Tamil Nadu Government Emblem across all 5 headers: Login welcome ribbon, Topbar (Quiz/Result), Student Home, School Dashboard, and CEO/Admin Dashboard.
- Fixed `hydrateBannerEmblems()` to read lexical `const TN_LOGO_DATA_URI` from `portal-assets.js` on load with an official Wikimedia Commons SVG fallback.

## v1.64 — Mobile Admin Table Horizontal Scroll Fix & Unified 18-Unit SAT Level-1 / Level-2 Cards
- **Mobile Horizontal Scroll Fix**: Fixed `@media (max-width: 860px)` CSS Grid `minmax(0, 1fr)` + `.card` `min-width: 0` + touch-enabled `.table-wrap` / `.sticky-scroll-table` so all Admin/CEO/DEO analytics tables (Paper/Subject Analysis, Top-50 Leaderboard, Block Ranking, Schools Monitor) scroll smoothly left-to-right on phones without right-edge clipping.
- **Unified 18-Unit SAT Dual-Level UX**: Replaced duplicated Level-1/Level-2 unit lists with **18 unified unit cards**, each showing side-by-side **📘 Level-1 (Basics)** and **🏆 Level-2 (NMMS 30 Min)** buttons; completing Level-1 automatically highlights Level-2 as an optional recommended next step both on the unit card and on the exam result screen.

## v1.63 — Dedicated Portal Admin, CEO & DEO (DEE) Middle Schools Monitoring Logins
- **Portal Admin (`ADMIN` / `SUPERADMIN`)**: Dedicated full-control login with all 7 tabs, including a new **🔐 Officer Logins Manager** tab backed by Cloudflare D1 (`ceosvg_live/nmms/officers_v1`, strictly superadmin-protected).
- **CEO Sivagangai (`CEO` / `CEOSVG`)**: Dedicated executive monitoring login covering all Govt (1G) & Aided (2A) High, Hr. Sec., and Middle Schools, with District Analytics, Top-50, Schools Monitor, CEO Broadcast Notices, read-only Question Paper Review, and self-service password change.
- **DEO DEVAKOTTAI (DEE) (`DEODVK`) & DEO SIVAGANGAI (DEE) (`DEOSVG`)**: Dedicated read-only monitoring logins strictly scoped to **Middle Schools (நடுநிலைப்பள்ளிகள்)** within their respective Educational District (KPI stats, Block Ranking, Top-50, Subject/PYQ Analytics, Schools Table, CSV exports, and Question Paper Review).

## v1.62 — SAT Level-2 NMMS-Standard 30-Minute Unit Practice (18 Units • 450 New Qs)
- Added **18 brand-new Level-2 SAT Unit Papers** (`public/data/nmms-sat-advanced.js`, 25 Qs × 18 units = **450 bilingual MCQs**, **30 minutes per test**) aligned to official TN NMMS SAT difficulty (Match-the-Following, Assertion–Reason, Statement/Pair analysis, Odd-One-Out, Chronology, and 22 inline SVG diagrams, with balanced ~25% option keys and zero overlap with Level-1).
- Kept all **18 existing Level-1 Samacheer SAT Chapter papers** (`nmms-sat-chapters.js`, 420 Qs) 100% untouched so existing student scores and progress remain intact.
- Added clean **Level 1 / Level 2 (30 Min)** toggle tabs in Student SAT Practice, School Released Question Papers review (with student participation modal & full Q&A audit/print), Admin review, and OMR printing.

## v1.61 — Login Ribbon Aurora Upgrade & Prominent Conditional Student Tasks
- Removed Tamil Nadu Government Emblem from Login welcome ribbon (kept on Student, School, Admin, and Topbar banners).
- Upgraded Login welcome ribbon (`நல்வரவு — முதன்மைக்கல்வி அலுவலகம், சிவகங்கை`) with an animated royal aurora gradient, sweeping gold light-beam, and floating accents.
- Upgraded Student Home Daily Tasks card with live progress bar, pending count badge on Home tab, target score pills, and refresh button — strictly hidden when no tasks are assigned.
- **v1.77**: Added end-to-end **cg.ceosvg.in Single Sign-On (`?cg_sso=` / `?nmms_sso=`)** across `workers/nmms-worker.js` (`/api/auth/cg-sso-exchange`) and `public/index.html` `boot()` — supporting Students (with automatic EMIS shard roster enrichment), Schools & Teachers (with automatic Middle School `MS_<udise>` normalization), CEO, DEO (DEE), and Portal Admin, plus fixed `portal.ceosvg.in` `sso_code` officer routing.
- **v1.77**: Added 1-click **Direct Go Live Studio** (`openLiveStudioFromAdmin()`) inside the Admin/CEO `📺 நேரடி வகுப்பு & RT` tab and the Admin `🔀 முகப்பு மாற்று` switcher modal with a 1-click return banner back to the Admin dashboard.
- **v1.76**: Updated HS/HSS Login Guide tab text on the Login screen to clearly specify `U.No or EMIS ID` and the `(portal.ceosvg.in) (EBS/Result Analysis)` school password.
- **v1.75**: Updated `public/_headers` `Permissions-Policy` to allow `camera`, `microphone`, `display-capture`, `autoplay`, and `fullscreen` for `self` and `https://vdo.ninja` (unblocking in-portal Live Classroom camera/mic/screen-share and OMR Camera Evaluator), updated iframe `allow` attributes, and refined Live Classroom toolbar button alignment.
- **v1.74**: Permanently eliminated `refused to connect` in embedded Live Classrooms by switching from public Jitsi hosts (which block third-party iframes via `X-Frame-Options`) to **VDO.Ninja** (`vdo.ninja`, purpose-built for HTTPS iframe WebRTC broadcasting with zero login — teacher `?push=` camera/screen share, students `?view=` clean broadcast), and fixed `.live-video-wrap.has-bar` CSS so the top classroom toolbar (**📋 மாணவர் இணைப்பு** & **🔗 புதிய தாவலில் திற**) always remains visible above the video.
- **v1.72**: Fixed `meet.jit.si refused to connect` inside embedded School & RT Live Classrooms by switching to the open, iframe-friendly, zero-login community Jitsi server (`meet.ffmuc.net`) and adding a classroom toolbar with 1-click **🔗 புதிய தாவலில் திற (Open in New Tab)** and **📋 இணைப்பை நகலெடு (Copy Link)** buttons.
- **v1.71**: Fixed School-Only Live Class status staying stuck on `வகுப்பு தொடங்கப்படவில்லை` after clicking `Go Live` (removed stray undefined `_btn` ReferenceError inside `refreshSchoolLiveState()` and `rtStartLiveClass()`, restored proper button loading/reset inside `startSchoolOnlyLiveClass()`, and passed the live class state directly to immediately switch the status badge to `🔴 நேரலை`, reveal `⏹️ வகுப்பை முடி`, and open the embedded classroom).
- **v1.70**: Fixed School EMIS Excel/CSV import error (`SheetJS not loaded`) by preloading SheetJS on `enterSchoolDashboard()`, automatically awaiting `ensureXlsxLoaded()` (with dual-CDN fallback: cdnjs + jsDelivr & retry) inside `parseSpreadsheetToAoa()`, and adding a zero-dependency built-in UTF-8 CSV parser for instant offline-safe `.csv` EMIS uploads.
- **v1.69**: Fixed mobile clipping on the `🏛️ நடுநிலைப் பள்ளி` login guide tab; hid the global site header banner (`header.topbar`) during active/fullscreen student exams for a clean distraction-free exam view; upgraded prominent `🏠 முகப்புப் பக்கம் (Home)` buttons at both the top and bottom of the Result screen; and expanded the First-Time Welcome & 4-Step EMIS Student Upload Guide Popup to **all schools** (High, Higher Secondary, and Middle Schools).
- **v1.68**: Compacted the Login card height (~200px shorter) with a balanced `840px` (`0.88fr / 1.12fr`) desktop split and replaced the tall stacked hint box with a sleek 3-tab compact Role Login Guide strip (`🏛️ நடுநிலைப்பள்ளி` | `🎓 மாணவர்` | `🏫 உயர்/மேல்நிலை`).
- **v1.67**: Added a dedicated **Middle Schools Login Guide (நடுநிலைப்பள்ளிகள் உள்நுழையும் முறை)** on the Login screen showing 11-digit UDISE + last-6-digits PIN login instructions, plus a **First-Time Middle School Welcome & 4-Step EMIS Student Upload Guide Popup** (`#msFirstWelcomeModal`) that greets Middle Schools on first login and jumps directly to the EMIS Excel/CSV upload box (also re-openable via `📖 பதிவேற்றும் முறை`).
- **v1.66**: Fixed `🎓 மாணவராகத் தேர்வு` (Student Exam Preview Mode) for Portal Admin (`superadmin`), CEO (`ceo`), and DEO (`deo`) sessions; added **Admin Passwordless Direct Portal Switcher** (`🔀 முகப்பு மாற்று` to jump directly into CEO, DEO Devakottai, DEO Sivagangai, any HS/HSS/Middle School, or Student Preview with 1-click return to Portal Admin); and added real-time **📡 நேரலை கண்காணிப்பு (Live Tracker)** backed by Cloudflare D1 `nmms_live_presence` (`/api/presence/ping`, `/api/presence/leave`, `/api/presence/live`) showing active exam-taking students, their schools/progress/time left, and currently logged-in schools with 15s auto-refresh.
- **v1.65**: Added **Student Exam Preview Mode (மாணவர் முன்னோட்டப் பயிற்சி)** across all four dashboards (School, DEO Devakottai DEE, DEO Sivagangai DEE, CEO Sivagangai, and Portal Admin) allowing staff/officers to test-drive the full student exam hub (MAT, SAT Level-1/Level-2, PYQ 2022–2026, Mock tests) with zero writes to Cloudflare D1 or live student analytics and 1-click return to their dashboard.
