# nmms.ceosvg.in — Sivagangai District NMMS Exam Preparation Portal (v1.02)

Official NMMS (National Means-cum-Merit Scholarship) Exam Preparation Portal for **Government (1G)** & **Government-Aided (2A)** schools in Sivagangai District, Tamil Nadu.

## What's New in v1.02
- **Unified Login Screen** (`portal.ceosvg.in` style) — single User ID + Password form with automatic role routing (Student / School HM / CEO Admin) and zero separate role tabs.
- **Student Password Format**: `<EMIS ID last 4 digits>@<4-digit Year of Birth>` (e.g. `6789@2013`), verified instantly via sharded Cloudflare D1 EMIS index (`ceosvg_live/nmms/emis_shards/<last2>`) with SHA-256 hash verification.
- Automatic DOB year extraction from Excel serial dates, `YYYY-MM-DD`, `DD-MM-YYYY`, and `DD/MM/YYYY` during District/School EMIS imports.
