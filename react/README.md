# Vendor & BAA Tracker — React app

React + Vite production-polish build. The static single-file app in the repo
root (`index.html` + `js/`) remains the fallback.

## Run
```bash
cd react && npm install && npm run dev
npm test        # expiry/risk/reminder/filter/validation unit tests (node:test)
npm run build   # production build to dist/
```

## Features
Vendor CRUD, BAA status + effective expiry, risk tiers + computed risk score,
document checklist (link-out only), security questionnaire, renewal reminders
(90/60/30/7-day, simulated sending labeled), alerts, dashboard, search/filter,
CSV import/export, audit log + export, localStorage persistence, validation,
empty/loading/error states, accessible + responsive, SEO/meta/OG/JSON-LD.

Honest labels: tracking aid only, not legal advice, no HIPAA certification
claimed. Demo vendors are fictional. Contact: asearerdev@gmail.com.
Pricing: 14-day pilot, then $49/mo/location.
