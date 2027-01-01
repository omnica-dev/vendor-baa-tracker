# Deploy on Vercel — Vendor & BAA Tracker

Live demo site for `omnica-dev/vendor-baa-tracker`, deployed from GitHub with Vercel CI/CD:
every push to `main` auto-deploys production; pull requests get preview URLs.

## Import steps (one time)
1. Vercel dashboard → **Add New → Project** → Import Git Repository.
2. Select **`omnica-dev/vendor-baa-tracker`**.
3. Project name: **`omnica-vendor-baa-tracker`**
4. Framework Preset: **Other** (plain static site — `vercel.json` in repo root handles routing/headers).
5. Root Directory: **`.`** (repository root)
6. Build Command: **leave empty** · Output Directory: **leave empty/default**
7. Production Branch: **`main`** (Settings → Git, if not default).
8. Deploy. No environment variables required for this static demo.

## Live URL
Placeholder pattern: `https://omnica-vendor-baa-tracker.vercel.app`
(Vercel may append a suffix if the name is taken; update posts/README with the actual URL once live. Custom domain can be added later under Settings → Domains.)

## CI/CD behavior
- Push/merge to `main` → production deploy automatically.
- Pull request → preview deployment URL for review.
- Rollback: Vercel dashboard → Deployments → previous deployment → Promote.

## Notes
- Static demo only: demo/sample data, simulated sending/payments where labeled. Do not enter real customer, patient, or payment data.
- `.vercelignore` keeps tests/docs/tooling out of the deployment upload.
- Contact: asearerdev@gmail.com

## React app (recommended production build)

To deploy the React build instead of the static fallback: Root Directory `react`,
Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`.
No environment variables required for the demo. Keep the static root deployment
as fallback until the React preview is verified. Production gates:
`docs/PRODUCTION-CHECKLIST.md`.
