/* Smoke/logic tests: node tests/smoke.test.js  (no dependencies) */
'use strict';
const assert = require('assert');
const L = require('../js/logic.js');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok -', name); }
  catch (e) { failed++; console.error('FAIL -', name, '\n  ', e.message); }
}
const NOW = new Date(2026, 11, 29); // 2026-12-29 local
const base = { name: 'Acme', category: 'EHR', touchesPHI: true, baaStatus: 'signed',
  baaSignedDate: '2026-01-01', baaExpires: '2027-06-01', contractStart: '2026-01-01',
  contractEnd: '2027-01-15', riskTier: 'high', documents: {}, questionnaire: {} };

// Dates & expiry buckets
test('daysUntil computes whole days', () => assert.strictEqual(L.daysUntil('2027-01-28', NOW), 30));
test('daysUntil past date is negative', () => assert.strictEqual(L.daysUntil('2026-12-01', NOW), -28));
test('daysUntil invalid/empty is null', () => { assert.strictEqual(L.daysUntil('', NOW), null); assert.strictEqual(L.daysUntil('2026-02-30', NOW), null); });
test('expiryBucket boundaries 30/60/90', () => {
  assert.strictEqual(L.expiryBucket(-1), 'overdue'); assert.strictEqual(L.expiryBucket(0), 'within30');
  assert.strictEqual(L.expiryBucket(30), 'within30'); assert.strictEqual(L.expiryBucket(31), 'within60');
  assert.strictEqual(L.expiryBucket(60), 'within60'); assert.strictEqual(L.expiryBucket(61), 'within90');
  assert.strictEqual(L.expiryBucket(90), 'within90'); assert.strictEqual(L.expiryBucket(91), 'later');
  assert.strictEqual(L.expiryBucket(null), 'none');
});

// BAA flag logic
test('PHI + signed BAA is not a red flag', () => assert.strictEqual(L.isRedFlag(base, NOW), false));
test('PHI + pending BAA is a red flag', () => assert.strictEqual(L.isRedFlag({ ...base, baaStatus: 'pending' }, NOW), true));
test('PHI + expired BAA is a red flag', () => assert.strictEqual(L.isRedFlag({ ...base, baaStatus: 'expired' }, NOW), true));
test('PHI + not_required is a red flag', () => assert.strictEqual(L.isRedFlag({ ...base, baaStatus: 'not_required' }, NOW), true));
test('no PHI + not_required is fine', () => assert.strictEqual(L.isRedFlag({ ...base, touchesPHI: false, baaStatus: 'not_required' }, NOW), false));
test('signed BAA past expiry is effectively expired + red flag', () => {
  const v = { ...base, baaExpires: '2026-12-01' };
  assert.strictEqual(L.effectiveBaaStatus(v, NOW), 'expired');
  assert.strictEqual(L.isRedFlag(v, NOW), true);
});
test('signed BAA expiring today still counts as signed', () =>
  assert.strictEqual(L.effectiveBaaStatus({ ...base, baaExpires: '2026-12-29' }, NOW), 'signed'));

// Validation
test('valid vendor passes', () => assert.strictEqual(L.validateVendor(base).valid, true));
test('missing name fails', () => assert.ok(L.validateVendor({ ...base, name: ' ' }).errors.name));
test('signed without signed date fails', () => assert.ok(L.validateVendor({ ...base, baaSignedDate: '' }).errors.baaSignedDate));
test('PHI + not_required rejected with guidance', () => assert.ok(L.validateVendor({ ...base, baaStatus: 'not_required' }).errors.baaStatus));
test('contract end before start fails', () => assert.ok(L.validateVendor({ ...base, contractEnd: '2025-01-01' }).errors.contractEnd));
test('bad email fails, blank email ok', () => {
  assert.ok(L.validateVendor({ ...base, contactEmail: 'nope' }).errors.contactEmail);
  assert.strictEqual(L.validateVendor({ ...base, contactEmail: '' }).valid, true);
});
test('javascript: document link rejected, https accepted', () => {
  assert.ok(L.validateVendor({ ...base, documents: { baaDocUrl: 'javascript:alert(1)' } }).errors.baaDocUrl);
  assert.strictEqual(L.validateVendor({ ...base, documents: { baaDocUrl: 'https://drive.example.com/x' } }).valid, true);
});

// Dashboard / alerts on demo seed
test('demo seed: 8 fictional labeled vendors', () => {
  const d = L.demoVendors(NOW);
  assert.strictEqual(d.length, 8);
  assert.ok(d.every(v => v.isDemo && /DEMO/.test(v.name)));
  assert.ok(d.every(v => L.validateVendor(v).valid), 'every demo vendor must validate');
});
test('demo dashboard counts', () => {
  const s = L.dashboardStats(L.demoVendors(NOW), NOW);
  assert.strictEqual(s.total, 8); assert.strictEqual(s.phiVendors, 6);
  assert.strictEqual(s.redFlagCount, 2); // pending billing + expired analytics
  assert.strictEqual(s.byStatus.signed, 4); assert.strictEqual(s.byStatus.not_required, 2);
  assert.ok(s.expiryBuckets.overdue >= 1 && s.expiryBuckets.within30 >= 1 &&
            s.expiryBuckets.within60 >= 1 && s.expiryBuckets.within90 >= 1);
});
test('alerts include red flags first and expiry windows', () => {
  const a = L.alertsFor(L.demoVendors(NOW), NOW);
  assert.ok(a.length >= 5);
  assert.strictEqual(a[0].level, 'critical');
  assert.ok(a.some(x => x.type === 'phi-no-baa'));
  assert.ok(a.some(x => x.type === 'overdue'));
  assert.ok(a.some(x => x.type === 'expiring'));
});
test('clean registry produces no alerts', () => {
  const v = { ...base, contractEnd: '2028-01-01', baaExpires: '2028-01-01',
    questionnaire: Object.fromEntries(L.QUESTIONNAIRE.map(q => [q.key, true])) };
  assert.strictEqual(L.alertsFor([v], NOW).length, 0);
});
test('questionnaire + document progress', () => {
  const v = { questionnaire: { encryption: true, accessControls: true }, documents: { baaDocUrl: 'https://x.example' } };
  assert.deepStrictEqual(L.questionnaireProgress(v), { done: 2, total: 6, pct: 33 });
  assert.deepStrictEqual(L.docChecklistProgress(v), { done: 1, total: 4 });
});

// CSV round-trip & import errors
test('CSV export/import round-trips vendors incl. quotes/commas', () => {
  const v = { ...base, name: 'Acme, "Inc."', notes: 'line1\nline2',
    documents: { baaDocUrl: 'https://example.com/baa' }, questionnaire: { encryption: true } };
  const back = L.vendorsFromCSV(L.toCSV([v]));
  assert.strictEqual(back.errors.length, 0);
  assert.strictEqual(back.vendors.length, 1);
  assert.strictEqual(back.vendors[0].name, 'Acme, "Inc."');
  assert.strictEqual(back.vendors[0].touchesPHI, true);
  assert.strictEqual(back.vendors[0].questionnaire.encryption, true);
  assert.strictEqual(back.vendors[0].documents.baaDocUrl, 'https://example.com/baa');
});
test('CSV import reports bad rows and keeps good ones', () => {
  const csv = L.toCSV([base]) + 'BadRow,,,,yes,not_required,,,,,medium,,,,,,,,,,,,\r\n';
  const r = L.vendorsFromCSV(csv);
  assert.strictEqual(r.vendors.length, 1);
  assert.ok(r.errors.length >= 1 && /Row 3/.test(r.errors[0]));
});
test('CSV import rejects missing columns / empty file', () => {
  assert.ok(L.vendorsFromCSV('foo,bar\n1,2').errors[0].includes('Missing required'));
  assert.ok(L.vendorsFromCSV('').errors.length);
});
test('audit CSV escapes fields', () => {
  const csv = L.auditToCSV([{ at: '2026-12-29T00:00:00Z', action: 'create', vendorName: 'A, B', details: 'x "y"' }]);
  assert.ok(csv.includes('"A, B"') && csv.includes('"x ""y"""'));
});
test('nextExpiry picks soonest of contract/BAA', () => {
  const n = L.nextExpiry({ contractEnd: '2027-03-01', baaExpires: '2027-01-10' }, NOW);
  assert.strictEqual(n.label, 'BAA expiry'); assert.strictEqual(n.days, 12);
  assert.strictEqual(L.nextExpiry({}, NOW), null);
});

console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
