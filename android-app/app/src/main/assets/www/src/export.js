// Export Engine for PICU Logbook:
// 1. Notion-compatible CSV export (single category or combined)
// 2. Full JSON backup download
// 3. Printable ARCP / Training Portfolio PDF Report

import { CATEGORIES, CATEGORY_MAP, GROUPS } from './schema.js';
import { getAllEntries, getProfile } from './db.js';
import { buildSyncPayload } from './sync.js';

function csvEscape(val) {
  if (val === null || val === undefined) return '';
  const str = Array.isArray(val) ? val.join(', ') : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDateUK(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function downloadBlob(content, filename, mimeType) {
  if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
    window.AndroidBridge.saveFile(filename, mimeType, content);
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportCategoryCSV(categoryId) {
  const cat = CATEGORY_MAP[categoryId];
  if (!cat) return 0;
  const all = await getAllEntries({ includeDeleted: false });
  const rows = all.filter((e) => e.category === categoryId);

  const columns = [];
  for (const f of cat.fields) {
    if (f.type === 'attachments') continue;
    if (f.type === 'age_compound') {
      columns.push({ key: 'age', label: 'Age' });
      columns.push({ key: 'ageUnit', label: 'Age Unit' });
    } else {
      columns.push({ key: f.key, label: f.label });
    }
  }

  const header = columns.map((c) => csvEscape(c.label)).join(',');
  const lines = rows.map((entry) =>
    columns
      .map((c) => {
        const v = entry.data?.[c.key];
        return csvEscape(c.key === 'date' ? formatDateUK(v) : v);
      })
      .join(',')
  );

  const csv = [header, ...lines].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `PICU-${cat.name.replace(/[^a-z0-9]+/gi, '-')}-${stamp}.csv`, 'text/csv;charset=utf-8');
  return rows.length;
}

export async function exportAllCSV() {
  const all = await getAllEntries({ includeDeleted: false });
  const header = [
    'Date',
    'Group',
    'Category',
    'Title / Diagnosis',
    'Shift',
    'Age',
    'Weight (kg)',
    'Supervision / Role',
    'Organ Systems / Chapter',
    'Details',
    'Reflection / Notes'
  ].map(csvEscape).join(',');

  const lines = all.map((entry) => {
    const cat = CATEGORY_MAP[entry.category];
    const group = GROUPS.find((g) => g.id === cat?.group);
    const d = entry.data || {};
    const ageStr = d.age ? `${d.age} ${d.ageUnit || ''}`.trim() : '';
    const systems = d.organSystems || d.organSupport || d.tagChapter || d.tags || [];
    const sup = d.supervision || d.experience || d.teachingOrLearning || d.typeOfResearch || d.persons || '';
    const reflection = d.reflection || d.findings || d.notes || d.takeHomeMsg || d.reflectiveNote || d.myReflection || '';

    // Build compact key-value details for category-specific columns
    const detailPairs = [];
    for (const f of (cat?.fields || [])) {
      if (['title', 'date', 'shift', 'ageGroup', 'weight', 'supervision', 'organSystems', 'organSupport', 'tagChapter', 'reflection', 'findings', 'notes', 'takeHomeMsg', 'reflectiveNote', 'myReflection', 'attachments'].includes(f.key)) {
        continue;
      }
      const val = d[f.key];
      if (val && (!Array.isArray(val) || val.length > 0)) {
        detailPairs.push(`${f.label}: ${Array.isArray(val) ? val.join('/') : val}`);
      }
    }

    return [
      formatDateUK(entry.date),
      group?.label || '',
      cat?.name || entry.category,
      d.title || '',
      d.shift || '',
      ageStr,
      d.weight || '',
      sup,
      systems,
      detailPairs.join(' | '),
      reflection
    ].map(csvEscape).join(',');
  });

  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob([header, ...lines].join('\r\n'), `PICU-Logbook-Complete-${stamp}.csv`, 'text/csv;charset=utf-8');
  return all.length;
}

export async function exportFullJSON() {
  const payload = await buildSyncPayload();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `PICU-Logbook-Backup-${stamp}.picubook.json`,
    'application/json'
  );
  return payload.entries.filter((e) => !e.deleted).length;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function printPortfolioReport({ fromDate = '', toDate = '' } = {}) {
  const [all, profile] = await Promise.all([
    getAllEntries({ includeDeleted: false }),
    getProfile()
  ]);

  const entries = all.filter((e) => {
    if (fromDate && e.date < fromDate) return false;
    if (toDate && e.date > toDate) return false;
    return true;
  });

  const procedures = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'procedures');
  const clinical = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'clinical');
  const learning = entries.filter((e) => CATEGORY_MAP[e.category]?.group === 'learning');

  const academicMins = entries
    .filter((e) => e.category === 'academics')
    .reduce((acc, e) => acc + (Number(e.data?.timeSpentMinutes) || 0), 0);
  const researchMins = entries
    .filter((e) => e.category === 'research')
    .reduce((acc, e) => acc + (Number(e.data?.timeSpentMinutes) || 0), 0);

  const procRows = CATEGORIES.filter((c) => c.group === 'procedures')
    .map((cat) => {
      const items = procedures.filter((e) => e.category === cat.id);
      const indep = items.filter((e) => /independent|competent/i.test(e.data?.supervision || e.data?.experience || '')).length;
      const distant = items.filter((e) => /distant|intermediate/i.test(e.data?.supervision || e.data?.experience || '')).length;
      const direct = items.filter((e) => /direct|supervised|novice/i.test(e.data?.supervision || e.data?.experience || '') && !/distant/i.test(e.data?.supervision || '')).length;
      const taken = items.filter((e) => /taken over/i.test(e.data?.supervision || '')).length;
      return `<tr>
        <td><strong>${escapeHtml(cat.name)}</strong></td>
        <td style="text-align:center">${items.length}</td>
        <td style="text-align:center">${indep}</td>
        <td style="text-align:center">${distant}</td>
        <td style="text-align:center">${direct}</td>
        <td style="text-align:center">${taken}</td>
      </tr>`;
    })
    .join('');

  const airwayItems = procedures.filter((e) => e.category === 'airway');
  const airwayRecorded = airwayItems.filter((e) => Number(e.data?.attempts) > 0);
  const firstPass = airwayRecorded.filter((e) => Number(e.data?.attempts) === 1).length;
  const firstPassPct = airwayRecorded.length ? Math.round((firstPass / airwayRecorded.length) * 100) : 0;

  const logRows = entries
    .map((e) => {
      const cat = CATEGORY_MAP[e.category];
      const d = e.data || {};
      const age = d.age ? `${d.age} ${d.ageUnit || ''}` : '—';
      const wt = d.weight ? `${d.weight} kg` : '—';
      const note = d.reflection || d.findings || d.notes || d.takeHomeMsg || d.reflectiveNote || d.myReflection || '';
      return `<tr>
        <td style="white-space:nowrap">${escapeHtml(formatDateUK(e.date))}</td>
        <td><strong>${escapeHtml(cat?.name || e.category)}</strong></td>
        <td>${escapeHtml(d.title || 'Untitled')}</td>
        <td style="white-space:nowrap">${escapeHtml(age)} / ${escapeHtml(wt)}</td>
        <td>${escapeHtml(d.supervision || d.experience || d.teachingOrLearning || d.typeOfResearch || d.persons || '—')}</td>
        <td>${escapeHtml(note.slice(0, 140))}</td>
      </tr>`;
    })
    .join('');

  const bodyContent = `
  <h1>PICU Clinical Logbook — Portfolio Summary</h1>
  <div class="pr-meta meta">
    <span><strong>Clinician:</strong> ${escapeHtml(profile.name || 'Not set')}</span>
    <span><strong>Role:</strong> ${escapeHtml(profile.role || 'PICU Trainee')}</span>
    ${profile.unit ? `<span><strong>Unit:</strong> ${escapeHtml(profile.unit)}</span>` : ''}
    ${profile.trainingId ? `<span><strong>ID:</strong> ${escapeHtml(profile.trainingId)}</span>` : ''}
    <span><strong>Generated:</strong> ${escapeHtml(formatDateUK(new Date().toISOString().slice(0, 10)))}</span>
    ${fromDate || toDate ? `<span><strong>Period:</strong> ${escapeHtml(fromDate || 'Start')} to ${escapeHtml(toDate || 'Present')}</span>` : ''}
  </div>

  <div class="pr-kpis kpis">
    <div class="pr-kpi kpi"><div class="num">${procedures.length}</div><div class="lbl">Procedures Logged</div></div>
    <div class="pr-kpi kpi"><div class="num">${clinical.length}</div><div class="lbl">Cases &amp; Transports</div></div>
    <div class="pr-kpi kpi"><div class="num">${(academicMins / 60).toFixed(1)}h</div><div class="lbl">Academic / CPD (${learning.length} logs)</div></div>
    <div class="pr-kpi kpi"><div class="num">${airwayRecorded.length ? `${firstPassPct}%` : '—'}</div><div class="lbl">Intubation 1st-Pass (${airwayItems.length})</div></div>
  </div>

  <h2>Procedures Summary by Supervision Level</h2>
  <table>
    <thead>
      <tr>
        <th>Procedure</th>
        <th style="text-align:center">Total</th>
        <th style="text-align:center">Independent / Competent</th>
        <th style="text-align:center">Distant / Intermediate</th>
        <th style="text-align:center">Direct / Supervised / Novice</th>
        <th style="text-align:center">Taken Over</th>
      </tr>
    </thead>
    <tbody>${procRows}</tbody>
  </table>

  <h2>Research, QI &amp; CPD Summary</h2>
  <p>Academic / Teaching sessions: <strong>${entries.filter((e) => e.category === 'academics').length}</strong> (${(academicMins / 60).toFixed(1)} hrs) &nbsp;|&nbsp;
     Research / QI / Audit logs: <strong>${entries.filter((e) => e.category === 'research').length}</strong> (${(researchMins / 60).toFixed(1)} hrs) &nbsp;|&nbsp;
     Reflections: <strong>${entries.filter((e) => e.category === 'reflections').length}</strong> &nbsp;|&nbsp;
     Communication logs: <strong>${entries.filter((e) => e.category === 'communication').length}</strong></p>

  <h2>Complete Logbook Appendix (${entries.length} Entries)</h2>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Category</th>
        <th>Diagnosis / Topic</th>
        <th>Age / Wt</th>
        <th>Supervision / Type</th>
        <th>Notes / Reflection</th>
      </tr>
    </thead>
    <tbody>${logRows || '<tr><td colspan="6" style="text-align:center;color:#64748b">No entries in selected period</td></tr>'}</tbody>
  </table>

  <div class="pr-footer footer">Anonymized clinical training record generated by PICU Logbook. Educational portfolio only — not a medical device; contains no patient-identifiable information.</div>`;

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>PICU Training Logbook Portfolio</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; line-height: 1.45; }
  h1 { font-size: 20px; margin: 0 0 4px; color: #0f766e; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; color: #0f172a; }
  .meta { color: #475569; margin-bottom: 16px; display: flex; flex-wrap: wrap; gap: 16px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
  .kpi .num { font-size: 20px; font-weight: 700; color: #0f766e; }
  .kpi .lbl { font-size: 11px; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 600; font-size: 11px; }
  .footer { margin-top: 24px; color: #64748b; font-size: 10px; text-align: center; }
</style>
</head>
<body>${bodyContent}</body>
</html>`;

  // Native Android PrintManager bridge inside Android APK
  if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.printHtml === 'function') {
    window.AndroidBridge.printHtml(fullHtml, `PICU-Portfolio-${new Date().toISOString().slice(0, 10)}`);
    return;
  }

  // Dedicated in-app print root (works inside iOS standalone PWA & desktop without blocked popups)
  const printRoot = document.getElementById('print-root');
  if (printRoot) {
    printRoot.innerHTML = bodyContent;
    window.print();
    return;
  }

  downloadBlob(fullHtml, `PICU-Portfolio-Report-${new Date().toISOString().slice(0, 10)}.html`, 'text/html');
}
