# Vendor & BAA Compliance Tracker — OmniSafe (Omnica)

A vendor registry for clinics, small practices, and MSPs that answers, at a glance:
**which of our vendors touch PHI, do we have a signed BAA for each one, and what
expires in the next 30/60/90 days?**

> **Honest scope:** this tool *tracks* compliance paperwork status. It does **not**
> certify HIPAA (or any) compliance and is not legal advice. It never stores your
> signed documents — document fields are links to your own secure storage.

## Run it

No build step, no dependencies, no server required:

- **Option A (simplest):** open `index.html` in any modern browser.
- **Option B (local server):** from this folder run
  `python3 -m http.server 8080` and visit `http://localhost:8080`.

Data persists in that browser's `localStorage`. Use **Export vendors CSV** as your
backup / way to move between machines, and store the CSV securely (it lists which
vendors touch PHI).

## What it does

- **Vendor registry** — name, category, contact, contract start/end (renewal),
  risk tier (low/medium/high/critical), notes.
- **PHI flag + BAA status** — signed / pending / not required / expired, with signed
  and expiry dates. A "signed" BAA past its expiry date is automatically treated
  as expired. A vendor that touches PHI cannot be marked "not required."
- **Red-flag view** — every PHI vendor without a signed, unexpired BAA, front and center.
- **Dashboard** — totals, PHI vendors, vendors by BAA status, expiring within 90 days.
- **Expiry alerts** — overdue, and within 30 / 60 / 90 days, for both contract
  renewals and BAA expiry, plus incomplete security questionnaires.
- **Security questionnaire checklist** — encryption, access controls/MFA, breach
  notification, subprocessors, data return/destruction, SOC 2 / ISO 27001 review.
- **Document checklist (links only)** — signed BAA, contract/MSA, security report,
  insurance certificate: paste links to your own Drive/SharePoint/etc.
  **Nothing is uploaded or stored here.**
- **Audit trail** — every create/update/delete/import/export/reset recorded locally,
  exportable to CSV. (A local change log, not a tamper-proof record.)
- **CSV export/import** — full round-trip, with per-row validation errors on import
  (append or replace). Export first to get the template.
- Search, BAA-status and PHI filters, quick views (all / red flags / expiring).
- Accessible, mobile-responsive UI; validation with inline errors; empty states.

## Demo data

First load seeds **8 fictional vendors labeled “DEMO”** (EHR hosting, telehealth
video, billing with a pending BAA, analytics with an expired BAA, an MSP renewing
in 20 days, shredding, cleaning, supplies) with dates relative to today so the
alert windows always demonstrate correctly. Delete them, use **Clear all vendors**,
or **Reset to demo data** to restore them. Demo vendors are not real companies and
imply no customers or traction.

## 3-minute demo script

1. Open `index.html` — point at the dashboard: 8 vendors, 6 touch PHI,
   **2 red flags** (billing BAA pending, analytics BAA expired).
2. Click **⚠ Red flags only** — "this is the list an auditor asks about first."
3. Open **DemoBilling Services → Edit**, set BAA status to *Signed* with today's
   date, save — red-flag count drops; check the **audit trail** recorded the change.
4. Scroll to **alerts** — MSP renewal inside 30 days, shredding inside 90.
5. **Export vendors CSV**, then **Import** it back in *replace* mode to show the
   round-trip and row-level error reporting.
6. Show a vendor's document checklist — links out to the client's own storage;
   no documents ever live in this app.

## Tests

```sh
node tests/smoke.test.js   # 28 logic tests: expiry buckets, BAA red-flag rules,
                           # validation, dashboard/alerts, CSV round-trip/import errors
```

## Files

```
index.html                  UI (accessible, responsive, no external assets)
js/logic.js                 Pure logic (browser + Node): dates, BAA flags, alerts, CSV
js/app.js                   UI wiring, localStorage persistence, audit trail
tests/smoke.test.js         Node logic tests (no dependencies)
docs/PRICING-AND-PITCH.md   Who pays, pain, pricing hypothesis, honest limits, roadmap
docs/SECURITY-AND-PRIVACY.md Data handling: no documents stored, local data, exports
```

## Honest limits (MVP)

Single-browser, single-user: no accounts, no sync, no email reminders (alerts show
in-app), audit trail is a local log rather than tamper-proof, and clearing browser
storage deletes the registry (hence CSV export). See `docs/PRICING-AND-PITCH.md`
for the roadmap that addresses these.
