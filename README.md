# nmms.ceosvg.in — Sivagangai District NMMS Exam Preparation Portal (v1.22)

Official NMMS (National Means-cum-Merit Scholarship) Exam Preparation Portal for **Government (1G)** & **Government-Aided (2A)** schools in Sivagangai District, Tamil Nadu.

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
