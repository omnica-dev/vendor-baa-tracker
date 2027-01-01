# Vendor & BAA Compliance Tracker — Pricing & Pitch (OmniSafe)

> Status: MVP built and test-verified. **No customers, no traction, no revenue yet.**
> All pricing below is a hypothesis to validate with pilots — not a proven price.
> This product *tracks* compliance paperwork; it does not certify compliance.

## Who pays

- **Small clinics / practices** (1–5 locations) with no dedicated compliance staff —
  the office manager or practice owner owns vendor paperwork in a spreadsheet
  (or in their head) today.
- **MSPs serving healthcare clients**, who need a per-client vendor/BAA register
  they can show during reviews — and who already sell recurring managed services,
  so a per-location tool fits their model.

## The pain

Every vendor that creates, receives, maintains, or transmits PHI needs a signed
Business Associate Agreement. In a small practice that list quietly grows — EHR,
billing, telehealth video, IT support, shredding, answering service, analytics —
while BAAs sit in email threads and contracts auto-renew unnoticed. The failure
mode isn't malice; it's a pending BAA nobody chased and a renewal nobody saw.
When a payer, auditor, or new hire asks "show me your vendor list and BAAs,"
rebuilding it from scratch is a bad week.

## The pitch (30 seconds)

"One screen that answers: who touches our PHI, is their BAA signed, and what
expires in the next 90 days — with the red flags impossible to miss. Your signed
documents stay in your own secure storage; we just track the status and link to
them. Set up in an afternoon, starting from a spreadsheet import."

## Synergy with OmniVisit

Omnica's OmniVisit secure-video product is exactly the kind of vendor this tracker
exists to govern. A practice adopting telehealth suddenly has a new PHI-touching
vendor (video platform, plus its subprocessors) that needs a BAA, a security
questionnaire, and a renewal date on file. Selling the tracker alongside OmniVisit
— "we'll register your whole telehealth stack, starting with us" — turns a
compliance chore into part of onboarding, and gives OmniSafe a recurring-revenue
companion to OmniMed's clinical tools. (OmniVisit itself is a separate Omnica
product; this tracker makes no claims about it.)

## Pricing hypothesis

Following Omnica's published model (clear pricing, no surprises):

- **Front door:** 14-day free pilot — full product, demo data plus import of the
  practice's real vendor list, no card required.
- **Recurring:** **$49/mo per location** (hypothesis) after the pilot.
  MSPs: same per-location rate per client location, volume terms to be validated.
- No per-seat fees, no setup fee in the hypothesis — the import *is* the setup.

Why this shape: the value is ongoing (expiry alerts, audit trail, always-current
register), so it should be recurring, not a one-off spreadsheet cleanup. $49 sits
under the "needs a committee" threshold for a small practice while still being
real recurring revenue per location. This must be validated — willingness to pay
is unproven.

## What it does today (MVP, verified)

Vendor registry with PHI flag, BAA status (signed/pending/not required/expired,
auto-expire past BAA expiry date), contract & renewal dates, risk tier, security
questionnaire checklist, document checklist as link-outs to the client's own
storage, 30/60/90-day expiry + gap alerts, red-flag dashboard view, audit trail,
CSV import/export with row-level errors. Local-first (browser storage), fictional
labeled demo data, 28 passing logic tests.

## Honest limits

- **Tracks, doesn't certify.** No HIPAA compliance certification, no legal advice,
  no determination of whether a given vendor legally requires a BAA — the practice
  (with its advisor) decides; the tool records and flags.
- **No sensitive documents stored** — by design; links only. If a client wants a
  document vault, that's their Drive/SharePoint, not this tool.
- Single-browser/single-user MVP: no accounts, roles, sync, or email reminders yet;
  audit trail is a local change log, not tamper-proof. CSV export is the backup.
- Alerts are in-app only; someone must open the tool (a weekly habit the pilot
  should establish, and email digests are roadmap item #1).

## Roadmap (post-pilot, in order)

1. Hosted multi-user version: accounts, roles, per-location registers, email
   expiry digests (30/60/90) so alerts don't depend on opening the app.
2. Tamper-evident audit log + auditor-ready PDF/CSV evidence pack export.
3. BAA request workflow: templated request emails + pending-signature aging.
4. MSP console: all client locations in one view.
5. Integrations: pull vendor lists from common sources; link OmniVisit stack
   vendors automatically for OmniVisit customers.

## First pilot motion

Offer the 14-day pilot to 3–5 friendly practices/MSPs: import their spreadsheet
(or build the list with them in one call), leave them with the red-flag view, and
check back at day 10 with "what did the alerts catch?" Convert at $49/mo/location
only if the answer is concrete. Nothing in this document claims that has happened.
