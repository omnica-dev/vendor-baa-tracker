import test from 'node:test';
import assert from 'node:assert/strict';
import { daysUntil, expiryBucket, effectiveBaaStatus, isRedFlag, riskScore, renewalReminders, filterVendors, validateVendor, dashboardStats, demoVendors } from './logic.js';
const NOW = new Date(2027, 0, 1); // local 2027-01-01
test('daysUntil / expiryBucket boundaries', () => {
  assert.equal(daysUntil('2027-01-01', NOW), 0);
  assert.equal(daysUntil('2026-12-31', NOW), -1);
  assert.equal(daysUntil('2027-01-31', NOW), 30);
  assert.equal(daysUntil('not-a-date', NOW), null);
  assert.equal(daysUntil('2027-02-30', NOW), null);
  assert.equal(expiryBucket(-1), 'overdue'); assert.equal(expiryBucket(0), 'within30');
  assert.equal(expiryBucket(30), 'within30'); assert.equal(expiryBucket(31), 'within60');
  assert.equal(expiryBucket(90), 'within90'); assert.equal(expiryBucket(91), 'later');
  assert.equal(expiryBucket(null), 'none');
});
test('effective status: signed but past expiry is expired; red flag', () => {
  const v = { touchesPHI: true, baaStatus: 'signed', baaExpires: '2026-12-01' };
  assert.equal(effectiveBaaStatus(v, NOW), 'expired');
  assert.equal(isRedFlag(v, NOW), true);
  assert.equal(isRedFlag({ touchesPHI: true, baaStatus: 'signed', baaExpires: '2027-12-01' }, NOW), false);
  assert.equal(isRedFlag({ touchesPHI: false, baaStatus: 'not_required' }, NOW), false);
});
test('riskScore escalates for PHI + missing BAA + overdue', () => {
  const low = riskScore({ riskTier: 'low', touchesPHI: false, baaStatus: 'not_required', questionnaire: {} }, NOW);
  assert.equal(low.level, 'low');
  const crit = riskScore({ riskTier: 'critical', touchesPHI: true, baaStatus: 'pending', contractEnd: '2026-12-01', questionnaire: {} }, NOW);
  assert.equal(crit.level, 'critical'); assert.ok(crit.score <= 100); assert.ok(crit.reasons.length > 2);
  const mid = riskScore({ riskTier: 'medium', touchesPHI: true, baaStatus: 'signed', baaExpires: '2027-06-01', questionnaire: { encryption: true, accessControls: true, breachNotice: true, subprocessors: true, dataReturn: true, securityCert: true } }, NOW);
  assert.ok(mid.score < crit.score);
});
test('renewalReminders windows + overdue, sorted', () => {
  const vs = [
    { id: '1', name: 'A', baaExpires: '2027-01-20', contractEnd: '2028-01-01' },
    { id: '2', name: 'B', baaExpires: '2026-12-15', contractEnd: '' },
    { id: '3', name: 'C', baaExpires: '2027-12-01', contractEnd: '' },
  ];
  const r = renewalReminders(vs, NOW);
  assert.equal(r.length, 2); assert.equal(r[0].vendorName, 'B'); assert.equal(r[0].urgency, 'overdue');
  assert.equal(r[1].days, 19);
});
test('filterVendors search/status/risk/phi', () => {
  const vs = demoVendors(NOW).map((v, i) => ({ ...v, id: String(i) }));
  assert.ok(filterVendors(vs, { query: 'billing' }, NOW).length === 1);
  assert.ok(filterVendors(vs, { phi: 'redflag' }, NOW).every((v) => isRedFlag(v, NOW)));
  assert.ok(filterVendors(vs, { status: 'signed' }, NOW).every((v) => effectiveBaaStatus(v, NOW) === 'signed'));
  assert.equal(filterVendors(vs, { query: 'zzz-no-match' }, NOW).length, 0);
});
test('validateVendor rules', () => {
  assert.equal(validateVendor({ name: '', baaStatus: 'pending', riskTier: 'low' }).valid, false);
  assert.equal(validateVendor({ name: 'X', baaStatus: 'not_required', riskTier: 'low', touchesPHI: true }).valid, false);
  assert.equal(validateVendor({ name: 'X', baaStatus: 'signed', riskTier: 'low' }).valid, false); // needs signed date
  assert.equal(validateVendor({ name: 'X', baaStatus: 'pending', riskTier: 'low', contactEmail: 'bad' }).valid, false);
  assert.equal(validateVendor({ name: 'X', baaStatus: 'pending', riskTier: 'low', documents: { baaDocUrl: 'javascript:alert(1)' } }).valid, false);
  assert.equal(validateVendor({ name: 'X', baaStatus: 'pending', riskTier: 'low' }).valid, true);
});
test('dashboardStats on demo data', () => {
  const s = dashboardStats(demoVendors(NOW), NOW);
  assert.equal(s.total, 8); assert.ok(s.redFlagCount >= 2); assert.ok(s.expiringWithin90 >= 3);
});
