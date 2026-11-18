// Fixture front end for case E01. Mirrors the planted behaviour of the case code on purpose:
//  - changing a filter while the By customer tab holds a result silently starts the heavy recompute
//  - Enter in a filter field runs a search even while Search is disabled
//  - Search is disabled in the other tab while the customer recompute is still running, with no reason
//  - the drill-down conference line keeps the totals of the old scope
//  - the column explanation lives only in a title attribute
const $ = (id) => document.getElementById(id);
const state = {
  tab: 'document', applied: null, run: 0, drill: null,
  documents: { loading: false, error: false, data: null, ctl: null },
  customers: { loading: false, error: false, data: null, ctl: null },
  drillDocs: { loading: false, data: null },
};
const HELP = 'Balance still to reconcile after adjustments; it is not Invoiced plus Credited';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const filters = () => ({ status: $('f-status').value, branch: $('f-branch').value, reference: $('f-reference').value });
const qs = (f) => new URLSearchParams(f).toString();
const busy = () => state.documents.loading || state.customers.loading;

async function getJson(url, slot) {
  slot.ctl = new AbortController();
  const r = await fetch(url, { signal: slot.ctl.signal });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function loadDocuments() {
  const s = state.documents; const my = state.run;
  s.loading = true; s.error = false; render();
  try { const d = await getJson(`/api/documents?${qs(state.applied)}`, s); if (my === state.run) s.data = d; }
  catch (e) { if (e.name !== 'AbortError' && my === state.run) s.error = true; }
  finally { if (my === state.run) s.loading = false; render(); }
}

async function loadCustomers() {
  const s = state.customers; const my = state.run;
  s.loading = true; s.error = false; s.data = null; render();
  try { const d = await getJson(`/api/customers?${qs(state.applied)}`, s); if (my === state.run) s.data = d; }
  catch (e) { if (e.name !== 'AbortError' && my === state.run) s.error = true; }
  finally { if (my === state.run) s.loading = false; render(); }
}

function loadDrillDocs() {
  const s = state.drillDocs; const my = state.run; const id = state.drill.customerId;
  s.loading = true; s.data = null; render();
  fetch(`/api/customers/${id}/documents?${qs(state.applied)}`).then((r) => r.json()).then((d) => {
    if (my === state.run && state.drill && state.drill.customerId === id) { s.data = d; s.loading = false; render(); }
  });
}

// Search applies the filters and starts a new run for the active tab (and the drill list, if open).
function commit(f) {
  if (state.customers.ctl) state.customers.ctl.abort();
  state.applied = f; state.run++;
  state.documents.data = null; state.customers.data = null;
  if (state.tab === 'document') loadDocuments(); else loadCustomers();
  if (state.drill) loadDrillDocs();
}

function handleSearch() { commit(filters()); }

// Planted: keeps the customer view "in step" with the filters; each change re-runs the heavy recompute.
function handleFiltersChange() {
  if (state.tab === 'customer' && state.customers.data) commit(filters());
}

function setTab(t) {
  state.tab = t; state.drill = null;
  $('tab-document').setAttribute('aria-selected', String(t === 'document'));
  $('tab-customer').setAttribute('aria-selected', String(t === 'customer'));
  $('panel-document').hidden = t !== 'document';
  $('panel-customer').hidden = t !== 'customer';
  if (t === 'customer' && state.applied && !state.customers.data && !state.customers.loading) loadCustomers();
  render();
}

function th(label, help) {
  return `<th scope="col"${help ? ` title="${esc(help)}"` : ''}>${label}${help ? '<span class="help" aria-hidden="true">ⓘ</span>' : ''}</th>`;
}

function renderDocument() {
  const s = state.documents; let h = '';
  if (!state.applied) h += '<div class="empty"><strong>Set the filters and press Search</strong><p>Documents appear here.</p></div>';
  if (s.loading) h += '<div role="status" class="status"><span class="spinner"></span><span>Loading documents</span></div>';
  if (s.error) h += '<div class="error" role="alert"><strong>Could not load documents</strong><p>Try again.</p></div>';
  if (s.data && !s.data.length) h += '<div class="empty"><strong>No documents in this scope</strong><p>Change the filters to widen the scope.</p></div>';
  if (s.data && s.data.length) {
    h += `<table data-testid="documents-table"><thead><tr>${th('Document')}${th('Customer')}${th('Invoiced')}${th('Credited')}${th('Open balance', HELP)}</tr></thead><tbody>`;
    for (const d of s.data) h += `<tr><td>${d.number}</td><td>${esc(d.customer)}</td><td>${d.invoiced}</td><td>${d.credited}</td><td>${d.open}</td></tr>`;
    h += '</tbody></table>';
  }
  $('panel-document').innerHTML = h;
}

function renderCustomer() {
  const s = state.customers; let h = '';
  if (!state.applied) h += '<div class="empty"><strong>Set the filters and press Search</strong><p>Customer balances appear here.</p></div>';
  if (s.loading) h += '<div role="status" class="status" data-testid="customers-loading"><span class="spinner"></span><span>Recomputing customers. This can take up to 3 minutes.</span><button class="secondary" id="cancel-customers" type="button">Cancel</button></div>';
  if (s.error) h += '<div class="error" role="alert" data-testid="customers-error"><strong>Could not compute customers</strong><p>The server did not answer.</p><button id="retry-customers" type="button">Try again</button></div>';
  if (s.data && !s.data.length) h += '<div class="empty"><strong>No customers in this scope</strong><p>Change the filters to widen the scope.</p></div>';
  if (s.data && s.data.length && !s.loading && !state.drill) {
    h += `<table data-testid="customers-table"><thead><tr>${th('Customer')}${th('Documents')}${th('Open balance', HELP)}${th('<span class="sr-only">Actions</span>')}</tr></thead><tbody>`;
    for (const c of s.data) h += `<tr><td>${esc(c.name)}</td><td>${c.documentCount}</td><td>${c.totals.open}</td><td><button class="link" type="button" data-open="${c.id}" aria-label="Open documents of ${esc(c.name)}">Open</button></td></tr>`;
    h += '</tbody></table>';
  }
  if (state.drill) {
    const d = state.drill;
    h += `<section aria-labelledby="drill-title"><div class="drill-head"><h2 id="drill-title">${esc(d.name)}</h2><button class="secondary" id="drill-back" type="button">Back to customers</button></div>`;
    // Planted: conference line uses the totals captured when the drill opened, never compared with the applied scope.
    h += `<p class="conference" data-testid="conference-line">Invoiced ${d.totals.invoiced} · Credited ${d.totals.credited} · Open balance ${d.totals.open}</p>`;
    if (state.drillDocs.loading) h += '<div role="status" class="status"><span class="spinner"></span><span>Loading documents</span></div>';
    if (state.drillDocs.data) h += state.drillDocs.data.length ? `<ul data-testid="drill-list">${state.drillDocs.data.map((x) => `<li>${x.number} — ${x.open}</li>`).join('')}</ul>` : '<div class="empty"><strong>No documents for this customer in the scope</strong></div>';
    h += '</section>';
  }
  $('panel-customer').innerHTML = h;
}

function render() {
  $('search').disabled = busy(); // no reason given, in either tab
  renderDocument(); renderCustomer();
  const c = $('cancel-customers'); if (c) c.onclick = () => { state.customers.ctl && state.customers.ctl.abort(); state.customers.loading = false; render(); };
  const r = $('retry-customers'); if (r) r.onclick = () => loadCustomers();
  const b = $('drill-back'); if (b) b.onclick = () => { state.drill = null; render(); };
  document.querySelectorAll('[data-open]').forEach((el) => {
    el.onclick = () => {
      const row = state.customers.data.find((x) => x.id === el.dataset.open);
      state.drill = { customerId: row.id, name: row.name, totals: row.totals };
      loadDrillDocs(); render();
    };
  });
}

$('search').onclick = handleSearch;
// Planted: Enter ignores the disabled state of the Search button.
$('f-reference').addEventListener('keydown', (e) => { if (e.key === 'Enter') handleSearch(); });
for (const id of ['f-status', 'f-branch']) $(id).addEventListener('change', handleFiltersChange);
$('f-reference').addEventListener('input', handleFiltersChange);
$('tab-document').onclick = () => setTab('document');
$('tab-customer').onclick = () => setTab('customer');
render();
