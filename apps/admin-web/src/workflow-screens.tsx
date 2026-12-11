import { useCallback, useEffect, useState } from 'react';
import {
  api, WorkflowApplication, WorkflowAvailableActions, WorkflowConfig, WorkflowDetail, WorkflowOverview, WorkflowQueue,
} from './api';

interface ScreenProps {
  token: string;
  onAuthed: (token: string) => void;
}

const when = (value?: string) =>
  value ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const peso = (v: string | number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(Number(v));

const humanize = (value: string) =>
  value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Friendly names for the boolean flags the API returns in `actions`. */
const ACTION_LABELS: Record<string, string> = {
  submit: 'Submit for investigation',
  investigate: 'Record investigation',
  recommend: 'Record recommendation',
  managerDecision: 'Manager decision',
  finalDecision: 'Final approval',
  downPayment: 'Confirm down payment',
  release: 'Release unit',
  disburse: 'Disburse cash loan',
  recordPayment: 'Record payment',
};

function availableActionLabels(actions: WorkflowAvailableActions): string[] {
  const flags = actions as unknown as Record<string, boolean>;
  return Object.entries(ACTION_LABELS).filter(([key]) => flags[key] === true).map(([, label]) => label);
}

function hasActionForms(actions: WorkflowAvailableActions): boolean {
  const flags = actions as unknown as Record<string, boolean>;
  return Object.keys(ACTION_LABELS).some((key) => flags[key] === true);
}

function statusClass(status: string): string {
  if (['rejected', 'returned', 'overdue'].includes(status)) return 'pill-warn';
  if (['approved', 'released', 'active', 'paid'].includes(status)) return 'pill-good';
  return '';
}

function useApi<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  return api<T>(path, init, token);
}

export default function WorkflowScreens({ token }: ScreenProps) {
  const [overview, setOverview] = useState<WorkflowOverview | null>(null);
  const [apps, setApps] = useState<WorkflowApplication[]>([]);
  const [detail, setDetail] = useState<WorkflowDetail | null>(null);
  const [config, setConfig] = useState<WorkflowConfig | null>(null);
  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // create form state
  const [newKind, setNewKind] = useState<'cash' | 'item'>('cash');
  const [newBorrower, setNewBorrower] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newAmount, setNewAmount] = useState('20000');
  const [newMonths, setNewMonths] = useState('6');
  const [newPurpose, setNewPurpose] = useState('');
  const [newItemName, setNewItemName] = useState('Samsung 55-inch Smart TV');
  const [newItemPrice, setNewItemPrice] = useState('35000');
  // decision form state
  const [invDecision, setInvDecision] = useState<'verified' | 'flagged'>('verified');
  const [invComments, setInvComments] = useState('');
  const [recDecision, setRecDecision] = useState<'recommend' | 'decline'>('recommend');
  const [recComments, setRecComments] = useState('');
  const [recCapacity, setRecCapacity] = useState('');
  const [decAction, setDecAction] = useState<'approve' | 'endorse' | 'reject' | 'return'>('approve');
  const [decComments, setDecComments] = useState('');
  const [dpAmount, setDpAmount] = useState('');
  const [dpRef, setDpRef] = useState('');
  const [dpMethod, setDpMethod] = useState('gcash');
  const [relReceivedBy, setRelReceivedBy] = useState('');
  const [relNotes, setRelNotes] = useState('');
  const [disbMethod, setDisbMethod] = useState('gcash');
  const [disbDest, setDisbDest] = useState('GCash ···0000');
  const [payKind, setPayKind] = useState<'installment' | 'down_payment'>('installment');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payMethod, setPayMethod] = useState('gcash');

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Request failed');

  const refresh = useCallback(async () => {
    try {
      const [o, a, c] = await Promise.all([
        useApi<WorkflowOverview>('/api/v1/workflow/overview', token),
        useApi<WorkflowApplication[]>('/api/v1/workflow/applications', token),
        useApi<WorkflowConfig>('/api/v1/workflow/config', token).catch(() => null as WorkflowConfig | null),
      ]);
      setOverview(o);
      setApps(a);
      if (c) setConfig(c);
    } catch (err) {
      fail(err);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // A demo-user switch replaces the token: never keep another role's open detail.
  useEffect(() => {
    setDetail(null);
  }, [token]);

  async function loadDetail(id: string) {
    try {
      setDetail(await useApi<WorkflowDetail>(`/api/v1/workflow/applications/${id}`, token));
    } catch (err) {
      fail(err);
    }
  }

  async function act(path: string, body: unknown) {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      const res = await api<WorkflowDetail>(`/api/v1/workflow/applications/${detail.application.id}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      }, token);
      setDetail(res);
      await refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function createApplication() {
    setBusy(true);
    setError('');
    try {
      await api(`/api/v1/workflow/applications`, {
        method: 'POST',
        body: JSON.stringify({
          kind: newKind,
          borrowerName: newBorrower,
          borrowerMobile: newMobile || undefined,
          amountPeso: newKind === 'cash' ? Number(newAmount) : undefined,
          months: Number(newMonths),
          purpose: newPurpose || undefined,
          items: newKind === 'item'
            ? [{ name: newItemName, cashPricePeso: Number(newItemPrice) }]
            : undefined,
        }),
      }, token);
      setNewBorrower('');
      setNewMobile('');
      setNewAmount('20000');
      await refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const visibleApps = apps.filter((a) => {
    if (kindFilter && a.kind !== kindFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (q && ![a.reference, a.borrowerName, a.productName].some((v) => v.toLowerCase().includes(q))) return false;
    return true;
  });

  return (
    <div className="workflow-layout">
      {error ? <p className="error" role="alert">{error}</p> : null}
      <section className="card card-wide">
        <h2>Workflow overview (role dashboard)</h2>
        {!overview ? <p className="small">Loading…</p> : (
          <>
            <p className="small" style={{ marginBottom: 0 }}>Signed in as <strong>{overview.user.displayName}</strong> · {overview.user.roleLabel} · branch {overview.user.branchId}</p>
            <div className="stat-row">
              {[
                ['Pending for me', String(overview.summary.pendingForMe)],
                ['Visible applications', String(overview.summary.visibleApplications)],
                ['Active accounts', String(overview.summary.activeAccounts)],
                ['Overdue', String(overview.summary.overdueAccounts)],
                ['Portfolio', overview.summary.portfolioPeso],
              ].map(([label, value]) => (
                <div className="stat" key={label}>
                  <span className="stat-value">{value}</span>
                  <span className="stat-label">{label}</span>
                </div>
              ))}
            </div>
            {overview.queues.length === 0 ? <p className="small">No pending queues for your role.</p> : (
              <div className="queue-grid">
                {overview.queues.map((q: WorkflowQueue) => (
                  <div key={q.key} className="queue-card">
                    <h3>{q.label} ({q.items.length})</h3>
                    {q.items.length === 0 ? <p className="small">Nothing pending.</p> : q.items.map((app) => (
                      <button key={app.id} className="btn btn-ghost app-row" type="button" onClick={() => void loadDetail(app.id)}>
                        <span className="app-main">
                          <strong>{app.reference}</strong>
                          <span className="app-sub">{app.borrowerName} · {peso(app.amountPeso)}</span>
                        </span>
                        <span className={`pill ${statusClass(app.status)}`}>{app.statusLabel}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="card">
        <h2>Cash Loan Product (SAMPLE configuration)</h2>
        {!config ? <p className="small">Loading…</p> : (
          <dl className="kv">
            <div className="row"><dt>Product</dt><dd>{config.cashProduct.name}</dd></div>
            <div className="row"><dt>Amount range</dt><dd>{peso(config.cashProduct.minAmountPeso)} – {peso(config.cashProduct.maxAmountPeso)}</dd></div>
            <div className="row"><dt>Monthly rate (illustrative)</dt><dd>{config.cashProduct.monthlyRatePercent}%</dd></div>
            <div className="row"><dt>Terms</dt><dd>{config.cashProduct.termsMonths.join(', ')} months</dd></div>
            <div className="row"><dt>Processing fee</dt><dd>{peso(config.cashProduct.processingFeePeso)}</dd></div>
            <div className="row"><dt>Payment frequency</dt><dd>{config.cashProduct.paymentFrequency}</dd></div>
            <div className="row"><dt>Collateral</dt><dd>{config.cashProduct.collateral}</dd></div>
            <div className="row"><dt>Status</dt><dd>{config.cashProduct.status}</dd></div>
          </dl>
        )}
      </section>

      <section className="card">
        <h2>Appliance &amp; Gadget Financing (SAMPLE configuration)</h2>
        {!config ? <p className="small">Loading…</p> : (
          <dl className="kv">
            <div className="row"><dt>Category</dt><dd>{config.itemFinancing.category}</dd></div>
            <div className="row"><dt>Down payment</dt><dd>{config.itemFinancing.downPaymentPercent}%</dd></div>
            <div className="row"><dt>Terms</dt><dd>{config.itemFinancing.termsMonths.join(', ')} months</dd></div>
            <div className="row"><dt>Monthly rate (illustrative)</dt><dd>{config.itemFinancing.monthlyRatePercent}%</dd></div>
            <div className="row"><dt>Payment frequency</dt><dd>{config.itemFinancing.paymentFrequency}</dd></div>
            <div className="row"><dt>Max financed</dt><dd>{peso(config.itemFinancing.maxFinancedPeso)}</dd></div>
            <div className="row"><dt>Status</dt><dd>{config.itemFinancing.status}</dd></div>
          </dl>
        )}
      </section>

      <section className="card">
        <h2>Create workflow application (SAMPLE)</h2>
        <div className="field-grid">
          <label>Kind
            <select value={newKind} onChange={(e) => setNewKind(e.target.value as 'cash' | 'item')}>
              <option value="cash">Cash Loan</option>
              <option value="item">Appliance / Gadget Financing</option>
            </select>
          </label>
          <label>Borrower name <input value={newBorrower} onChange={(e) => setNewBorrower(e.target.value)} /></label>
          <label>Phone <input value={newMobile} onChange={(e) => setNewMobile(e.target.value)} /></label>
          {newKind === 'cash' ? (
            <label>Amount (₱, 5000–100000) <input type="number" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} /></label>
          ) : (
            <>
              <label>Item name <input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} /></label>
              <label>Cash price (₱) <input type="number" value={newItemPrice} onChange={(e) => setNewItemPrice(e.target.value)} /></label>
            </>
          )}
          <label>Term (3/6/9/12) <input type="number" value={newMonths} onChange={(e) => setNewMonths(e.target.value)} /></label>
          <label>Purpose <input value={newPurpose} onChange={(e) => setNewPurpose(e.target.value)} /></label>
        </div>
        {newKind === 'item' ? <p className="small">Down payment is computed from the configured percentage ({config?.itemFinancing.downPaymentPercent ?? '20'}%).</p> : null}
        <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void createApplication()}>Create draft</button>
      </section>

      <div className="workflow-main card-wide">
        <section className="card workflow-list-card">
          <h2>Workflow applications</h2>
          <div className="filter-bar">
            <input placeholder="Search reference, borrower, product" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
              <option value="">All kinds</option>
              <option value="cash">Cash loan</option>
              <option value="item">Item financing</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {[...new Set(apps.map((a) => a.status))].sort().map((status) => (
                <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <button className="btn btn-ghost" type="button" onClick={() => { setQuery(''); setKindFilter(''); setStatusFilter(''); }}>Clear filters</button>
          </div>
          <div className="workflow-list">
            {visibleApps.map((app) => (
              <button key={app.id} className="btn btn-ghost app-row" type="button" onClick={() => void loadDetail(app.id)}>
                <span className="app-main">
                  <strong>{app.reference}</strong>
                  <span className="app-sub">{app.borrowerName} · {peso(app.amountPeso)}</span>
                </span>
                <span className={`pill ${statusClass(app.status)}`}>{app.statusLabel}</span>
              </button>
            ))}
            {visibleApps.length === 0 ? <p className="small">No applications match the current filters.</p> : null}
          </div>
          <p className="small" style={{ margin: '.5rem 0 0' }}>{visibleApps.length} of {apps.length} applications shown.</p>
        </section>

        <section className="card workflow-detail-card">
          {!detail ? (
            <>
              <h2>Application detail</h2>
              <p className="small">Select an application from the list to review its details, stage actions and timeline.</p>
            </>
          ) : (
            <>
              <div className="detail-head">
                <div>
                  <h2>{detail.application.reference}</h2>
                  <p className="small">{detail.application.borrowerName} · {detail.application.productName}</p>
                </div>
                <span className={`pill ${statusClass(detail.application.status)}`}>{detail.application.statusLabel}</span>
              </div>

              <dl className="kv kv-wide">
                <div className="row"><dt>Borrower</dt><dd>{detail.application.borrowerName}</dd></div>
                <div className="row"><dt>Kind</dt><dd>{detail.application.kind === 'cash' ? 'Cash Loan' : 'Item Financing'}</dd></div>
                <div className="row"><dt>Product</dt><dd>{detail.application.productName}</dd></div>
                <div className="row"><dt>Amount</dt><dd>{peso(detail.application.amountPeso)}</dd></div>
                <div className="row"><dt>Term</dt><dd>{detail.application.months} months</dd></div>
                <div className="row"><dt>Monthly amortization</dt><dd>{peso(detail.application.monthlyAmortizationPeso)}</dd></div>
                <div className="row"><dt>Total payable</dt><dd>{peso(detail.application.totalPayablePeso)}</dd></div>
                <div className="row"><dt>Paid to date</dt><dd>{peso(detail.application.paidToDatePeso)}</dd></div>
                <div className="row"><dt>Balance</dt><dd>{peso(detail.application.balancePeso)}</dd></div>
                <div className="row"><dt>Down payment required</dt><dd>{peso(detail.application.downPaymentRequiredPeso)}</dd></div>
                <div className="row"><dt>Branch authority</dt><dd>{peso(detail.application.approval.managerLimitPeso)}</dd></div>
                <div className="row"><dt>Final authority</dt><dd>{peso(detail.application.approval.finalLimitPeso)}</dd></div>
                {detail.application.rejectionReason ? <div className="row"><dt>Rejection reason</dt><dd>{detail.application.rejectionReason}</dd></div> : null}
                {detail.application.returnReason ? <div className="row"><dt>Return reason</dt><dd>{detail.application.returnReason}</dd></div> : null}
              </dl>

              <h3>Stage actions</h3>
              <div className="action-chips">
                {availableActionLabels(detail.actions).map((label) => <span className="pill" key={label}>{label}</span>)}
                {detail.actions.managerMustEndorse ? <span className="pill pill-warn">Above branch authority: endorsement required</span> : null}
                {detail.actions.approvalComplete ? <span className="pill pill-good">Approval complete</span> : null}
                {detail.actions.downPaymentConfirmed ? <span className="pill pill-good">Down payment confirmed</span> : null}
                {availableActionLabels(detail.actions).length === 0 && !detail.actions.managerMustEndorse && !detail.actions.approvalComplete && !detail.actions.downPaymentConfirmed
                  ? <span className="small">No workflow actions available for you at this stage.</span>
                  : null}
              </div>

              {hasActionForms(detail.actions) ? (
                <div className="action-grid">
                  {detail.actions.submit ? (
                    <div className="action-block">
                      <h4>Submit application</h4>
                      <p className="small">Send the draft to credit investigation.</p>
                      <button className="btn btn-primary" type="button" onClick={() => void act('submit', {})}>Submit for investigation</button>
                    </div>
                  ) : null}
                  {detail.actions.investigate ? (
                    <div className="action-block">
                      <h4>Credit investigation</h4>
                      <label>Decision
                        <select value={invDecision} onChange={(e) => setInvDecision(e.target.value as 'verified' | 'flagged')}>
                          <option value="verified">Verified</option>
                          <option value="flagged">Flagged</option>
                        </select>
                      </label>
                      <label>Comments <input value={invComments} onChange={(e) => setInvComments(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('investigate', { decision: invDecision, comments: invComments })}>Record investigation</button>
                    </div>
                  ) : null}
                  {detail.actions.recommend ? (
                    <div className="action-block">
                      <h4>Evaluation</h4>
                      <label>Decision
                        <select value={recDecision} onChange={(e) => setRecDecision(e.target.value as 'recommend' | 'decline')}>
                          <option value="recommend">Recommend</option>
                          <option value="decline">Decline</option>
                        </select>
                      </label>
                      <label>Comments <input value={recComments} onChange={(e) => setRecComments(e.target.value)} /></label>
                      <label>Monthly capacity (₱) <input value={recCapacity} onChange={(e) => setRecCapacity(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('recommend', { decision: recDecision, comments: recComments, monthlyCapacityPeso: recCapacity || undefined })}>Record recommendation</button>
                    </div>
                  ) : null}
                  {detail.actions.managerDecision ? (
                    <div className="action-block">
                      <h4>Manager decision</h4>
                      <label>Action
                        <select value={decAction} onChange={(e) => setDecAction(e.target.value as typeof decAction)}>
                          <option value="approve">Approve (within branch authority)</option>
                          <option value="endorse">Endorse (above branch authority)</option>
                          <option value="reject">Reject</option>
                          <option value="return">Return for correction</option>
                        </select>
                      </label>
                      <label>Comments <input value={decComments} onChange={(e) => setDecComments(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('manager-decision', { action: decAction, comments: decComments })}>Decide at manager stage</button>
                    </div>
                  ) : null}
                  {detail.actions.finalDecision ? (
                    <div className="action-block">
                      <h4>Final approval</h4>
                      <label>Action
                        <select value={decAction} onChange={(e) => setDecAction(e.target.value as typeof decAction)}>
                          <option value="approve">Approve</option>
                          <option value="reject">Reject</option>
                          <option value="return">Return for correction</option>
                        </select>
                      </label>
                      <label>Comments <input value={decComments} onChange={(e) => setDecComments(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('final-decision', { action: decAction, comments: decComments })}>Decide at final stage</button>
                    </div>
                  ) : null}
                  {detail.actions.downPayment ? (
                    <div className="action-block">
                      <h4>Down payment</h4>
                      <label>Amount (₱) <input type="number" value={dpAmount} onChange={(e) => setDpAmount(e.target.value)} /></label>
                      <label>Reference <input value={dpRef} onChange={(e) => setDpRef(e.target.value)} /></label>
                      <label>Method
                        <select value={dpMethod} onChange={(e) => setDpMethod(e.target.value)}>
                          <option value="gcash">GCash</option>
                          <option value="maya">Maya</option>
                          <option value="bank">Bank</option>
                          <option value="cash">Cash</option>
                        </select>
                      </label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('down-payment', { amountPeso: Number(dpAmount), reference: dpRef, method: dpMethod })}>Confirm down payment</button>
                    </div>
                  ) : null}
                  {detail.actions.release ? (
                    <div className="action-block">
                      <h4>Release unit</h4>
                      <label>Received by <input value={relReceivedBy} onChange={(e) => setRelReceivedBy(e.target.value)} /></label>
                      <label>Notes <input value={relNotes} onChange={(e) => setRelNotes(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('release', { receivedBy: relReceivedBy, notes: relNotes })}>Release unit</button>
                    </div>
                  ) : null}
                  {detail.actions.disburse ? (
                    <div className="action-block">
                      <h4>Disbursement</h4>
                      <label>Method
                        <select value={disbMethod} onChange={(e) => setDisbMethod(e.target.value)}>
                          <option value="gcash">GCash</option>
                          <option value="maya">Maya</option>
                          <option value="bank">Bank</option>
                          <option value="cash">Cash</option>
                        </select>
                      </label>
                      <label>Destination <input value={disbDest} onChange={(e) => setDisbDest(e.target.value)} /></label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('disburse', { method: disbMethod, destination: disbDest })}>Disburse</button>
                    </div>
                  ) : null}
                  {detail.actions.recordPayment ? (
                    <div className="action-block">
                      <h4>Record payment</h4>
                      <label>Kind
                        <select value={payKind} onChange={(e) => setPayKind(e.target.value as typeof payKind)}>
                          <option value="installment">Installment</option>
                          <option value="down_payment">Down payment</option>
                        </select>
                      </label>
                      <label>Amount (₱) <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
                      <label>Reference <input value={payRef} onChange={(e) => setPayRef(e.target.value)} /></label>
                      <label>Method
                        <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                          <option value="gcash">GCash</option>
                          <option value="maya">Maya</option>
                          <option value="bank">Bank</option>
                          <option value="cash">Cash</option>
                        </select>
                      </label>
                      <button className="btn btn-primary" type="button" onClick={() => void act('payments', { kind: payKind, amountPeso: Number(payAmount), reference: payRef, method: payMethod })}>Record payment</button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <h3>Timeline</h3>
              <ul className="timeline">
                {detail.timeline.map((t) => (
                  <li key={t.id} className="timeline-item">
                    <div className="timeline-head">
                      <strong>{humanize(t.action)}</strong>
                      <span className="timeline-time">{when(t.createdAt)}</span>
                    </div>
                    <p className="timeline-meta">
                      {t.actorLabel}{t.actorRole ? ` · ${humanize(t.actorRole)}` : ''} · {humanize(t.stage)} stage
                      {t.level ? ` · ${t.level} authority` : ''}{t.authorityLimitPeso ? ` (limit ${peso(t.authorityLimitPeso)})` : ''}
                    </p>
                    {t.comments ? <p className="timeline-comment">{t.comments}</p> : null}
                  </li>
                ))}
                {detail.timeline.length === 0 ? <li className="small">No actions recorded.</li> : null}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
