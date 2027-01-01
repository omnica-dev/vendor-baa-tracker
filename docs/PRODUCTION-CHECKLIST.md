# Production checklist — Vendor & BAA Tracker

Status today: production-polish React demo (localStorage, simulated sending).
Paid production is gated on the items below — none are claimed done.

## Gates before charging customers
- [ ] Backend + database (multi-user, multi-location, backups, audit retention)
- [ ] Auth (accounts, roles, MFA, session security) — UI is auth-ready only
- [ ] Document storage decision: encrypted storage + access control, or keep link-out-only
- [ ] Real email sending for renewal reminders (provider, SPF/DKIM, unsubscribe, scheduler)
- [ ] Stripe subscription ($49/mo/location after 14-day pilot) + webhook + test checkout
- [ ] Counsel review: terms, privacy policy, BAA-program wording (tracking aid, not legal advice; no HIPAA certification claim)
- [ ] Hosting decision (HIPAA-aligned hosting/BAA with host if PHI-adjacent data is stored)
- [ ] Security review: dependency audit, headers, rate limiting, pen-test scope
- [ ] Data export/deletion, support process, status/incident plan

## Verify before each release
- [ ] `cd react && npm test && npm run build`
- [ ] Static fallback (root index.html) still opens offline
- [ ] No invented customers/testimonials; demo data labeled
