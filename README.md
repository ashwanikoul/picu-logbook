# PICU Logbook — Mobile-First PWA & Android App

A fast, offline-first **Pediatric Intensive Care Unit (PICU) Clinical Logbook** built from the Notion PICU Logbook template. Use it either directly over **HTTPS via GitHub Pages** (iOS Safari, Android Chrome, Desktop) or as a native **Android App (APK)** with offline assets and native Google Drive / Android Files backup.

- **Live HTTPS Web App (GitHub Pages):** https://ashwanikoul.github.io/picu-logbook/
- **Repository:** https://github.com/ashwanikoul/picu-logbook

---

## Features

- **All 13 PICU Logbook Categories (100% Notion Template Fidelity)**
  - **Procedures (7):** Airway, Vascular Access (`CVC / Vascath`), Arterial Line, Ultrasound (`POCUS`), Chest Drain, Lumbar Puncture (`LP`), Other Procedures
  - **Cases & Transports (2):** Case Reviews, Transports (local vs. transport team procedures, crew, incidents)
  - **Learning & Portfolio (4):** Academics (Teaching/Learning & CPD minutes), Reflections, Research / QI / Audit, Communication
- **Shift-Ready Clinical UX**
  - One-tap quick-add tiles & Android/PWA home-screen shortcuts (`Airway`, `Case Review`, `CVC / Vascath`)
  - Large tactile pill selectors, inline pediatric Age + Unit + Weight inputs, zero scroll-jump on selection
  - **Night Shift Dark Mode** toggle for dim PICU bays
  - **Apple iOS & Android Certification Polish:** WCAG-compliant zoomable viewport with 16px inputs (no iOS auto-zoom), opaque full-bleed Apple Touch & Android maskable icons, `navigator.storage.persist()`, in-app alert dialogs, URL protocol validation, and built-in Privacy Policy & Clinical Disclaimer
- **Accounts & Cloud Sync**
  - **On-Device Local Storage (Always Active):** Offline-first IndexedDB with media/certificate attachment storage
  - **Google Drive Sync (Web / HTTPS):** Client-side Google Identity Services OAuth 2.0 + Drive REST API v3 (`drive.file` scope — accesses only `PICU-Logbook-Sync.json`) with timestamp-based smart merge
  - **Android Native Drive / Files Backup (APK):** Uses Android Storage Access Framework (`ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT`) to save & merge backups directly to Google Drive or device storage with zero OAuth setup
  - **Apple iCloud Sync (iOS / macOS):**
    - *iCloud Drive Direct Sync* (zero Apple Developer setup — native iOS Share Sheet → *Save to Files → iCloud Drive* + smart-merge restore)
    - *Apple CloudKit JS Private Database* (optional automatic Apple ID Private DB sync)
- **ARCP / Training Portfolio Export**
  - Live procedure competency breakdown across all 7 procedures + intubation 1st-pass success rate + organ systems exposure chart
  - Printable **ARCP Portfolio PDF Report** (native `@media print` on iOS/Desktop and native `PrintManager` inside Android APK) + Notion-compatible CSV & full JSON exports

---

## Installing on iPhone, Android & Desktop

### Option 1 — Use Over HTTPS (iOS, Android & Desktop)
 install from playstore join internal testers https://play.google.com/store/apps/details?id=com.piculogbook.app
Open **https://ashwanikoul.github.io/picu-logbook/**:
- **iPhone / iPad (Safari):** Tap **Share** → **Add to Home Screen** (runs full-screen & offline).
- **Android (Chrome):** Tap **Install App** / **Add to Home screen**.

### Option 2 — Native Android App (APK)
The native Android project lives in [`android-app/`](./android-app) (`compileSdk = 36`, `targetSdk = 36`, `minSdk = 24`) with bundled offline web assets served securely via `WebViewAssetLoader`, native `PrintManager` PDF export, Storage Access Framework backup, and home-screen Quick-Log shortcuts.

Build locally:
```bash
./android-app/sync-web-assets.sh
cd android-app
./gradlew assembleDebug
```
The compiled APK is output to `android-app/app/build/outputs/apk/debug/app-debug.apk` (and is also built automatically on GitHub Actions under the **Actions → Build Android APK** workflow).

---

## Privacy & Clinical Disclaimer
PICU Logbook is an educational training portfolio tool only—not a medical device. Never enter patient-identifiable information (names, DOBs, NHS/MRN numbers, or identifiable photos). All data stays strictly on your device and any personal Google Drive / iCloud account you connect.
