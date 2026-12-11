import { useCallback, useEffect, useState } from 'react';
import { api, downloadCsv } from './api';

interface ScreenProps {
  token: string;
}

const peso = (v: string | number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(Number(v));
const when = (value?: string | Date) =>
  value ? new Date(value).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const day = (value?: string | Date) =>
  value ? new Date(value).toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const humanize = (value: string) => value.replace(/[_-]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

function pillClass(status: string): string {
  const s = status.toLowerCase();
  if (/(reject|return|overdue|escalat|failed|reverse)/.test(s)) return 'pill-warn';
  if (/(verif|approv|paid|active|released|resolv|complet|confirm|posted|success)/.test(s)) return 'pill-good';
  return '';
}

function Pills({ value }: { value: string }) {
  return <span className={`pill ${pillClass(value)}`}>{humanize(value)}</span>;
}

interface EntityOption {
  id: string;
  legalName: string;
}

function useEntities(token: string) {
  const [entities, setEntities] = useState<EntityOption[]>([]);
  useEffect(() => {
    void api<EntityOption[]>('/api/v1/entities', undefined, token).then(setEntities).catch(() => setEntities([]));
  }, [token]);
  return entities;
}

function Filters({
  entities, entityId, setEntityId, from, setFrom, to, setTo, onApply, extra,
}: {
  entities: EntityOption[];
  entityId: string; setEntityId: (v: string) => void;
  from: string; setFrom: (v: string) => void;
  to: string; setTo: (v: string) => void;
  onApply: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="filter-bar">
      <label>Entity
        <select value={entityId} onChange={(e) => setEntityId(e.target.value)}>
          <option value="">All entities in scope</option>
          {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.legalName}</option>)}
        </select>
      </label>
      <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      {extra}
      <button className="btn btn-primary" type="button" onClick={onApply}>Apply</button>
    </div>
  );
}

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

// ---------------- Dashboard ----------------

interface DashboardData {
  generatedAt: string;
  sample: boolean;
  entities: Array<{ id: string; name: string }>;
  kpis: Record<string, number | string>;
  charts: {
    monthlyApplications: Array<{ label: string; value: number }>;
    monthlyCollections: Array<{ label: string; value: string }>;
    portfolioByProduct: Array<{ label: string; value: string }>;
    cashVsInstallment: Array<{ label: string; value: number }>;
    statusDistribution: Array<{ label: string; value: number }>;
    overdueVsCurrent: Array<{ label: string; value: number }>;
  };
  pendingTasks: Array<{ key: string; label: string; count: number }>;
  recent: Array<{ id: string; at: string; actor: string; action: string; reference: string; comments?: string }>;
}

const KPI_LABELS: Array<[string, string, boolean]> = [
  ['totalBorrowers', 'Total borrowers', false],
  ['totalApplications', 'Total applications', false],
  ['pendingApplications', 'Pending applications', false],
  ['approvedApplications', 'Approved applications', false],
  ['activeLoans', 'Active loans', false],
  ['totalLoanPortfolioPeso', 'Loan portfolio', true],
  ['totalDisbursedPeso', 'Total disbursed', true],
  ['totalCollectionsPeso', 'Total collections', true],
  ['overdueAccounts', 'Overdue accounts', false],
  ['pendingApprovals', 'Pending approvals', false],
];

function Bars({ title, rows, money }: { title: string; rows: Array<{ label: string; value: number | string }>; money?: boolean }) {
  const max = Math.max(...rows.map((row) => Number(row.value)), 1);
  return (
    <div className="chart-card">
      <h3>{title}</h3>
      {rows.length === 0 ? <p className="small">No data for the current filters.</p> : rows.map((row) => (
        <div className="bar-row" key={row.label}>
          <span className="bar-label" title={row.label}>{row.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${Math.max((Number(row.value) / max) * 100, 2)}%` }} /></span>
          <span className="bar-value">{money ? peso(row.value) : row.value}</span>
        </div>
      ))}
    </div>
  );
}

export function DashboardScreen({ token }: ScreenProps) {
  const entities = useEntities(token);
  const [entityId, setEntityId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api<DashboardData>(`/api/v1/demo/dashboard${query({ entityId, from, to })}`, undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token, entityId, from, to]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="stack">
      {error ? <p className="error" role="alert">{error}</p> : null}
      <section className="card">
        <h2>Management dashboard <span className="tag">SAMPLE</span></h2>
        <Filters entities={entities} entityId={entityId} setEntityId={setEntityId} from={from} setFrom={setFrom} to={to} setTo={setTo} onApply={() => void load()} />
        {!data ? <p className="small">Loading…</p> : (
          <>
            <div className="kpi-grid">
              {KPI_LABELS.map(([key, label, money]) => (
                <div className="kpi" key={key}>
                  <span className="kpi-value">{money ? peso(data.kpis[key]) : data.kpis[key]}</span>
                  <span className="kpi-label">{label}</span>
                </div>
              ))}
            </div>
            <div className="chart-grid">
              <Bars title="Monthly loan applications" rows={data.charts.monthlyApplications} />
              <Bars title="Loan portfolio by product" rows={data.charts.portfolioByProduct} money />
              <Bars title="Cash loans vs installment financing" rows={data.charts.cashVsInstallment} />
              <Bars title="Monthly collections" rows={data.charts.monthlyCollections} money />
              <Bars title="Application status distribution" rows={data.charts.statusDistribution} />
              <Bars title="Overdue vs current accounts" rows={data.charts.overdueVsCurrent} />
            </div>
          </>
        )}
      </section>
      {data ? (
        <div className="workflow-main card-wide">
          <section className="card">
            <h2>Pending tasks</h2>
            {data.pendingTasks.length === 0 ? <p className="small">No pending tasks for your role.</p> : (
              <ul className="role-list">
                {data.pendingTasks.map((task) => (
                  <li key={task.key}><span className="role-code">{task.label}</span><span className="role-meta">{task.count}</span></li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <h2>Recent activities</h2>
            {data.recent.length === 0 ? <p className="small">No recent activity.</p> : (
              <ul className="timeline">
                {data.recent.map((row) => (
                  <li key={row.id} className="timeline-item">
                    <div className="timeline-head"><strong>{humanize(row.action)}</strong><span className="timeline-time">{when(row.at)}</span></div>
                    <p className="timeline-meta">{row.actor} · {row.reference}</p>
                    {row.comments ? <p className="timeline-comment">{row.comments}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}

// ---------------- KYC ----------------

interface KycRow {
  id: string; borrowerName: string; docType: string; fileName: string; status: string;
  remarks?: string; reviewedBy?: string | null; reviewedAt?: string; expiresAt?: string; submittedAt: string;
}

export function KycScreen({ token }: ScreenProps) {
  const entities = useEntities(token);
  const [entityId, setEntityId] = useState('');
  const [rows, setRows] = useState<KycRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [queryText, setQueryText] = useState('');
  const [reason, setReason] = useState('Document is unreadable or incomplete (SAMPLE).');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setRows(await api<KycRow[]>(`/api/v1/demo/kyc${query({ entityId })}`, undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token, entityId]);
  useEffect(() => { void load(); }, [load]);

  async function review(id: string, decision: 'verify' | 'reject') {
    setError('');
    try {
      await api(`/api/v1/identity/documents/${id}/review`, { method: 'POST', body: JSON.stringify({ decision, reason: decision === 'reject' ? reason : undefined }) }, token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }
  async function resubmit(id: string) {
    setError('');
    try {
      await api(`/api/v1/demo/kyc/${id}/resubmit`, { method: 'POST', body: '{}' }, token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const visible = rows.filter((row) => {
    if (statusFilter && row.status !== statusFilter) return false;
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return [row.borrowerName, row.docType, row.fileName].some((value) => value.toLowerCase().includes(q));
  });

  return (
    <section className="card">
      <h2>KYC documents <span className="tag">SAMPLE</span></h2>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="filter-bar">
        <label>Entity
          <select value={entityId} onChange={(e) => setEntityId(e.target.value)}>
            <option value="">All in scope</option>
            {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.legalName}</option>)}
          </select>
        </label>
        <label>Status
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        <label>Search <input placeholder="Borrower, document type or file" value={queryText} onChange={(e) => setQueryText(e.target.value)} /></label>
        <label>Rejection reason <input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Borrower</th><th>Document</th><th>Submitted</th><th>Status</th><th>Verified by</th><th>Remarks</th><th>Expires</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                <td>{row.borrowerName}</td>
                <td><strong>{humanize(row.docType)}</strong><br /><span className="small">{row.fileName}</span></td>
                <td>{day(row.submittedAt)}</td>
                <td><Pills value={row.status} /></td>
                <td>{row.reviewedBy ?? '—'}{row.reviewedAt ? <><br /><span className="small">{day(row.reviewedAt)}</span></> : null}</td>
                <td className="small">{row.remarks ?? '—'}</td>
                <td>{row.expiresAt ? day(row.expiresAt) : '—'}</td>
                <td>
                  <span className="row-actions">
                    {row.status === 'pending' ? (
                      <>
                        <button className="btn btn-primary btn-sm" type="button" onClick={() => void review(row.id, 'verify')}>Verify</button>
                        <button className="btn btn-ghost btn-sm" type="button" onClick={() => void review(row.id, 'reject')}>Reject</button>
                      </>
                    ) : null}
                    {row.status === 'rejected' ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => void resubmit(row.id)}>Resubmit</button> : null}
                    {row.status === 'verified' ? <span className="small">Complete</span> : null}
                  </span>
                </td>
              </tr>
            ))}
            {visible.length === 0 ? <tr><td colSpan={8} className="small">No documents match.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="small">Documents are clearly labeled fictional SAMPLE previews; verify/reject is enforced by the backend and recorded in the audit trail. A rejected document can be resubmitted as a replacement.</p>
    </section>
  );
}

// ---------------- Loans ----------------

interface LoanRow {
  id: string; reference: string; borrowerName: string; productName: string; kind: string;
  amountPeso: string; months: number; status: string; statusLabel: string;
  monthlyAmortizationPeso: string; totalPayablePeso: string; paidToDatePeso: string; balancePeso: string;
  nextDueDate?: string; schedule: Array<{ index: number; dueDate: string; principalDue: string; interestDue: string; totalDue: string; paidPeso: string; balancePeso: string; status: string }>;
}

export function LoansScreen({ token }: ScreenProps) {
  const entities = useEntities(token);
  const [entityId, setEntityId] = useState('');
  const [rows, setRows] = useState<LoanRow[]>([]);
  const [selected, setSelected] = useState<LoanRow | null>(null);
  const [queryText, setQueryText] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setRows(await api<LoanRow[]>(`/api/v1/demo/loans${query({ entityId })}`, undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token, entityId]);
  useEffect(() => { void load(); }, [load]);

  const visible = rows.filter((row) => {
    const q = queryText.trim().toLowerCase();
    return !q || [row.reference, row.borrowerName, row.productName].some((value) => value.toLowerCase().includes(q));
  });

  return (
    <div className="stack card-wide">
      {error ? <p className="error" role="alert">{error}</p> : null}
      <section className="card">
        <h2>Loan accounts <span className="tag">SAMPLE</span></h2>
        <div className="filter-bar">
          <label>Entity
            <select value={entityId} onChange={(e) => setEntityId(e.target.value)}>
              <option value="">All in scope</option>
              {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.legalName}</option>)}
            </select>
          </label>
          <label>Search <input placeholder="Account, borrower or product" value={queryText} onChange={(e) => setQueryText(e.target.value)} /></label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Account</th><th>Borrower</th><th>Product</th><th>Principal</th><th>Term</th><th>Amortization</th><th>Outstanding</th><th>Next due</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.reference}</strong><br /><span className="small">{row.kind === 'cash' ? 'Cash loan' : 'Installment'}</span></td>
                  <td>{row.borrowerName}</td>
                  <td>{row.productName}</td>
                  <td>{peso(row.amountPeso)}</td>
                  <td>{row.months} mo</td>
                  <td>{peso(row.monthlyAmortizationPeso)}</td>
                  <td><strong>{peso(row.balancePeso)}</strong><br /><span className="small">paid {peso(row.paidToDatePeso)}</span></td>
                  <td>{row.nextDueDate ? day(row.nextDueDate) : 'Fully paid'}</td>
                  <td><Pills value={row.statusLabel} /></td>
                  <td><button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelected(selected?.id === row.id ? null : row)}>{selected?.id === row.id ? 'Hide' : 'View'}</button></td>
                </tr>
              ))}
              {visible.length === 0 ? <tr><td colSpan={10} className="small">No loan accounts match.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
      {selected ? (
        <section className="card">
          <h2>Repayment schedule · {selected.reference}</h2>
          <dl className="kv kv-wide">
            <div className="row"><dt>Borrower</dt><dd>{selected.borrowerName}</dd></div>
            <div className="row"><dt>Product</dt><dd>{selected.productName}</dd></div>
            <div className="row"><dt>Principal</dt><dd>{peso(selected.amountPeso)}</dd></div>
            <div className="row"><dt>Interest rate</dt><dd>2% monthly (illustrative)</dd></div>
            <div className="row"><dt>Term</dt><dd>{selected.months} months</dd></div>
            <div className="row"><dt>Monthly amortization</dt><dd>{peso(selected.monthlyAmortizationPeso)}</dd></div>
            <div className="row"><dt>Total payable</dt><dd>{peso(selected.totalPayablePeso)}</dd></div>
            <div className="row"><dt>Outstanding balance</dt><dd>{peso(selected.balancePeso)}</dd></div>
            <div className="row"><dt>Next due date</dt><dd>{selected.nextDueDate ? day(selected.nextDueDate) : 'Fully paid'}</dd></div>
            <div className="row"><dt>Status</dt><dd>{selected.statusLabel}</dd></div>
          </dl>
          <div className="table-wrap" style={{ marginTop: '.75rem' }}>
            <table>
              <thead><tr><th>#</th><th>Due date</th><th>Principal</th><th>Interest</th><th>Total due</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {selected.schedule.map((row) => (
                  <tr key={row.index}>
                    <td>{row.index}</td><td>{row.dueDate}</td><td>{peso(row.principalDue)}</td><td>{peso(row.interestDue)}</td>
                    <td>{peso(row.totalDue)}</td><td>{peso(row.paidPeso)}</td><td>{peso(row.balancePeso)}</td>
                    <td><Pills value={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

// ---------------- Payments ----------------

interface PaymentRow {
  id: string; applicationId: string; reference: string; borrowerName: string; receiptNo: string;
  paymentReference: string; kind: string; amountPeso: string; method: string; status: string;
  recordedBy: string; paidAt: string; reversedBy?: string | null; reversalReason?: string | null;
}

export function PaymentsScreen({ token }: ScreenProps) {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [queryText, setQueryText] = useState('');
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<PaymentRow | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await api<PaymentRow[]>('/api/v1/demo/payments', undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  async function reverse(row: PaymentRow) {
    const reason = window.prompt(`Reason for reversing ${row.receiptNo} (${peso(row.amountPeso)})?`);
    if (!reason) return;
    setError('');
    try {
      await api(`/api/v1/workflow/applications/${row.applicationId}/payments/${row.id}/reverse`, { method: 'POST', body: JSON.stringify({ reason }) }, token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const visible = rows.filter((row) => {
    const q = queryText.trim().toLowerCase();
    return !q || [row.receiptNo, row.paymentReference, row.borrowerName, row.reference].some((value) => value.toLowerCase().includes(q));
  });

  return (
    <div className="stack card-wide">
      {error ? <p className="error" role="alert">{error}</p> : null}
      <section className="card">
        <h2>Payment transactions <span className="tag">SAMPLE</span></h2>
        <div className="filter-bar">
          <label>Search <input placeholder="Receipt, reference, borrower or loan" value={queryText} onChange={(e) => setQueryText(e.target.value)} /></label>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Receipt</th><th>Loan</th><th>Borrower</th><th>Amount</th><th>Method</th><th>Status</th><th>Recorded by</th><th>Paid at</th><th>Actions</th></tr></thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.receiptNo}</strong><br /><span className="small">{row.paymentReference}</span></td>
                  <td>{row.reference}</td>
                  <td>{row.borrowerName}</td>
                  <td>{peso(row.amountPeso)}</td>
                  <td>{humanize(row.method)}</td>
                  <td><Pills value={row.status} /></td>
                  <td>{row.recordedBy}</td>
                  <td>{when(row.paidAt)}</td>
                  <td>
                    <span className="row-actions">
                      <button className="btn btn-ghost btn-sm" type="button" onClick={() => setReceipt(row)}>Receipt</button>
                      {row.status === 'posted' ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => void reverse(row)}>Reverse</button> : null}
                    </span>
                  </td>
                </tr>
              ))}
              {visible.length === 0 ? <tr><td colSpan={9} className="small">No payments recorded.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <p className="small">Duplicate references are blocked by the backend. A reversal needs an authorized user, a reason, and is written to the audit trail.</p>
      </section>
      {receipt ? (
        <section className="card" style={{ maxWidth: 520 }}>
          <h2>Demo payment receipt</h2>
          <p className="small">SIMULATED RECEIPT · NOT A REAL FINANCIAL DOCUMENT</p>
          <dl className="kv">
            <div className="row"><dt>Receipt no.</dt><dd>{receipt.receiptNo}</dd></div>
            <div className="row"><dt>Payment reference</dt><dd>{receipt.paymentReference}</dd></div>
            <div className="row"><dt>Loan / application</dt><dd>{receipt.reference}</dd></div>
            <div className="row"><dt>Borrower</dt><dd>{receipt.borrowerName}</dd></div>
            <div className="row"><dt>Amount received</dt><dd>{peso(receipt.amountPeso)}</dd></div>
            <div className="row"><dt>Payment method</dt><dd>{humanize(receipt.method)}</dd></div>
            <div className="row"><dt>Received by</dt><dd>{receipt.recordedBy}</dd></div>
            <div className="row"><dt>Date</dt><dd>{when(receipt.paidAt)}</dd></div>
            <div className="row"><dt>Status</dt><dd>{humanize(receipt.status)}</dd></div>
          </dl>
          <div style={{ marginTop: '.75rem', display: 'flex', gap: '.5rem' }}>
            <button className="btn btn-primary" type="button" onClick={() => window.print()}>Print</button>
            <button className="btn btn-ghost" type="button" onClick={() => setReceipt(null)}>Close</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

// ---------------- Collections ----------------

interface CollectionAccount {
  applicationId: string; reference: string; borrowerName: string; kind: string; productName: string;
  balancePeso: string; nextDueDate?: string | null; status: string; statusLabel: string; collectionStatus: string;
  assignedCollector: string; promiseToPayDate?: string | null; promiseAmountPeso?: string | null;
  activities: Array<{ id: string; channel: string; outcome: string; promiseDate?: string; promiseAmountPeso?: string; escalated?: boolean; actorLabel: string; createdAt: string }>;
}

interface CollectionsData {
  indicators: Record<string, number | string>;
  accounts: CollectionAccount[];
}

export function CollectionsScreen({ token }: ScreenProps) {
  const [data, setData] = useState<CollectionsData | null>(null);
  const [selected, setSelected] = useState<string>('');
  const [channel, setChannel] = useState('call');
  const [outcome, setOutcome] = useState('Borrower promised to pay (SAMPLE).');
  const [promiseDate, setPromiseDate] = useState('');
  const [promiseAmount, setPromiseAmount] = useState('');
  const [escalate, setEscalate] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<CollectionsData>('/api/v1/demo/collections', undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  async function logActivity() {
    const account = data?.accounts.find((row) => row.applicationId === selected);
    if (!account) return;
    setError('');
    try {
      await api(`/api/v1/workflow/applications/${account.applicationId}/collection-activities`, {
        method: 'POST',
        body: JSON.stringify({ channel, outcome, promiseDate: promiseDate || undefined, promiseAmountPeso: promiseAmount || undefined, escalate }),
      }, token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  const indicators = data?.indicators ?? {};
  const account = data?.accounts.find((row) => row.applicationId === selected);
  return (
    <div className="stack card-wide">
      {error ? <p className="error" role="alert">{error}</p> : null}
      <section className="card">
        <h2>Collections <span className="tag">SAMPLE</span></h2>
        {!data ? <p className="small">Loading…</p> : (
          <div className="kpi-grid">
            {[
              ['totalAccountsDue', 'Accounts with balance'],
              ['dueToday', 'Due today'],
              ['upcomingPayments', 'Upcoming'],
              ['overdueAccounts', 'Overdue'],
              ['totalOutstandingPeso', 'Outstanding collections'],
              ['collectedThisMonthPeso', 'Collected this month'],
              ['collectionEfficiencyPercent', 'Collection efficiency (%)'],
            ].map(([key, label]) => (
              <div className="kpi" key={key}>
                <span className="kpi-value">{key.endsWith('Peso') ? peso(indicators[key]) : indicators[key]}</span>
                <span className="kpi-label">{label}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <div className="workflow-main card-wide">
        <section className="card">
          <h2>Accounts for collection</h2>
          {!data ? <p className="small">Loading…</p> : (
            <div className="workflow-list">
              {data.accounts.map((row) => (
                <button key={row.applicationId} type="button" className={`btn btn-ghost app-row ${selected === row.applicationId ? 'btn-primary' : ''}`} onClick={() => setSelected(row.applicationId)}>
                  <span className="app-main">
                    <strong>{row.reference} · {row.borrowerName}</strong>
                    <span className="app-sub">{peso(row.balancePeso)} balance · next due {row.nextDueDate ? day(row.nextDueDate) : '—'}</span>
                  </span>
                  <Pills value={row.collectionStatus} />
                </button>
              ))}
              {data.accounts.length === 0 ? <p className="small">No accounts in collection scope.</p> : null}
            </div>
          )}
        </section>
        <section className="card">
          <h2>Collection follow-up</h2>
          {!account ? <p className="small">Select an account to review its collection history and log an attempt.</p> : (
            <>
              <dl className="kv kv-wide">
                <div className="row"><dt>Borrower</dt><dd>{account.borrowerName}</dd></div>
                <div className="row"><dt>Product</dt><dd>{account.productName}</dd></div>
                <div className="row"><dt>Outstanding</dt><dd>{peso(account.balancePeso)}</dd></div>
                <div className="row"><dt>Next due</dt><dd>{account.nextDueDate ? day(account.nextDueDate) : '—'}</dd></div>
                <div className="row"><dt>Collection status</dt><dd><Pills value={account.collectionStatus} /></dd></div>
                <div className="row"><dt>Assigned collector</dt><dd>{account.assignedCollector}</dd></div>
                <div className="row"><dt>Promise to pay</dt><dd>{account.promiseToPayDate ? `${day(account.promiseToPayDate)} · ${peso(account.promiseAmountPeso ?? 0)}` : 'None'}</dd></div>
              </dl>
              <h3>Log collection attempt</h3>
              <div className="field-grid">
                <label>Channel
                  <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                    <option value="call">Call</option><option value="sms">SMS</option><option value="email">Email</option>
                    <option value="push">Push</option><option value="visit">Field visit</option>
                  </select>
                </label>
                <label>Outcome <input value={outcome} onChange={(e) => setOutcome(e.target.value)} /></label>
                <label>Promise date <input type="date" value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} /></label>
                <label>Promise amount (₱) <input inputMode="decimal" value={promiseAmount} onChange={(e) => setPromiseAmount(e.target.value)} /></label>
                <label className="checkbox-label"><input type="checkbox" checked={escalate} onChange={(e) => setEscalate(e.target.checked)} /> Escalate account</label>
              </div>
              <button className="btn btn-primary" type="button" onClick={() => void logActivity()}>Record activity</button>
              <h3>Contact activity timeline</h3>
              <ul className="timeline">
                {account.activities.map((activity) => (
                  <li key={activity.id} className="timeline-item">
                    <div className="timeline-head"><strong>{humanize(activity.channel)}{activity.escalated ? ' · escalated' : ''}</strong><span className="timeline-time">{when(activity.createdAt)}</span></div>
                    <p className="timeline-meta">{activity.actorLabel}</p>
                    <p className="timeline-comment">{activity.outcome}{activity.promiseDate ? ` · Promise ${day(activity.promiseDate)} ${activity.promiseAmountPeso ? `(${peso(activity.promiseAmountPeso)})` : ''}` : ''}</p>
                  </li>
                ))}
                {account.activities.length === 0 ? <li className="small">No activities recorded yet.</li> : null}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------- Reports ----------------

interface ReportCatalogRow { key: string; title: string; group: string }
interface ReportData {
  key: string; title: string; group: string; generatedAt: string; sample: boolean;
  filters?: Record<string, string | null>;
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, string | number>>;
  rowCount: number;
}

export function ReportsScreen({ token }: ScreenProps) {
  const entities = useEntities(token);
  const [catalog, setCatalog] = useState<ReportCatalogRow[]>([]);
  const [selectedKey, setSelectedKey] = useState('loan-application-summary');
  const [entityId, setEntityId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void api<ReportCatalogRow[]>('/api/v1/demo/reports', undefined, token).then(setCatalog).catch(() => setCatalog([]));
  }, [token]);

  const load = useCallback(async () => {
    setError('');
    try {
      setReport(await api<ReportData>(`/api/v1/demo/reports/${selectedKey}${query({ entityId, from, to, status, q })}`, undefined, token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token, selectedKey, entityId, from, to, status, q]);
  useEffect(() => { void load(); }, [load]);

  const groups = [...new Set(catalog.map((row) => row.group))];
  return (
    <section className="card card-wide">
      <h2>Reports and analytics <span className="tag">SAMPLE</span></h2>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <div className="filter-bar">
        <label>Report
          <select value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)}>
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {catalog.filter((row) => row.group === group).map((row) => <option key={row.key} value={row.key}>{row.title}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label>Entity
          <select value={entityId} onChange={(e) => setEntityId(e.target.value)}>
            <option value="">All in scope</option>
            {entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.legalName}</option>)}
          </select>
        </label>
        <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label>Status <input placeholder="e.g. active" value={status} onChange={(e) => setStatus(e.target.value)} /></label>
        <label>Search <input value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      {report ? (
        <>
          <div className="topbar" style={{ margin: '.5rem 0' }}>
            <div>
              <h3 style={{ margin: 0 }}>{report.title}</h3>
              <p className="small" style={{ margin: 0 }}>{report.rowCount} row(s) · generated {when(report.generatedAt)} · filters: entity {report.filters ? 'applied' : 'none'}</p>
            </div>
            <div style={{ display: 'flex', gap: '.5rem' }}>
              <button className="btn btn-ghost" type="button" onClick={() => downloadCsv(`${report.key}-sample.csv`, [report.columns.map((c) => c.label), ...report.rows.map((row) => report.columns.map((c) => String(row[c.key] ?? '')))])}>Export CSV</button>
              <button className="btn btn-ghost" type="button" onClick={() => window.print()}>Print</button>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr>{report.columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
              <tbody>
                {report.rows.map((row, index) => (
                  <tr key={index}>{report.columns.map((column) => <td key={column.key}>{String(row[column.key] ?? '')}</td>)}</tr>
                ))}
                {report.rows.length === 0 ? <tr><td colSpan={report.columns.length || 1} className="small">No rows for the current filters.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </>
      ) : <p className="small">Loading report…</p>}
    </section>
  );
}

// ---------------- Settings ----------------

type SettingsData = Record<string, Record<string, string | boolean>>;

const SETTINGS_LABELS: Record<string, string> = {
  organization: 'Organization settings',
  lending: 'Lending settings',
  workflow: 'Workflow settings',
  payments: 'Payment settings',
  notifications: 'Notification settings',
};

export function DemoSettingsScreen({ token }: ScreenProps) {
  const [data, setData] = useState<SettingsData | null>(null);
  const [draft, setDraft] = useState<Record<string, Record<string, string | boolean>>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api<{ settings: SettingsData }>('/api/v1/demo/settings', undefined, token);
      setData(res.settings);
      setDraft(JSON.parse(JSON.stringify(res.settings)) as Record<string, Record<string, string | boolean>>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  async function save(category: string) {
    setError('');
    setMessage('');
    try {
      const res = await api<{ settings: SettingsData }>(`/api/v1/demo/settings/${category}`, {
        method: 'PUT',
        body: JSON.stringify({ values: draft[category] }),
      }, token);
      setData(res.settings);
      setMessage(`${SETTINGS_LABELS[category] ?? category} saved (SAMPLE configuration).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  }

  if (!data || !draft) return <section className="card"><h2>Settings</h2><p className="small">Loading…</p></section>;

  return (
    <div className="stack card-wide">
      {error ? <p className="error" role="alert">{error}</p> : null}
      {message ? <p className="small" role="status">{message}</p> : null}
      <p className="small">These are DEMONSTRATION settings only. They never change production configuration, and every save is labeled SAMPLE and written to the audit trail.</p>
      {Object.entries(data).map(([category, fields]) => (
        <section className="card" key={category}>
          <h2>{SETTINGS_LABELS[category] ?? humanize(category)} <span className="tag">SAMPLE</span></h2>
          <div className="field-grid">
            {Object.entries(fields).map(([field, value]) => (
              <label key={field}>
                {humanize(field)}
                {typeof value === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(draft[category]?.[field])}
                    onChange={(e) => setDraft({ ...draft, [category]: { ...draft[category], [field]: e.target.checked } })}
                  />
                ) : (
                  <input
                    value={String(draft[category]?.[field] ?? '')}
                    onChange={(e) => setDraft({ ...draft, [category]: { ...draft[category], [field]: e.target.value } })}
                  />
                )}
              </label>
            ))}
          </div>
          <button className="btn btn-primary" type="button" onClick={() => void save(category)}>Save {humanize(category)} settings</button>
        </section>
      ))}
    </div>
  );
}
