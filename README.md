# PICU Logbook — Mobile-First PWA

A fast, offline-first **Pediatric Intensive Care Unit (PICU) Clinical Logbook** web application built directly from the Notion PICU Logbook template. Designed to work seamlessly on **iOS (Safari)**, **Android (Chrome)**, and desktop browsers with local IndexedDB storage plus **Google Drive** and **Apple iCloud** sync.

## Features

- **All 13 PICU Logbook Categories (100% Notion Template Fidelity)**
  - **Procedures (7):** Airway, Vascular Access (CVC / Vascath), Arterial Line, Ultrasound (POCUS), Chest Drain, Lumbar Puncture (LP), Other Procedures
  - **Cases & Transports (2):** Case Reviews, Transports (including local vs transport team procedures & crew details)
  - **Learning & Portfolio (4):** Academics (Teaching/Learning & CPD minutes), Reflections, Research / QI / Audit, Communication
- **Built for Busy PICU Shifts**
  - One-tap quick-add tiles with auto-detected Day/Night shift and today's date
  - Large tactile pill selectors (no fiddly dropdowns) and inline pediatric Age + Unit + Weight inputs
  - **Night Shift Dark Mode** toggle for dim PICU bays
  - **Zero-PHI Privacy Architecture:** Data never touches a third-party server — stored locally in IndexedDB and synced directly to your own Google Drive or iCloud
- **Accounts & Cloud Sync**
  - **Local Storage (Always Active):** Offline-first IndexedDB with media/certificate attachment storage
  - **Google Drive Sync:** Client-side Google Identity Services OAuth 2.0 + Drive REST API v3 (`drive.file` scope — app can only access its own `PICU-Logbook-Sync.json` file) with timestamp-based multi-device smart merge
  - **Apple iCloud Sync:**
    - *iCloud Drive Direct Sync* (works immediately on iOS/iPadOS/macOS with zero Apple Developer setup via native Share Sheet / Files / File System Access API + smart merge restore)
    - *Apple CloudKit JS Private Database* (optional automatic Apple ID Private DB sync)
- **ARCP / Training Portfolio Export**
  - Supervision competency breakdown across all 7 procedures
  - First-pass intubation success rate & organ systems exposure charts
  - Printable **ARCP Portfolio PDF Report** and Notion-compatible CSV / JSON exports

## Running Locally

Because this app uses native ES modules with zero build step, serve it with any static HTTP server:

```bash
cd /Users/aem/.gemini/antigravity/scratch/picu-logbook
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser (or deploy the folder directly to GitHub Pages, Netlify, Cloudflare Pages, or Vercel over HTTPS to install on iOS & Android!).

## Installing on iPhone & Android

1. Host the folder on any free HTTPS static host (GitHub Pages / Cloudflare Pages / Netlify / Vercel).
2. **iOS (Safari):** Open the URL → tap **Share** → **Add to Home Screen**.
3. **Android (Chrome):** Open the URL → tap **Install App** / **Add to Home screen**.
