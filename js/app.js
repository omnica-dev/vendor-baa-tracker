/* Vendor & BAA Compliance Tracker — UI. Local-only: data lives in
   this browser's localStorage. No documents are uploaded or stored;
   document fields are links to the client's own secure storage. */
(function () {
  'use strict';
  var L = window.VendorLogic;
  var KEY = 'omnica.vendorBaaTracker.v1';
  var state = load();
  var editingId = null;
  var filter = { q: '', status: 'all', phi: 'all', view: 'all' };

  function uid() { return 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var s = JSON.parse(raw); if (s && Array.isArray(s.vendors)) return s; }
    } catch (e) { /* fall through to demo seed */ }
    var seeded = { vendors: L.demoVendors().map(function (v) { v.id = uid(); return v; }),
      audit: [{ at: new Date().toISOString(), action: 'seed', vendorName: '(demo data)',
        details: 'Loaded fictional demo vendors. Replace with your real vendors.' }], seededDemo: true };
    return seeded;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save locally: ' + e.message, true); } }
  function audit(action, vendorName, details) {
    state.audit.unshift({ at: new Date().toISOString(), action: action, vendorName: vendorName, details: details || '' });
    state.audit = state.audit.slice(0, 500);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function toast(msg, isError) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast show' + (isError ? ' error' : '');
    setTimeout(function () { t.className = 'toast'; }, 4200);
  }
  var STATUS_LABEL = { signed: 'BAA signed', pending: 'BAA pending', not_required: 'BAA not required', expired: 'BAA expired' };

  function badge(v) {
    var s = L.effectiveBaaStatus(v);
    var cls = s === 'signed' ? 'ok' : s === 'not_required' ? 'neutral' : 'bad';
    return '<span class="badge ' + cls + '">' + STATUS_LABEL[s] + '</span>' +
      (v.touchesPHI ? ' <span class="badge phi">Touches PHI</span>' : ' <span class="badge neutral">No PHI</span>') +
      (L.isRedFlag(v) ? ' <span class="badge bad">⚠ Red flag</span>' : '');
  }
  function expiryText(v) {
    var n = L.nextExpiry(v);
    if (!n) return '<span class="muted">No renewal date set</span>';
    var when = n.days < 0 ? Math.abs(n.days) + 'd overdue' : n.days === 0 ? 'today' : 'in ' + n.days + 'd';
    var cls = n.bucket === 'overdue' || n.bucket === 'within30' ? 'bad-text' :
              n.bucket === 'within60' || n.bucket === 'within90' ? 'warn-text' : '';
    return '<span class="' + cls + '">' + esc(n.label) + ': ' + esc(n.date) + ' (' + when + ')</span>';
  }

  function render() {
    save();
    var stats = L.dashboardStats(state.vendors);
    $('demoBanner').style.display = state.seededDemo && state.vendors.some(function (v) { return v.isDemo; }) ? '' : 'none';
    $('statTotal').textContent = stats.total;
    $('statPhi').textContent = stats.phiVendors;
    $('statSigned').textContent = stats.byStatus.signed;
    $('statPending').textContent = stats.byStatus.pending + stats.byStatus.expired;
    $('statExpiring').textContent = stats.expiringWithin90;
    $('statRed').textContent = stats.redFlagCount;
    $('redFlagCard').classList.toggle('alert-card', stats.redFlagCount > 0);

    // Red-flag view
    var rf = $('redFlags');
    if (!stats.redFlags.length) rf.innerHTML = '<p class="ok-text">✓ No PHI vendors without a signed BAA.</p>';
    else rf.innerHTML = '<ul class="flag-list">' + stats.redFlags.map(function (v) {
      return '<li><strong>' + esc(v.name) + '</strong> — touches PHI, BAA ' +
        STATUS_LABEL[L.effectiveBaaStatus(v)].replace('BAA ', '') +
        '. <button type="button" class="linklike" data-edit="' + v.id + '">Fix now</button></li>';
    }).join('') + '</ul>';

    // BAA status breakdown bars
    $('statusBreakdown').innerHTML = L.BAA_STATUSES.map(function (s) {
      var n = stats.byStatus[s], pct = stats.total ? Math.round(n / stats.total * 100) : 0;
      return '<div class="bar-row"><span>' + STATUS_LABEL[s] + '</span><div class="bar" role="img" aria-label="' +
        STATUS_LABEL[s] + ': ' + n + ' of ' + stats.total + '"><i style="width:' + pct + '%"></i></div><strong>' + n + '</strong></div>';
    }).join('') +
    '<p class="muted small">Expiring: ' + stats.expiryBuckets.overdue + ' overdue · ' + stats.expiryBuckets.within30 +
    ' within 30d · ' + stats.expiryBuckets.within60 + ' within 60d · ' + stats.expiryBuckets.within90 + ' within 90d</p>';

    renderVendors(); renderAlerts(); renderAudit();
  }

  function filtered() {
    return state.vendors.filter(function (v) {
      if (filter.view === 'redflags' && !L.isRedFlag(v)) return false;
      if (filter.view === 'expiring') { var n = L.nextExpiry(v); if (!n || n.days > 90) return false; }
      if (filter.status !== 'all' && L.effectiveBaaStatus(v) !== filter.status) return false;
      if (filter.phi === 'phi' && !v.touchesPHI) return false;
      if (filter.phi === 'nophi' && v.touchesPHI) return false;
      if (filter.q && (v.name + ' ' + (v.category || '') + ' ' + (v.contactName || '')).toLowerCase()
          .indexOf(filter.q.toLowerCase()) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var ra = L.isRedFlag(a) ? 0 : 1, rb = L.isRedFlag(b) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      var na = L.nextExpiry(a), nb = L.nextExpiry(b);
      return (na ? na.days : 99999) - (nb ? nb.days : 99999);
    });
  }

  function renderVendors() {
    var list = filtered(), el = $('vendorList');
    $('vendorCount').textContent = list.length + ' of ' + state.vendors.length + ' vendors';
    if (!state.vendors.length) {
      el.innerHTML = '<div class="empty"><h3>No vendors yet</h3><p>Add your first vendor, import a CSV, or reload the demo data to explore.</p></div>';
      return;
    }
    if (!list.length) { el.innerHTML = '<div class="empty"><h3>No vendors match</h3><p>Try clearing the search or filters.</p></div>'; return; }
    el.innerHTML = list.map(function (v) {
      var q = L.questionnaireProgress(v), docs = L.docChecklistProgress(v);
      var docLinks = L.DOC_FIELDS.filter(function (f) { return v.documents && v.documents[f.key]; })
        .map(function (f) { return '<a href="' + esc(v.documents[f.key]) + '" target="_blank" rel="noopener noreferrer">' +
          esc(f.label.split(' (')[0]) + ' ↗</a>'; }).join(' · ');
      return '<article class="vendor' + (L.isRedFlag(v) ? ' redflag' : '') + '">' +
        '<div class="vendor-head"><div><h3>' + esc(v.name) + '</h3><p class="muted small">' +
          esc(v.category || 'Uncategorized') + ' · Risk: ' + esc(v.riskTier) +
          (v.contactName ? ' · ' + esc(v.contactName) : '') +
          (v.contactEmail ? ' · <a href="mailto:' + esc(v.contactEmail) + '">' + esc(v.contactEmail) + '</a>' : '') +
        '</p></div><div>' + badge(v) + '</div></div>' +
        '<p class="small">' + expiryText(v) +
          (v.baaSignedDate ? ' · BAA signed ' + esc(v.baaSignedDate) : '') + '</p>' +
        '<p class="small muted">Security questionnaire: ' + q.done + '/' + q.total +
          ' · Documents linked: ' + docs.done + '/' + docs.total + (docLinks ? ' · ' + docLinks : '') + '</p>' +
        (v.notes ? '<p class="small">' + esc(v.notes) + '</p>' : '') +
        '<div class="row-actions"><button type="button" data-edit="' + v.id + '">Edit</button>' +
        '<button type="button" data-delete="' + v.id + '" class="danger-ghost">Delete</button></div></article>';
    }).join('');
  }

  function renderAlerts() {
    var alerts = L.alertsFor(state.vendors), el = $('alertList');
    $('alertCount').textContent = alerts.length;
    if (!alerts.length) { el.innerHTML = '<p class="ok-text">✓ No alerts. Nothing expiring within 90 days and no PHI/BAA gaps.</p>'; return; }
    el.innerHTML = '<ul class="alert-list">' + alerts.map(function (a) {
      return '<li class="alert ' + a.level + '"><strong>' + esc(a.vendorName) + '</strong> — ' + esc(a.message) +
        ' <button type="button" class="linklike" data-edit="' + a.vendorId + '">Open</button></li>';
    }).join('') + '</ul>';
  }

  function renderAudit() {
    var el = $('auditList');
    if (!state.audit.length) { el.innerHTML = '<p class="muted">No changes recorded yet.</p>'; return; }
    el.innerHTML = '<div class="table-wrap"><table><thead><tr><th>When</th><th>Action</th><th>Vendor</th><th>Details</th></tr></thead><tbody>' +
      state.audit.slice(0, 100).map(function (a) {
        return '<tr><td>' + esc(new Date(a.at).toLocaleString()) + '</td><td>' + esc(a.action) + '</td><td>' +
          esc(a.vendorName) + '</td><td>' + esc(a.details) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---- Form ---- */
  function openForm(vendor) {
    editingId = vendor ? vendor.id : null;
    $('formTitle').textContent = vendor ? 'Edit vendor' : 'Add vendor';
    var v = vendor || { baaStatus: 'pending', riskTier: 'medium', touchesPHI: false, documents: {}, questionnaire: {} };
    ['name','category','contactName','contactEmail','baaStatus','baaSignedDate','baaExpires',
     'contractStart','contractEnd','riskTier','notes'].forEach(function (f) { $('f_' + f).value = v[f] || ''; });
    $('f_touchesPHI').checked = !!v.touchesPHI;
    L.DOC_FIELDS.forEach(function (f) { $('f_' + f.key).value = (v.documents || {})[f.key] || ''; });
    L.QUESTIONNAIRE.forEach(function (q) { $('q_' + q.key).checked = !!((v.questionnaire || {})[q.key]); });
    showErrors({});
    $('vendorDialog').showModal();
    $('f_name').focus();
  }
  function readForm() {
    var v = { documents: {}, questionnaire: {} };
    ['name','category','contactName','contactEmail','baaStatus','baaSignedDate','baaExpires',
     'contractStart','contractEnd','riskTier','notes'].forEach(function (f) { v[f] = $('f_' + f).value.trim(); });
    v.touchesPHI = $('f_touchesPHI').checked;
    L.DOC_FIELDS.forEach(function (f) { v.documents[f.key] = $('f_' + f.key).value.trim(); });
    L.QUESTIONNAIRE.forEach(function (q) { v.questionnaire[q.key] = $('q_' + q.key).checked; });
    return v;
  }
  function showErrors(errors) {
    document.querySelectorAll('.field-error').forEach(function (e) { e.textContent = ''; });
    Object.keys(errors).forEach(function (k) {
      var el = $('err_' + k); if (el) el.textContent = errors[k];
    });
    var box = $('formErrors');
    var msgs = Object.values(errors);
    box.style.display = msgs.length ? '' : 'none';
    box.innerHTML = msgs.length ? '<strong>Please fix:</strong><ul>' + msgs.map(function (m) {
      return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '';
  }
  function submitForm(ev) {
    ev.preventDefault();
    var v = readForm();
    var check = L.validateVendor(v);
    if (!check.valid) { showErrors(check.errors); return; }
    if (editingId) {
      var idx = state.vendors.findIndex(function (x) { return x.id === editingId; });
      var before = state.vendors[idx];
      var changes = [];
      ['name','baaStatus','touchesPHI','riskTier','contractEnd','baaExpires'].forEach(function (f) {
        if (String(before[f] || '') !== String(v[f] || '')) changes.push(f + ': ' + (before[f] || '—') + ' → ' + (v[f] || '—'));
      });
      v.id = editingId; v.isDemo = before.isDemo;
      state.vendors[idx] = v;
      audit('update', v.name, changes.length ? changes.join('; ') : 'Details updated.');
      toast('Vendor updated.');
    } else {
      v.id = uid(); state.vendors.push(v);
      audit('create', v.name, 'Added (' + STATUS_LABEL[v.baaStatus] + (v.touchesPHI ? ', touches PHI' : '') + ').');
      toast('Vendor added.');
    }
    $('vendorDialog').close(); render();
  }

  function download(filename, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var result = L.vendorsFromCSV(String(reader.result || ''));
      var mode = $('importMode').value;
      if (!result.vendors.length) {
        toast('Nothing imported. ' + (result.errors[0] || 'No valid rows.'), true);
        $('importReport').innerHTML = '<div class="notice bad-notice"><strong>Import failed.</strong><ul>' +
          result.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>';
        return;
      }
      var imported = result.vendors.map(function (v) { v.id = uid(); return v; });
      if (mode === 'replace') { state.vendors = imported; state.seededDemo = false; }
      else state.vendors = state.vendors.concat(imported);
      audit('import', '(' + imported.length + ' vendors)', 'CSV import (' + mode + ')' +
        (result.errors.length ? '; ' + result.errors.length + ' row(s) skipped' : '') + '.');
      $('importReport').innerHTML = '<div class="notice"><strong>Imported ' + imported.length + ' vendor(s)</strong> (' + mode + ').' +
        (result.errors.length ? '<ul>' + result.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      toast('Imported ' + imported.length + ' vendor(s).');
      render();
    };
    reader.onerror = function () { toast('Could not read that file.', true); };
    reader.readAsText(file);
  }

  /* ---- Wire up ---- */
  document.addEventListener('DOMContentLoaded', function () {
    // Build questionnaire + document fields from logic definitions
    $('questionnaireFields').innerHTML = L.QUESTIONNAIRE.map(function (q) {
      return '<label class="check"><input type="checkbox" id="q_' + q.key + '"> ' + esc(q.label) + '</label>';
    }).join('');
    $('documentFields').innerHTML = L.DOC_FIELDS.map(function (f) {
      return '<div class="field"><label for="f_' + f.key + '">' + esc(f.label) + '</label>' +
        '<input id="f_' + f.key + '" type="url" inputmode="url" placeholder="https://your-secure-storage/…">' +
        '<p class="field-error" id="err_' + f.key + '"></p></div>';
    }).join('');

    $('addVendor').addEventListener('click', function () { openForm(null); });
    $('vendorForm').addEventListener('submit', submitForm);
    $('cancelForm').addEventListener('click', function () { $('vendorDialog').close(); });
    document.body.addEventListener('click', function (ev) {
      var edit = ev.target.closest('[data-edit]'), del = ev.target.closest('[data-delete]');
      if (edit) { var v = state.vendors.find(function (x) { return x.id === edit.dataset.edit; }); if (v) openForm(v); }
      if (del) {
        var dv = state.vendors.find(function (x) { return x.id === del.dataset.delete; });
        if (dv && confirm('Delete "' + dv.name + '"? This is recorded in the audit trail.')) {
          state.vendors = state.vendors.filter(function (x) { return x.id !== dv.id; });
          audit('delete', dv.name, 'Vendor removed from registry.');
          toast('Vendor deleted.'); render();
        }
      }
    });
    $('search').addEventListener('input', function (e) { filter.q = e.target.value; renderVendors(); });
    $('statusFilter').addEventListener('change', function (e) { filter.status = e.target.value; renderVendors(); });
    $('phiFilter').addEventListener('change', function (e) { filter.phi = e.target.value; renderVendors(); });
    document.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filter.view = btn.dataset.view;
        document.querySelectorAll('[data-view]').forEach(function (b) {
          b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        renderVendors();
        $('vendorsSection').scrollIntoView({ behavior: 'smooth' });
      });
    });
    $('exportCsv').addEventListener('click', function () {
      download('vendor-baa-registry.csv', L.toCSV(state.vendors));
      audit('export', '(' + state.vendors.length + ' vendors)', 'Vendor registry exported to CSV.');
      toast('CSV exported — store it somewhere secure; it lists your PHI vendors.');
      renderAudit(); save();
    });
    $('exportAudit').addEventListener('click', function () {
      download('vendor-baa-audit-trail.csv', L.auditToCSV(state.audit));
      toast('Audit trail exported.');
    });
    $('importFile').addEventListener('change', function (e) {
      if (e.target.files[0]) importFile(e.target.files[0]);
      e.target.value = '';
    });
    $('resetDemo').addEventListener('click', function () {
      if (!confirm('Replace current vendors with the fictional demo set? Export first if you need your data.')) return;
      state.vendors = L.demoVendors().map(function (v) { v.id = uid(); return v; });
      state.seededDemo = true;
      audit('seed', '(demo data)', 'Reset to fictional demo vendors.');
      toast('Demo data restored.'); render();
    });
    $('clearAll').addEventListener('click', function () {
      if (!confirm('Remove ALL vendors from this browser? Export a CSV first if you need them. The audit trail is kept.')) return;
      state.vendors = []; state.seededDemo = false;
      audit('clear', '(all vendors)', 'Registry cleared in this browser.');
      toast('Registry cleared.'); render();
    });
    render();
  });
})();
