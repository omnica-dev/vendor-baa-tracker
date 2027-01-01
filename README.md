# Vendor & BAA Tracker

![Preview](docs/preview.svg)

> Part of **Omnica** by Alonza Searer — *omni: we can build anything.*
> Department: **OmniSafe** · Status: **Prototype — React production-polish build** · Visibility: **public**

Vendor and BAA expiry tracking prototype for compliance-minded operators. Compliance-ready tooling; no certification is claimed.

## Live demo

- CodePen (safe): https://codepen.io/asearer/full/MYogdNE

## Features

- Vendor CRUD with BAA status and effective-expiry tracking (signed-but-expired = expired, PHI-without-BAA red flags)
- Risk tiers + computed risk score with reasons
- Document checklist (link-out to your storage only) + security questionnaire
- Renewal reminders at 90/60/30/7 days (simulated sending, labeled), alerts, dashboard
- Search/filter, CSV import/export, audit log + export, localStorage
- React + Vite app in `react/`; static single-file fallback at repo root
- Accessible, responsive, SEO/meta; auth-ready (accounts connect with backend)

Pricing: **14-day pilot, then $49/mo/location.** Contact: asearerdev@gmail.com.
Honest compliance wording: a tracking aid only — not legal advice, and no
HIPAA certification is claimed.

## Status & honest labels

This repository is labeled **Prototype**. Prototype/Demo/simulated
behavior means exactly that: demo data is labeled, sending/payments/AI
are simulated where noted, and nothing here claims customers, revenue,
traction, testimonials, or compliance certification. Compliance wording
is "compliance-ready / HIPAA-aligned" where applicable — never
"HIPAA certified."

Code was copied from existing Omnica packages for this GitHub repackage.

## Tech stack

HTML/CSS/JavaScript (offline MVP)

## Quick start

Open `index.html` in a browser (static fallback), or run the React app:

```bash
cd react && npm install && npm run dev
npm test && npm run build
```

## Usage

Start from the quick start above, then see `docs/STATUS.md` and any
source documentation under `docs/` (including `docs/SOURCE-README.md`
where the original package README was preserved).

## Project structure

- `.gitignore`
- `LICENSE-GUIDANCE.md`
- `docs/`
- `index.html`
- `js/`
- `tests/`
- `README.md` — this file
- `docs/STATUS.md` — status and honest-label notes
- `LICENSE-GUIDANCE.md` — license choice still needed (see below)

See `docs/PRODUCTION-CHECKLIST.md` for paid-production gates (backend/auth, document storage, email, Stripe, counsel).

## Roadmap

- Verify run/build on the owner host and fix any environment gaps.
- Pilot with a real user only after scrub checklist passes.
- Promote status label only when the work demonstrably earns it.

## Contributing

This is an Omnica company repository. Issues and suggestions are welcome
via the contact below; please do not submit secrets, customer data, or
private links in issues or pull requests. Defensive/authorized use only
for security tooling.

## License

No license chosen yet — see `LICENSE-GUIDANCE.md`. All rights reserved
until the owner adds a LICENSE file.

## Contact

- Email: asearerdev@gmail.com
- CodePen: https://codepen.io/asearer
- GitHub: https://github.com/omnica-dev · https://github.com/asearer-dev · https://github.com/asearer
- Pricing in the open: landing pages $249, sites from $499, Care Plans
  from $49/mo, tool pilots 14 days then $49/mo/location.
  Don't see what you need? Ask us.
