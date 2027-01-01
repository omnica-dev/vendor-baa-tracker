// Vendor & BAA Tracker — pure logic (ESM port of js/logic.js + risk/reminders/filter).
// Tracking aid only: does NOT certify compliance, not legal advice, stores no documents (link-out URLs only).
var BAA_STATUSES = ['signed', 'pending', 'not_required', 'expired'];
var RISK_TIERS = ['low', 'medium', 'high', 'critical'];
var QUESTIONNAIRE = [
  { key: 'encryption', label: 'Encryption in transit & at rest confirmed' },
  { key: 'accessControls', label: 'Access controls / MFA confirmed' },
  { key: 'breachNotice', label: 'Breach notification timeline agreed' },
  { key: 'subprocessors', label: 'Subprocessor list reviewed' },
  { key: 'dataReturn', label: 'Data return / destruction on termination agreed' },
  { key: 'securityCert', label: 'SOC 2 / ISO 27001 (or equivalent) reviewed' }
];
var DOC_FIELDS = [
  { key: 'baaDocUrl', label: 'Signed BAA (link to your storage)' },
  { key: 'contractUrl', label: 'Contract / MSA (link to your storage)' },
  { key: 'securityDocUrl', label: 'SOC 2 / security report (link)' },
  { key: 'insuranceUrl', label: 'Insurance certificate (link)' }
];

function parseDate(s) {
  if (!s || typeof s !== 'string') return null;
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}
function todayUTC(now) {
  var n = now ? new Date(now) : new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
}
function daysUntil(dateStr, now) {
  var d = parseDate(dateStr);
  if (!d) return null;
  return Math.round((d - todayUTC(now)) / 86400000);
}
function expiryBucket(days) {
  if (days === null || days === undefined) return 'none';
  if (days < 0) return 'overdue';
  if (days <= 30) return 'within30';
  if (days <= 60) return 'within60';
  if (days <= 90) return 'within90';
  return 'later';
}
/* A BAA marked signed whose expiry date has passed is effectively expired. */
function effectiveBaaStatus(v, now) {
  if (!v) return 'pending';
  if (v.baaStatus === 'signed' && v.baaExpires) {
    var d = daysUntil(v.baaExpires, now);
    if (d !== null && d < 0) return 'expired';
  }
  return BAA_STATUSES.indexOf(v.baaStatus) >= 0 ? v.baaStatus : 'pending';
}
/* The red flag: touches PHI but no signed (unexpired) BAA on file. */
function isRedFlag(v, now) {
  return !!(v && v.touchesPHI && effectiveBaaStatus(v, now) !== 'signed');
}
function questionnaireProgress(v) {
  var q = (v && v.questionnaire) || {};
  var done = QUESTIONNAIRE.filter(function (i) { return !!q[i.key]; }).length;
  return { done: done, total: QUESTIONNAIRE.length, pct: Math.round(done / QUESTIONNAIRE.length * 100) };
}
function docChecklistProgress(v) {
  var docs = (v && v.documents) || {};
  var done = DOC_FIELDS.filter(function (f) { return !!(docs[f.key] && String(docs[f.key]).trim()); }).length;
  return { done: done, total: DOC_FIELDS.length };
}
function nextExpiry(v, now) {
  var candidates = [];
  [['Contract renewal', v.contractEnd], ['BAA expiry', v.baaExpires]].forEach(function (pair) {
    var d = daysUntil(pair[1], now);
    if (d !== null) candidates.push({ label: pair[0], date: pair[1], days: d, bucket: expiryBucket(d) });
  });
  candidates.sort(function (a, b) { return a.days - b.days; });
  return candidates[0] || null;
}
function alertsFor(vendors, now) {
  var alerts = [];
  (vendors || []).forEach(function (v) {
    if (isRedFlag(v, now)) alerts.push({ vendorId: v.id, vendorName: v.name, level: 'critical', type: 'phi-no-baa',
      message: 'Touches PHI but BAA status is "' + effectiveBaaStatus(v, now).replace('_', ' ') + '" — no signed BAA on file.' });
    [['Contract renewal', v.contractEnd], ['BAA expiry', v.baaExpires]].forEach(function (pair) {
      var d = daysUntil(pair[1], now);
      if (d === null) return;
      var b = expiryBucket(d);
      if (b === 'overdue') alerts.push({ vendorId: v.id, vendorName: v.name, level: 'critical', type: 'overdue', days: d,
        message: pair[0] + ' was ' + pair[1] + ' (' + Math.abs(d) + 'd ago).' });
      else if (b === 'within30' || b === 'within60' || b === 'within90')
        alerts.push({ vendorId: v.id, vendorName: v.name, level: b === 'within30' ? 'high' : 'medium', type: 'expiring', days: d,
          message: pair[0] + ' on ' + pair[1] + ' (in ' + d + 'd).' });
    });
    if (v.touchesPHI && questionnaireProgress(v).done < QUESTIONNAIRE.length)
      alerts.push({ vendorId: v.id, vendorName: v.name, level: 'medium', type: 'questionnaire',
        message: 'Security questionnaire incomplete (' + questionnaireProgress(v).done + '/' + QUESTIONNAIRE.length + ').' });
  });
  var rank = { critical: 0, high: 1, medium: 2 };
  alerts.sort(function (a, b) { return rank[a.level] - rank[b.level] || ((a.days == null ? 9999 : a.days) - (b.days == null ? 9999 : b.days)); });
  return alerts;
}
function dashboardStats(vendors, now) {
  vendors = vendors || [];
  var byStatus = { signed: 0, pending: 0, not_required: 0, expired: 0 };
  var buckets = { overdue: 0, within30: 0, within60: 0, within90: 0 };
  var phi = 0, redFlags = [];
  vendors.forEach(function (v) {
    byStatus[effectiveBaaStatus(v, now)]++;
    if (v.touchesPHI) phi++;
    if (isRedFlag(v, now)) redFlags.push(v);
    var n = nextExpiry(v, now);
    if (n && buckets.hasOwnProperty(n.bucket)) buckets[n.bucket]++;
  });
  return { total: vendors.length, phiVendors: phi, byStatus: byStatus, expiryBuckets: buckets,
    redFlagCount: redFlags.length, redFlags: redFlags,
    expiringWithin90: buckets.overdue + buckets.within30 + buckets.within60 + buckets.within90 };
}
function isSafeUrl(u) {
  if (!u) return true;
  try { var p = new URL(String(u).trim()); return p.protocol === 'http:' || p.protocol === 'https:'; }
  catch (e) { return false; }
}
function validateVendor(v) {
  var errors = {};
  v = v || {};
  if (!v.name || !String(v.name).trim()) errors.name = 'Vendor name is required.';
  if (v.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.contactEmail).trim()))
    errors.contactEmail = 'Enter a valid email or leave blank.';
  if (BAA_STATUSES.indexOf(v.baaStatus) < 0) errors.baaStatus = 'Choose a BAA status.';
  if (RISK_TIERS.indexOf(v.riskTier) < 0) errors.riskTier = 'Choose a risk tier.';
  ['baaSignedDate', 'baaExpires', 'contractStart', 'contractEnd'].forEach(function (f) {
    if (v[f] && !parseDate(v[f])) errors[f] = 'Use a valid date (YYYY-MM-DD).';
  });
  if (v.contractStart && v.contractEnd && parseDate(v.contractStart) && parseDate(v.contractEnd) &&
      parseDate(v.contractEnd) < parseDate(v.contractStart))
    errors.contractEnd = 'Contract end is before contract start.';
  if (v.baaSignedDate && v.baaExpires && parseDate(v.baaSignedDate) && parseDate(v.baaExpires) &&
      parseDate(v.baaExpires) < parseDate(v.baaSignedDate))
    errors.baaExpires = 'BAA expiry is before the signed date.';
  if (v.baaStatus === 'signed' && !v.baaSignedDate)
    errors.baaSignedDate = 'A signed BAA needs a signed date (for the audit trail).';
  if (v.touchesPHI && v.baaStatus === 'not_required')
    errors.baaStatus = 'A vendor that touches PHI cannot be "not required" — use pending until signed.';
  var docs = v.documents || {};
  DOC_FIELDS.forEach(function (f) {
    if (docs[f.key] && !isSafeUrl(docs[f.key]))
      errors[f.key] = 'Links must start with http:// or https:// (link to your own secure storage — do not upload documents here).';
  });
  return { valid: Object.keys(errors).length === 0, errors: errors };
}

var CSV_COLUMNS = ['name','category','contactName','contactEmail','touchesPHI','baaStatus','baaSignedDate','baaExpires',
  'contractStart','contractEnd','riskTier','notes','baaDocUrl','contractUrl','securityDocUrl','insuranceUrl',
  'q_encryption','q_accessControls','q_breachNotice','q_subprocessors','q_dataReturn','q_securityCert'];
function csvEscape(s) {
  s = s === null || s === undefined ? '' : String(s);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function vendorToRow(v) {
  var d = v.documents || {}, q = v.questionnaire || {};
  return [v.name, v.category, v.contactName, v.contactEmail, v.touchesPHI ? 'yes' : 'no', v.baaStatus,
    v.baaSignedDate, v.baaExpires, v.contractStart, v.contractEnd, v.riskTier, v.notes,
    d.baaDocUrl, d.contractUrl, d.securityDocUrl, d.insuranceUrl,
    q.encryption ? 'yes' : 'no', q.accessControls ? 'yes' : 'no', q.breachNotice ? 'yes' : 'no',
    q.subprocessors ? 'yes' : 'no', q.dataReturn ? 'yes' : 'no', q.securityCert ? 'yes' : 'no'];
}
function toCSV(vendors) {
  var lines = [CSV_COLUMNS.join(',')];
  (vendors || []).forEach(function (v) { lines.push(vendorToRow(v).map(csvEscape).join(',')); });
  return lines.join('\r\n') + '\r\n';
}
function parseCSV(text) {
  var rows = [], row = [], field = '', inQuotes = false, i, c;
  text = String(text || '').replace(/^\uFEFF/, '');
  for (i = 0; i < text.length; i++) {
    c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
function truthy(s) { return /^(yes|y|true|1)$/i.test(String(s || '').trim()); }
function vendorsFromCSV(text) {
  var rows = parseCSV(text);
  if (!rows.length) return { vendors: [], errors: ['File is empty.'] };
  var header = rows[0].map(function (h) { return h.trim(); });
  var missing = ['name', 'baaStatus'].filter(function (c) { return header.indexOf(c) < 0; });
  if (missing.length) return { vendors: [], errors: ['Missing required column(s): ' + missing.join(', ') + '. Export a CSV from this app to get the template.'] };
  var vendors = [], errors = [];
  for (var r = 1; r < rows.length; r++) {
    var obj = {};
    header.forEach(function (h, idx) { obj[h] = (rows[r][idx] || '').trim(); });
    if (!obj.name) { errors.push('Row ' + (r + 1) + ': skipped (no name).'); continue; }
    var v = {
      name: obj.name, category: obj.category || '', contactName: obj.contactName || '', contactEmail: obj.contactEmail || '',
      touchesPHI: truthy(obj.touchesPHI), baaStatus: (obj.baaStatus || 'pending').toLowerCase().replace(/\s+/g, '_'),
      baaSignedDate: obj.baaSignedDate || '', baaExpires: obj.baaExpires || '',
      contractStart: obj.contractStart || '', contractEnd: obj.contractEnd || '',
      riskTier: (obj.riskTier || 'medium').toLowerCase(), notes: obj.notes || '',
      documents: { baaDocUrl: obj.baaDocUrl || '', contractUrl: obj.contractUrl || '',
        securityDocUrl: obj.securityDocUrl || '', insuranceUrl: obj.insuranceUrl || '' },
      questionnaire: { encryption: truthy(obj.q_encryption), accessControls: truthy(obj.q_accessControls),
        breachNotice: truthy(obj.q_breachNotice), subprocessors: truthy(obj.q_subprocessors),
        dataReturn: truthy(obj.q_dataReturn), securityCert: truthy(obj.q_securityCert) }
    };
    var check = validateVendor(v);
    if (!check.valid) errors.push('Row ' + (r + 1) + ' (' + v.name + '): ' + Object.values(check.errors).join(' '));
    else vendors.push(v);
  }
  return { vendors: vendors, errors: errors };
}
function auditToCSV(audit) {
  var lines = ['timestamp,action,vendor,details'];
  (audit || []).forEach(function (a) { lines.push([a.at, a.action, a.vendorName, a.details].map(csvEscape).join(',')); });
  return lines.join('\r\n') + '\r\n';
}
function offsetDate(days, now) {
  var d = todayUTC(now); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/* Fictional demo vendors — labeled demo data, dates relative to today
   so the alert windows always demonstrate correctly. */
function demoVendors(now) {
  function q(n) { var o = {}; QUESTIONNAIRE.forEach(function (i, idx) { o[i.key] = idx < n; }); return o; }
  return [
    { name: 'DemoCloud EHR Hosting (DEMO)', category: 'EHR / hosting', contactName: 'Demo Contact', contactEmail: 'demo@example.com',
      touchesPHI: true, baaStatus: 'signed', baaSignedDate: offsetDate(-300, now), baaExpires: offsetDate(65, now),
      contractStart: offsetDate(-300, now), contractEnd: offsetDate(65, now), riskTier: 'critical',
      notes: 'Fictional demo vendor.', documents: { baaDocUrl: 'https://example.com/demo/baa', contractUrl: 'https://example.com/demo/contract', securityDocUrl: '', insuranceUrl: '' }, questionnaire: q(6), isDemo: true },
    { name: 'DemoVideo Telehealth (DEMO)', category: 'Telehealth video', contactName: '', contactEmail: '',
      touchesPHI: true, baaStatus: 'signed', baaSignedDate: offsetDate(-120, now), baaExpires: offsetDate(245, now),
      contractStart: offsetDate(-120, now), contractEnd: offsetDate(245, now), riskTier: 'high',
      notes: 'Fictional demo vendor — the kind of vendor tracked alongside an OmniVisit telehealth stack.', documents: { baaDocUrl: 'https://example.com/demo/video-baa', contractUrl: '', securityDocUrl: '', insuranceUrl: '' }, questionnaire: q(5), isDemo: true },
    { name: 'DemoBilling Services (DEMO)', category: 'Billing', contactName: '', contactEmail: '',
      touchesPHI: true, baaStatus: 'pending', baaSignedDate: '', baaExpires: '',
      contractStart: offsetDate(-60, now), contractEnd: offsetDate(305, now), riskTier: 'high',
      notes: 'Fictional demo vendor. BAA requested, awaiting signature — shows as a red flag until signed.', documents: {}, questionnaire: q(3), isDemo: true },
    { name: 'DemoAnalytics Co (DEMO)', category: 'Analytics', contactName: '', contactEmail: '',
      touchesPHI: true, baaStatus: 'expired', baaSignedDate: offsetDate(-400, now), baaExpires: offsetDate(-35, now),
      contractStart: offsetDate(-400, now), contractEnd: offsetDate(-5, now), riskTier: 'critical',
      notes: 'Fictional demo vendor with an expired BAA and overdue renewal.', documents: {}, questionnaire: q(2), isDemo: true },
    { name: 'DemoIT Managed Services (DEMO)', category: 'MSP / IT support', contactName: '', contactEmail: '',
      touchesPHI: true, baaStatus: 'signed', baaSignedDate: offsetDate(-200, now), baaExpires: offsetDate(20, now),
      contractStart: offsetDate(-200, now), contractEnd: offsetDate(20, now), riskTier: 'high',
      notes: 'Fictional demo vendor renewing within 30 days.', documents: { baaDocUrl: 'https://example.com/demo/msp-baa', contractUrl: 'https://example.com/demo/msp-contract', securityDocUrl: 'https://example.com/demo/soc2', insuranceUrl: 'https://example.com/demo/insurance' }, questionnaire: q(6), isDemo: true },
    { name: 'DemoSecure Shredding (DEMO)', category: 'Records destruction', contactName: '', contactEmail: '',
      touchesPHI: true, baaStatus: 'signed', baaSignedDate: offsetDate(-500, now), baaExpires: offsetDate(85, now),
      contractStart: offsetDate(-500, now), contractEnd: offsetDate(85, now), riskTier: 'medium',
      notes: 'Fictional demo vendor expiring within 90 days.', documents: {}, questionnaire: q(4), isDemo: true },
    { name: 'DemoOffice Cleaning (DEMO)', category: 'Facilities', contactName: '', contactEmail: '',
      touchesPHI: false, baaStatus: 'not_required', baaSignedDate: '', baaExpires: '',
      contractStart: offsetDate(-90, now), contractEnd: offsetDate(275, now), riskTier: 'low',
      notes: 'Fictional demo vendor — no PHI access, BAA not required.', documents: {}, questionnaire: q(0), isDemo: true },
    { name: 'DemoSupply Distributor (DEMO)', category: 'Supplies', contactName: '', contactEmail: '',
      touchesPHI: false, baaStatus: 'not_required', baaSignedDate: '', baaExpires: '',
      contractStart: '', contractEnd: offsetDate(45, now), riskTier: 'low',
      notes: 'Fictional demo vendor renewing within 60 days.', documents: {}, questionnaire: q(1), isDemo: true }
  ];
}

// --- Production additions: risk scoring, reminders, filtering ---
export function riskScore(v, now) {
  if (!v) return { score: 0, level: 'low', reasons: [] };
  let score = { low: 5, medium: 20, high: 40, critical: 60 }[v.riskTier] ?? 20;
  const reasons = [`Base risk tier: ${v.riskTier || 'medium'}`];
  if (v.touchesPHI) { score += 15; reasons.push('Touches PHI (+15)'); }
  const status = effectiveBaaStatus(v, now);
  if (isRedFlag(v, now)) { score += 25; reasons.push('PHI without signed BAA (+25)'); }
  else if (status === 'pending') { score += 10; reasons.push('BAA pending (+10)'); }
  const next = nextExpiry(v, now);
  if (next) {
    if (next.bucket === 'overdue') { score += 20; reasons.push(`${next.label} overdue (+20)`); }
    else if (next.bucket === 'within30') { score += 12; reasons.push(`${next.label} within 30 days (+12)`); }
    else if (next.bucket === 'within60') { score += 6; reasons.push(`${next.label} within 60 days (+6)`); }
    else if (next.bucket === 'within90') { score += 3; reasons.push(`${next.label} within 90 days (+3)`); }
  }
  const q = questionnaireProgress(v);
  if (v.touchesPHI && q.done < q.total) { const p = Math.round((q.total - q.done) / q.total * 10); score += p; reasons.push(`Questionnaire incomplete (+${p})`); }
  score = Math.min(100, score);
  const level = score >= 80 ? 'critical' : score >= 55 ? 'high' : score >= 30 ? 'medium' : 'low';
  return { score, level, reasons };
}
export function renewalReminders(vendors, now, windows = [90, 60, 30, 7]) {
  const out = [];
  (vendors || []).forEach((v) => {
    [['BAA expiry', v.baaExpires], ['Contract renewal', v.contractEnd]].forEach(([label, date]) => {
      const d = daysUntil(date, now);
      if (d === null) return;
      if (d < 0) out.push({ vendorId: v.id, vendorName: v.name, label, date, days: d, urgency: 'overdue', contactEmail: v.contactEmail || '' });
      else if (windows.some((w) => d <= w)) out.push({ vendorId: v.id, vendorName: v.name, label, date, days: d, urgency: d <= 7 ? 'urgent' : d <= 30 ? 'high' : 'normal', contactEmail: v.contactEmail || '' });
    });
  });
  return out.sort((a, b) => a.days - b.days);
}
export function filterVendors(vendors, { query = '', status = 'all', risk = 'all', phi = 'all' } = {}, now) {
  const q = query.trim().toLowerCase();
  return (vendors || []).filter((v) => {
    if (q && !`${v.name} ${v.category || ''} ${v.contactName || ''} ${v.contactEmail || ''}`.toLowerCase().includes(q)) return false;
    if (status !== 'all' && effectiveBaaStatus(v, now) !== status) return false;
    if (risk !== 'all' && v.riskTier !== risk) return false;
    if (phi === 'yes' && !v.touchesPHI) return false;
    if (phi === 'no' && v.touchesPHI) return false;
    if (phi === 'redflag' && !isRedFlag(v, now)) return false;
    return true;
  });
}
export { BAA_STATUSES, RISK_TIERS, QUESTIONNAIRE, DOC_FIELDS, CSV_COLUMNS, parseDate, daysUntil, expiryBucket,
  effectiveBaaStatus, isRedFlag, questionnaireProgress, docChecklistProgress, nextExpiry, alertsFor,
  dashboardStats, isSafeUrl, validateVendor, toCSV, parseCSV, vendorsFromCSV, auditToCSV, offsetDate, demoVendors };
