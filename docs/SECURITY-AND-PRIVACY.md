# Vendor & BAA Compliance Tracker — Security & Privacy

## Core design rule: no sensitive documents stored

This tracker records **status and links**, never documents:

- Document checklist fields (signed BAA, contract/MSA, SOC 2 / security report,
  insurance certificate) accept **URLs only**, pointing at the client's own secure
  storage (Google Drive, SharePoint, etc.). There is no upload feature.
- Only `http://` / `https://` links are accepted; `javascript:` and other schemes
  are rejected in validation (covered by tests).
- Notes fields warn against pasting PHI or document contents. The registry is
  vendor metadata — names, contacts, dates, statuses — not patient data.
  **No PHI should ever be entered into this tool.**

## Where data lives (MVP)

- Everything (vendors + audit trail) is stored in the **browser's localStorage**
  on the user's own device, under one key. Nothing is sent to Omnica or any
  third party; the app makes no network calls and loads no external assets.
- Consequence: anyone with access to that browser profile can read the registry.
  Use it on a managed/work device with a screen lock, the same as any local
  compliance spreadsheet.
- Clearing browser site data deletes the registry. **CSV export is the backup** —
  export after significant changes.

## Export handling

- The exported CSV lists which vendors touch PHI and their BAA status. That is
  sensitive operational information even though it contains no PHI and no
  documents. Store exports in the same secure location as the linked documents,
  share them only with people who need them, and delete stale copies.
- The audit-trail CSV shows who changed what and when (locally recorded). Treat
  it the same way.
- Import validates every row and reports errors per row; invalid rows are skipped,
  never silently coerced. Review the import report before trusting the registry.

## Audit trail honesty

The audit trail records creates, updates (with field-level changes for key
fields), deletes, imports, exports, and resets, timestamped in the browser.
It is a **local change log, not a tamper-proof record**: a user with device access
could alter localStorage. It supports day-to-day accountability ("when did we mark
this BAA signed?"), not forensic or legal evidence. A tamper-evident hosted log
is on the roadmap (see PRICING-AND-PITCH.md).

## Compliance claims

- This product **tracks** paperwork status. It does not certify HIPAA or any other
  compliance, does not determine whether a vendor legally requires a BAA, and is
  not legal advice. The red-flag rule (touches PHI + no signed, unexpired BAA) is
  a practical prompt to investigate, not a legal conclusion.
- Demo data is fictional and labeled; it contains no real vendors or people.

## If/when hosted

Before any hosted version: authentication + role-based access, encryption in
transit and at rest, per-location data isolation, tamper-evident audit log,
backups with tested restore, and a signed BAA between Omnica and the customer
if Omnica ever handles their data — the tracker should hold itself to the same
standard it helps customers track.
