# nmms.ceosvg.in — Sivagangai District NMMS Exam Preparation Portal (v1.06)

Official NMMS (National Means-cum-Merit Scholarship) Exam Preparation Portal for **Government (1G)** & **Government-Aided (2A)** schools in Sivagangai District, Tamil Nadu.

## What's New in v1.06
- **Official TN EMIS 43-Column Student List Support**: Directly supports school-downloaded TN EMIS Excel exports (`EMIS Id`, `Name`, `Name in Tamil`, `Class`, `Section`, `Data of Birth`, `Gender`, `Medium of Instruction`, `Community`), automatically handling the EMIS `"Data of Birth"` header spelling and `"Hindu SC-Others"` community strings.
- **Privacy-First Import**: Automatically ignores Aadhaar, Phone Number, Address, Parent details, Blood Group, and Religion — storing only minimal NMMS fields in Cloudflare D1.
- **1-Click Student Login List CSV**: School HMs can download a ready-to-print CSV with each student's `EMIS ID` and auto-generated `<last4>@<BirthYear>` password.
