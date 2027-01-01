import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BAA_STATUSES, RISK_TIERS, QUESTIONNAIRE, DOC_FIELDS, effectiveBaaStatus, isRedFlag, questionnaireProgress,
  docChecklistProgress, nextExpiry, alertsFor, dashboardStats, validateVendor, toCSV, vendorsFromCSV, auditToCSV,
  demoVendors, riskScore, renewalReminders, filterVendors } from './logic.js';

const VKEY = 'vendor-baa-tracker:vendors:v1';
const AKEY = 'vendor-baa-tracker:audit:v1';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const blank = () => ({ name: '', category: '', contactName: '', contactEmail: '', touchesPHI: false, baaStatus: 'pending',
  baaSignedDate: '', baaExpires: '', contractStart: '', contractEnd: '', riskTier: 'medium', notes: '',
  documents: {}, questionnaire: {} });
const label = (s) => String(s || '').replace(/_/g, ' ');

function load(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback(); }
  catch { return fallback(); }
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click();
  URL.revokeObjectURL(a.href);
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [vendors, setVendors] = useState([]);
  const [audit, setAudit] = useState([]);
  const [form, setForm] = useState(blank());
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState(''); const [status, setStatus] = useState('all');
  const [risk, setRisk] = useState('all'); const [phi, setPhi] = useState('all');
  const [toast, setToast] = useState(''); const [importMsg, setImportMsg] = useState('');
  const formRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setVendors(load(VKEY, () => demoVendors().map((v) => ({ ...v, id: uid() }))));
      setAudit(load(AKEY, () => []));
      setLoading(false);
    }, 250);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (!loading) localStorage.setItem(VKEY, JSON.stringify(vendors)); }, [vendors, loading]);
  useEffect(() => { if (!loading) localStorage.setItem(AKEY, JSON.stringify(audit)); }, [audit, loading]);

  const log = (action, vendorName, details) =>
    setAudit((a) => [{ id: uid(), at: new Date().toISOString(), action, vendorName, details }, ...a].slice(0, 500));
  const stats = useMemo(() => dashboardStats(vendors), [vendors]);
  const alerts = useMemo(() => alertsFor(vendors), [vendors]);
  const reminders = useMemo(() => renewalReminders(vendors), [vendors]);
  const shown = useMemo(() => filterVendors(vendors, { query, status, risk, phi }), [vendors, query, status, risk, phi]);
  const set = (k, val) => setForm((f) => ({ ...f, [k]: val }));

  function submit(e) {
    e.preventDefault();
    const check = validateVendor(form);
    setErrors(check.errors);
    if (!check.valid) { setToast('Please fix the highlighted fields.'); return; }
    if (editingId) {
      setVendors((vs) => vs.map((v) => (v.id === editingId ? { ...form, id: editingId } : v)));
      log('updated', form.name, `BAA ${label(form.baaStatus)}, risk ${form.riskTier}`);
      setToast(`Updated ${form.name}.`);
    } else {
      setVendors((vs) => [{ ...form, id: uid() }, ...vs]);
      log('created', form.name, `BAA ${label(form.baaStatus)}, risk ${form.riskTier}`);
      setToast(`Added ${form.name}.`);
    }
    setForm(blank()); setEditingId(null);
  }
  function edit(v) { setForm({ ...blank(), ...v, documents: v.documents || {}, questionnaire: v.questionnaire || {} }); setEditingId(v.id); setErrors({}); formRef.current?.scrollIntoView({ behavior: 'smooth' }); }
  function remove(v) {
    if (!window.confirm(`Delete ${v.name}? This only removes it from this browser.`)) return;
    setVendors((vs) => vs.filter((x) => x.id !== v.id)); log('deleted', v.name, 'Removed from registry'); setToast(`Deleted ${v.name}.`);
  }
  function simulateReminder(r) {
    log('reminder (simulated)', r.vendorName, `${r.label} ${r.date} — simulated sending, no email was sent`);
    setToast(`Simulated reminder for ${r.vendorName} (${r.label}, ${r.date}). No email was sent — sending is simulated until email is connected.`);
  }
  async function importCSV(e) {
    const file = e.target.files?.[0]; if (!file) return;
    const { vendors: rows, errors: errs } = vendorsFromCSV(await file.text());
    if (rows.length) { setVendors((vs) => [...rows.map((v) => ({ ...v, id: uid() })), ...vs]); log('imported', `${rows.length} vendors`, 'CSV import'); }
    setImportMsg([rows.length ? `Imported ${rows.length} vendor(s).` : 'Nothing imported.', ...errs].join(' '));
    e.target.value = '';
  }

  if (loading) return <main className="wrap" aria-busy="true"><p>Loading Vendor &amp; BAA Tracker…</p></main>;

  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <header><div className="wrap">
        <p className="small">OmniSafe by Omnica · omni: we can build anything</p>
        <h1>Vendor &amp; BAA Tracker</h1>
        <p>Track vendors, BAA status and expiry, risk levels, document checklists, and renewal reminders — with an audit log of every change.</p>
        <p className="small">Auth-ready: accounts/sign-in connect with the production backend. This demo stores data only in your browser (localStorage).</p>
      </div></header>
      <main id="main" className="wrap">
        <div className="notice" role="note"><strong>Honest label:</strong> a tracking aid only — not legal advice, and no HIPAA certification is claimed. It tracks paperwork status; it does not certify compliance. Do not enter patient data or upload sensitive documents here — link to your own secure storage. Demo vendors are fictional and labeled (DEMO).</div>
        {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}

        <section aria-labelledby="dash"><h2 id="dash">Dashboard</h2>
          <div className="stats">
            <div className="stat"><strong>{stats.total}</strong><span>vendors tracked</span></div>
            <div className="stat"><strong>{stats.phiVendors}</strong><span>touch PHI</span></div>
            <div className="stat"><strong>{stats.redFlagCount}</strong><span>red flags (PHI, no signed BAA)</span></div>
            <div className="stat"><strong>{stats.byStatus.signed}</strong><span>BAA signed</span></div>
            <div className="stat"><strong>{stats.byStatus.pending + stats.byStatus.expired}</strong><span>BAA pending / expired</span></div>
            <div className="stat"><strong>{stats.expiringWithin90}</strong><span>expiring ≤90 days / overdue</span></div>
          </div>
        </section>

        <section aria-labelledby="alerts"><h2 id="alerts">Alerts &amp; renewal reminders</h2>
          {alerts.length === 0 ? <p className="card">No alerts. Nothing overdue, expiring within 90 days, or missing a BAA.</p> : (
            <ul className="card">{alerts.slice(0, 12).map((a, i) => <li key={i}><span className={`badge ${a.level}`}>{a.level}</span> <strong>{a.vendorName}</strong> — {a.message}</li>)}</ul>)}
          {reminders.length > 0 && <div className="card"><h3>Renewal reminders (90/60/30/7-day windows)</h3>
            <ul>{reminders.map((r, i) => <li key={i}>{r.vendorName}: {r.label} {r.date} ({r.days < 0 ? `${Math.abs(r.days)}d overdue` : `in ${r.days}d`}){' '}
              <button type="button" className="secondary" onClick={() => simulateReminder(r)}>Send reminder (simulated)</button></li>)}</ul>
            <p className="muted small">Sending is simulated in this demo — no email leaves the browser. Real email connects with the production backend.</p></div>}
        </section>

        <section aria-labelledby="vendors"><h2 id="vendors">Vendors</h2>
          <div className="toolbar" role="search">
            <div><label htmlFor="q">Search</label><input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, category, contact…" /></div>
            <div><label htmlFor="fs">BAA status</label><select id="fs" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All</option>{BAA_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></div>
            <div><label htmlFor="fr">Risk tier</label><select id="fr" value={risk} onChange={(e) => setRisk(e.target.value)}><option value="all">All</option>{RISK_TIERS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
            <div><label htmlFor="fp">PHI</label><select id="fp" value={phi} onChange={(e) => setPhi(e.target.value)}><option value="all">All</option><option value="yes">Touches PHI</option><option value="no">No PHI</option><option value="redflag">Red flags only</option></select></div>
            <button type="button" className="secondary" onClick={() => download('vendors.csv', toCSV(vendors))}>Export CSV</button>
            <div><label htmlFor="imp">Import CSV</label><input id="imp" type="file" accept=".csv,text/csv" onChange={importCSV} /></div>
          </div>
          {importMsg && <p role="status">{importMsg}</p>}
          {shown.length === 0 ? <p className="card">{vendors.length === 0 ? 'No vendors yet — add your first vendor below, or import a CSV.' : 'No vendors match your search/filters. Clear a filter to see more.'}</p> : (
            <table><caption className="small muted">{shown.length} of {vendors.length} vendors</caption>
              <thead><tr><th scope="col">Vendor</th><th scope="col">BAA</th><th scope="col">Risk</th><th scope="col">Next expiry</th><th scope="col">Checklist</th><th scope="col">Actions</th></tr></thead>
              <tbody>{shown.map((v) => { const st = effectiveBaaStatus(v); const rs = riskScore(v); const nx = nextExpiry(v); const dc = docChecklistProgress(v); const qp = questionnaireProgress(v);
                return <tr key={v.id}>
                  <td><strong>{v.name}</strong>{v.touchesPHI && <> <span className="badge phi">PHI</span></>}{isRedFlag(v) && <> <span className="badge critical">red flag</span></>}
                    <div className="muted small">{v.category}{v.contactEmail ? ` · ${v.contactEmail}` : ''}</div>{v.notes && <div className="small">{v.notes}</div>}</td>
                  <td><span className={`badge ${st}`}>{label(st)}</span><div className="small muted">{v.baaExpires ? `expires ${v.baaExpires}` : 'no expiry set'}</div></td>
                  <td><span className={`badge ${rs.level}`}>{rs.level} · {rs.score}</span><div className="small muted">tier {v.riskTier}</div></td>
                  <td>{nx ? <><span className={`badge ${nx.bucket}`}>{nx.label}</span><div className="small">{nx.date} ({nx.days < 0 ? `${Math.abs(nx.days)}d overdue` : `in ${nx.days}d`})</div></> : <span className="muted">—</span>}</td>
                  <td className="small">Docs {dc.done}/{dc.total} · Questionnaire {qp.done}/{qp.total}
                    <progress value={qp.pct} max="100" aria-label={`Questionnaire ${qp.pct}% complete`} />
                    {DOC_FIELDS.filter((f) => v.documents?.[f.key]).map((f) => <div key={f.key}><a href={v.documents[f.key]} target="_blank" rel="noreferrer">{f.label}</a></div>)}</td>
                  <td><button type="button" className="secondary" onClick={() => edit(v)}>Edit</button>{' '}<button type="button" className="danger" onClick={() => remove(v)}>Delete</button></td>
                </tr>; })}</tbody></table>)}
        </section>

        <section aria-labelledby="formh" ref={formRef}><h2 id="formh">{editingId ? 'Edit vendor' : 'Add vendor'}</h2>
          <form className="card" onSubmit={submit} noValidate>
            <div className="grid">
              <div><label htmlFor="name">Vendor name *</label><input id="name" value={form.name} onChange={(e) => set('name', e.target.value)} aria-invalid={!!errors.name} />{errors.name && <p className="err">{errors.name}</p>}</div>
              <div><label htmlFor="cat">Category</label><input id="cat" value={form.category} onChange={(e) => set('category', e.target.value)} /></div>
              <div><label htmlFor="cn">Contact name</label><input id="cn" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} /></div>
              <div><label htmlFor="ce">Contact email</label><input id="ce" type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} aria-invalid={!!errors.contactEmail} />{errors.contactEmail && <p className="err">{errors.contactEmail}</p>}</div>
              <div><label htmlFor="bs">BAA status *</label><select id="bs" value={form.baaStatus} onChange={(e) => set('baaStatus', e.target.value)}>{BAA_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>{errors.baaStatus && <p className="err">{errors.baaStatus}</p>}</div>
              <div><label htmlFor="rt">Risk tier *</label><select id="rt" value={form.riskTier} onChange={(e) => set('riskTier', e.target.value)}>{RISK_TIERS.map((s) => <option key={s} value={s}>{s}</option>)}</select>{errors.riskTier && <p className="err">{errors.riskTier}</p>}</div>
              <div><label htmlFor="bsd">BAA signed date</label><input id="bsd" type="date" value={form.baaSignedDate} onChange={(e) => set('baaSignedDate', e.target.value)} />{errors.baaSignedDate && <p className="err">{errors.baaSignedDate}</p>}</div>
              <div><label htmlFor="be">BAA expiry date</label><input id="be" type="date" value={form.baaExpires} onChange={(e) => set('baaExpires', e.target.value)} />{errors.baaExpires && <p className="err">{errors.baaExpires}</p>}</div>
              <div><label htmlFor="cs">Contract start</label><input id="cs" type="date" value={form.contractStart} onChange={(e) => set('contractStart', e.target.value)} /></div>
              <div><label htmlFor="ce2">Contract end / renewal</label><input id="ce2" type="date" value={form.contractEnd} onChange={(e) => set('contractEnd', e.target.value)} />{errors.contractEnd && <p className="err">{errors.contractEnd}</p>}</div>
            </div>
            <label className="check"><input type="checkbox" checked={form.touchesPHI} onChange={(e) => set('touchesPHI', e.target.checked)} /> This vendor touches PHI (protected health information)</label>
            <fieldset><legend>Document checklist — links to your own secure storage only (no uploads here)</legend>
              <div className="grid">{DOC_FIELDS.map((f) => <div key={f.key}><label htmlFor={f.key}>{f.label}</label>
                <input id={f.key} type="url" placeholder="https://…" value={form.documents[f.key] || ''} onChange={(e) => set('documents', { ...form.documents, [f.key]: e.target.value })} />
                {errors[f.key] && <p className="err">{errors[f.key]}</p>}</div>)}</div></fieldset>
            <fieldset><legend>Security questionnaire</legend>
              {QUESTIONNAIRE.map((q) => <label key={q.key} className="check"><input type="checkbox" checked={!!form.questionnaire[q.key]}
                onChange={(e) => set('questionnaire', { ...form.questionnaire, [q.key]: e.target.checked })} /> {q.label}</label>)}</fieldset>
            <div><label htmlFor="notes">Notes</label><textarea id="notes" rows="3" value={form.notes} onChange={(e) => set('notes', e.target.value)} /></div>
            <p><button type="submit">{editingId ? 'Save changes' : 'Add vendor'}</button>{' '}
              {editingId && <button type="button" className="secondary" onClick={() => { setForm(blank()); setEditingId(null); }}>Cancel edit</button>}</p>
          </form>
        </section>

        <section aria-labelledby="audit"><h2 id="audit">Audit log</h2>
          {audit.length === 0 ? <p className="card">No changes logged yet in this browser. Creates, edits, deletes, imports, and simulated reminders appear here.</p> : (
            <div className="card"><ul>{audit.slice(0, 30).map((a) => <li key={a.id} className="small">{new Date(a.at).toLocaleString()} — <strong>{a.action}</strong> {a.vendorName}: {a.details}</li>)}</ul>
            <button type="button" className="secondary" onClick={() => download('audit-log.csv', auditToCSV(audit))}>Export audit CSV</button></div>)}
        </section>

        <section aria-labelledby="pricing"><h2 id="pricing">Pricing</h2>
          <div className="card"><p><strong>14-day pilot, then $49/mo/location.</strong> Clear pricing, no surprises. Don't see what you need? Ask us.</p>
          <p><a className="btn" href="mailto:asearerdev@gmail.com?subject=Vendor%20%26%20BAA%20Tracker%20pilot">Start a pilot — asearerdev@gmail.com</a></p>
          <p className="muted small">Payments connect via Stripe in production; no payment is taken in this demo. A tracking aid only — not legal advice, no HIPAA certification claimed. Have counsel review your BAA program.</p></div>
        </section>
        <footer className="muted small"><p>Vendor &amp; BAA Tracker · OmniSafe by Omnica · Contact <a href="mailto:asearerdev@gmail.com">asearerdev@gmail.com</a> · Static fallback: repository root <code>index.html</code>.</p></footer>
      </main>
    </>
  );
}
