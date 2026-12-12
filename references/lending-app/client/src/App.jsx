import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Banknote, Calculator as CalculatorIcon, CalendarClock,
  Check, ClipboardList, Landmark, LogOut, Plus, Search, ShieldCheck, Wallet, X,
} from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import { calcPreview, fmtDate, money, moneyFromInput, STATUS_LABELS } from './utils.js';

const TERMS = [6, 12, 18, 24, 36, 48, 60];
const EMPLOYMENT = [
  ['salaried', 'Salaried employee'],
  ['self-employed', 'Self-employed'],
  ['business-owner', 'Small business owner'],
  ['contract', 'Contract work'],
];
const DRAFT_KEY = 'northbridge_apply_draft';

/* ------------------------------------------------------------------ small bits */

function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span className="badge-dot" aria-hidden="true" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function Field({ id, label, hint, error, children, required = true }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      {children}
      {error ? (
        <span className="field-error" id={`${id}-error`}>{error}</span>
      ) : hint ? (
        <span className="field-hint" id={`${id}-hint`}>{hint}</span>
      ) : null}
    </div>
  );
}

function inputProps(id, error) {
  return {
    id, name: id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}

function Progress({ paid, total }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <div>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% of scheduled repayments paid`}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="progress-text">{pct}% repaid</span>
    </div>
  );
}

/* --------------------------------------------------------------- loan detail */

function LoanDetail({ loan, onPay, actorIsAdmin }) {
  if (!loan) return null;
  const paidPctBase = loan.totalPayableCents;
  return (
    <section className="panel loan-detail" aria-labelledby="loan-detail-title">
      <div className="panel-head">
        <div>
          <h3 id="loan-detail-title">{loan.purpose}</h3>
          <p className="muted">
            {loan.borrowerName} · {money(loan.principalCents)} over {loan.termMonths} months at {loan.annualRatePct}%
          </p>
        </div>
        <StatusBadge status={loan.status} />
      </div>

      <dl className="breakdown">
        <div><dt>Monthly payment</dt><dd>{money(loan.monthlyPaymentCents)}</dd></div>
        <div><dt>Principal</dt><dd>{money(loan.principalCents)}</dd></div>
        <div><dt>Estimated interest</dt><dd>{money(loan.totalInterestCents)}</dd></div>
        <div><dt>Origination fee (1%)</dt><dd>{money(loan.feeCents)}</dd></div>
        <div><dt>Total to repay</dt><dd>{money(loan.totalPayableCents)}</dd></div>
        <div><dt>Repaid so far</dt><dd>{money(loan.paidCents)}</dd></div>
        <div><dt>Remaining</dt><dd>{money(loan.remainingCents)}</dd></div>
        <div><dt>Submitted</dt><dd>{fmtDate(loan.createdAt)}</dd></div>
      </dl>

      <Progress paid={loan.paidCents} total={paidPctBase} />

      {loan.status === 'active' && (
        <div className="actions-row">
          <button type="button" className="btn btn-primary" onClick={() => onPay(loan)}>
            <Banknote size={18} aria-hidden="true" />
            Pay {loan.nextDue ? money(loan.nextDue.amountCents) : 'installment'}
          </button>
          {loan.nextDue && <span className="muted">Next due {fmtDate(loan.nextDue.dueDate)}</span>}
        </div>
      )}
      {loan.status === 'pending' && (
        <p className="notice">A loan officer reviews every application. Nothing is approved automatically.</p>
      )}

      <h4>Repayment schedule</h4>
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="schedule-caption">
        <table className="data-table schedule-table">
          <caption id="schedule-caption" className="visually-hidden">Installment schedule for {loan.purpose}</caption>
          <thead>
            <tr><th scope="col">#</th><th scope="col">Due date</th><th scope="col">Principal</th><th scope="col">Interest</th><th scope="col">Payment</th><th scope="col">Paid</th><th scope="col">Status</th></tr>
          </thead>
          <tbody>
            {loan.installments.map((i) => (
              <tr key={i.id || i.seq}>
                <th scope="row">{i.seq}</th>
                <td data-label="Due date">{fmtDate(i.dueDate)}</td>
                <td data-label="Principal">{money(i.principalCents)}</td>
                <td data-label="Interest">{money(i.interestCents)}</td>
                <td data-label="Payment">{money(i.paymentCents)}</td>
                <td data-label="Paid">{money(i.paidCents)}</td>
                <td data-label="Status">{i.paidCents >= i.paymentCents ? 'Paid' : i.paidCents > 0 ? 'Part paid' : 'Pending'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4>Payment history</h4>
      {loan.payments.length ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={`Payment history for ${loan.purpose}`}>
          <table className="data-table">
            <thead><tr><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Method</th><th scope="col">Reference</th></tr></thead>
            <tbody>
              {loan.payments.map((p) => (
                <tr key={p.id}>
                  <td data-label="Date">{fmtDate(p.createdAt)}</td>
                  <td data-label="Amount">{money(p.amountCents)}</td>
                  <td data-label="Method">{p.method}</td>
                  <td data-label="Reference">{p.reference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">No payments recorded yet.</p>
      )}
      {actorIsAdmin && <p className="muted small">Loan ID {loan.id}</p>}
    </section>
  );
}

/* ----------------------------------------------------------------- calculator */

function BreakdownRows({ calc, principalCents }) {
  return (
    <dl className="breakdown breakdown-dark">
      <div><dt>Amount borrowed</dt><dd>{money(principalCents)}</dd></div>
      <div><dt>Estimated interest</dt><dd>{money(calc.totalInterestCents)}</dd></div>
      <div><dt>Origination fee (1%)</dt><dd>{money(calc.feeCents)}</dd></div>
      <div><dt>Total cost of credit</dt><dd>{money(calc.totalInterestCents + calc.feeCents)}</dd></div>
      <div><dt>Total to repay</dt><dd>{money(calc.totalPayableCents)}</dd></div>
    </dl>
  );
}

function Calculator({ calcState, onChange, onApply, applyLabel }) {
  const principalCents = moneyFromInput(calcState.amount);
  const calc = useMemo(
    () => calcPreview(principalCents, Number(calcState.rate), Number(calcState.term)),
    [principalCents, calcState.rate, calcState.term],
  );
  const principalShare = calc.totalPayableCents > 0
    ? Math.round((principalCents / calc.totalPayableCents) * 100) : 100;
  return (
    <section className="calculator" aria-labelledby="calc-title">
      <div className="calc-controls">
        <h2 id="calc-title"><CalculatorIcon size={20} aria-hidden="true" /> Loan calculator</h2>
        <div className="field">
          <label htmlFor="calc-amount">How much do you need?</label>
          <div className="money-input">
            <span aria-hidden="true">$</span>
            <input {...inputProps('calc-amount')} type="number" inputMode="decimal" min="100" max="100000" step="100"
              value={calcState.amount}
              onChange={(e) => onChange({ ...calcState, amount: e.target.value })} />
          </div>
          <input type="range" aria-label="Loan amount slider" min="100" max="100000" step="100"
            value={Math.min(100000, Number(calcState.amount) || 0)}
            onChange={(e) => onChange({ ...calcState, amount: e.target.value })} />
          <span className="range-labels"><span>$100</span><span>$100,000</span></span>
        </div>
        <fieldset className="field">
          <legend>Over how many months?</legend>
          <div className="term-row" role="radiogroup" aria-label="Term in months">
            {TERMS.map((t) => (
              <label key={t} className={`term-chip${Number(calcState.term) === t ? ' selected' : ''}`}>
                <input type="radio" name="calc-term" value={t} checked={Number(calcState.term) === t}
                  onChange={() => onChange({ ...calcState, term: t })} />
                {t}m
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor="calc-rate">Annual interest rate (%)</label>
          <input {...inputProps('calc-rate')} type="number" inputMode="decimal" min="0" max="36" step="0.25"
            value={calcState.rate}
            onChange={(e) => onChange({ ...calcState, rate: e.target.value })} />
          <span className="field-hint">Preview rate. Your loan officer confirms the final rate before approval.</span>
        </div>
      </div>
      <div className="calc-result">
        <p className="result-label">Estimated monthly payment</p>
        <p className="result-amount">{money(calc.monthlyPaymentCents)}</p>
        <div className="share-bar" role="img" aria-label={`${principalShare}% of the total you repay is the amount borrowed; the rest is interest`}>
          <div className="share-principal" style={{ width: `${principalShare}%` }} />
        </div>
        <div className="share-legend"><span>Amount borrowed</span><span>Interest</span></div>
        <BreakdownRows calc={calc} principalCents={principalCents} />
        <button type="button" className="btn btn-on-dark" onClick={onApply}>
          {applyLabel} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="result-note">No fee to apply. The breakdown above is shown again before you submit.</p>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- dialogs */

function ConfirmDialog({ action, onClose, onConfirm, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    if (action && ref.current && !ref.current.open) ref.current.showModal();
    if (!action && ref.current && ref.current.open) ref.current.close();
  }, [action]);
  if (!action) return null;
  const isReject = action.kind === 'reject';
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="confirm-title" onClose={onClose}>
      <h3 id="confirm-title">{isReject ? 'Reject this application?' : 'Approve this application?'}</h3>
      <p className="muted">
        {action.loan.borrowerName} · {money(action.loan.principalCents)} over {action.loan.termMonths} months for “{action.loan.purpose}”.
        {isReject ? ' The borrower will see the application as rejected.' : ' Approval is recorded now. Mark the loan active when funds are disbursed.'}
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={onClose}>Keep reviewing</button>
        <button type="button" className={isReject ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy} onClick={() => onConfirm(action)}>
          {isReject ? 'Reject application' : 'Approve application'}
        </button>
      </div>
    </dialog>
  );
}

function PaymentDialog({ loan, onClose, onSubmit, busy }) {
  const ref = useRef(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('bank-transfer');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const keyRef = useRef('');
  useEffect(() => {
    if (loan) {
      setAmount(loan.nextDue ? (loan.nextDue.amountCents / 100).toFixed(2) : '');
      setError('');
      keyRef.current = (crypto.randomUUID ? crypto.randomUUID() : `pay-${Date.now()}`);
      if (ref.current && !ref.current.open) ref.current.showModal();
    } else if (ref.current && ref.current.open) ref.current.close();
  }, [loan]);
  if (!loan) return null;
  const amountCents = moneyFromInput(amount);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="pay-title" onClose={onClose}>
      <form method="dialog" onSubmit={(e) => {
        e.preventDefault();
        if (!amountCents || amountCents < 1) { setError('Enter a payment amount above $0.00'); return; }
        if (amountCents > loan.remainingCents) { setError(`That is more than the ${money(loan.remainingCents)} still owed. Reduce the payment`); return; }
        onSubmit({ loan, amountCents, method, reference, idempotencyKey: keyRef.current });
      }}>
        <h3 id="pay-title">Record a payment</h3>
        <p className="muted">{loan.purpose} · remaining balance {money(loan.remainingCents)}</p>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <Field id="pay-amount" label="Amount" error={error || undefined}>
          <div className="money-input">
            <span aria-hidden="true">$</span>
            <input {...inputProps('pay-amount', error)} type="number" inputMode="decimal" min="0.01" step="0.01"
              value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
        </Field>
        <Field id="pay-method" label="How was it paid?">
          <select {...inputProps('pay-method')} value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="bank-transfer">Bank transfer</option>
            <option value="mobile-money">Mobile money</option>
            <option value="card">Card</option>
            <option value="cash-recorded">Cash, recorded by officer</option>
          </select>
        </Field>
        <Field id="pay-reference" label="Reference" hint="Bank or mobile-money reference, if you have one" required={false}>
          <input {...inputProps('pay-reference')} type="text" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />
        </Field>
        <div className="dialog-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Record payment of {money(amountCents || 0)}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/* ------------------------------------------------------------------------ app */

export default function App() {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUser] = useState(null);
  const [view, setView] = useState('home');
  const [toast, setToast] = useState(null);
  const [calcState, setCalcState] = useState({ amount: '8500', rate: '11.5', term: 24 });

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!token) { setUser(null); return; }
    api('/api/auth/me', { token })
      .then(({ user: me }) => setUser(me))
      .catch(() => { setToken(null); setTokenState(null); });
  }, [token]);

  const authed = useCallback((newToken, newUser, message) => {
    setToken(newToken);
    setTokenState(newToken);
    if (newUser) setUser(newUser);
    if (message) setToast({ kind: 'success', text: message });
    setView(newUser && newUser.role === 'admin' ? 'admin' : 'dashboard');
  }, []);

  const logout = () => {
    setToken(null);
    setTokenState(null);
    setUser(null);
    setView('home');
    setToast({ kind: 'success', text: 'Signed out' });
  };

  const startApply = () => {
    if (!token) { setView('register'); return; }
    setView(isAdmin ? 'admin' : 'apply');
  };

  const go = (target) => {
    setView(target);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="shell">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => go(user ? (isAdmin ? 'admin' : 'dashboard') : 'home')} aria-label="Northbridge Lending home">
          <span className="brand-mark"><Landmark size={20} aria-hidden="true" /></span>
          <span>Northbridge<br /><strong>Lending</strong></span>
        </button>
        <nav className="topnav" aria-label="Main">
          <button type="button" className={view === 'home' ? 'navlink active' : 'navlink'} onClick={() => go('home')}>Calculator</button>
          {user && !isAdmin && (
            <>
              <button type="button" className={view === 'dashboard' ? 'navlink active' : 'navlink'} onClick={() => go('dashboard')}>My loans</button>
              <button type="button" className={view === 'apply' ? 'navlink active' : 'navlink'} onClick={() => go('apply')}>Apply</button>
            </>
          )}
          {isAdmin && (
            <button type="button" className={view === 'admin' ? 'navlink active' : 'navlink'} onClick={() => go('admin')}>Loan queue</button>
          )}
          {!user && (
            <>
              <button type="button" className={view === 'login' ? 'navlink active' : 'navlink'} onClick={() => go('login')}>Sign in</button>
              <button type="button" className="btn btn-primary btn-small" onClick={() => go('register')}>Create account</button>
            </>
          )}
          {user && (
            <span className="account-chip">
              <span className="muted">{user.name} · {isAdmin ? 'Loan officer' : 'Borrower'}</span>
              <button type="button" className="btn btn-quiet btn-small" onClick={logout}>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </button>
            </span>
          )}
        </nav>
      </header>

      <div className="toast-zone" aria-live="polite">
        {toast && (
          <p className={`toast toast-${toast.kind}`} role="status">
            <Check size={16} aria-hidden="true" /> {toast.text}
            <button type="button" className="toast-close" aria-label="Dismiss message" onClick={() => setToast(null)}><X size={16} aria-hidden="true" /></button>
          </p>
        )}
      </div>

      <main className="main">
        {view === 'home' && (
          <Home calcState={calcState} setCalcState={setCalcState} onApply={startApply}
            applyLabel={token && !isAdmin ? 'Start your application' : token ? 'Open the loan queue' : 'Create an account to apply'} go={go} user={user} />
        )}
        {view === 'login' && <LoginView onAuthed={authed} go={go} />}
        {view === 'register' && <RegisterView onAuthed={authed} />}
        {view === 'dashboard' && user && !isAdmin && (
          <BorrowerDashboard token={token} user={user} go={go} notify={setToast} />
        )}
        {view === 'apply' && user && !isAdmin && (
          <ApplyView token={token} user={user} calcState={calcState} go={go} notify={setToast} />
        )}
        {view === 'admin' && user && isAdmin && (
          <AdminView token={token} user={user} notify={setToast} />
        )}
        {view !== 'home' && !user && view !== 'login' && view !== 'register' && (
          <section className="panel narrow">
            <h2>Sign in to continue</h2>
            <p className="muted">Your loans are private to your account.</p>
            <button type="button" className="btn btn-primary" onClick={() => go('login')}>Sign in</button>
          </section>
        )}
      </main>

      <footer className="footer">
        <span>Northbridge Lending</span>
        <span className="muted">Every application is reviewed by a loan officer. The full charge is shown before you submit.</span>
      </footer>
    </div>
  );
}

/* ----------------------------------------------------------------------- home */

function Home({ calcState, setCalcState, onApply, applyLabel, go, user }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">For salaried workers and small businesses</p>
          <h1>Know the monthly payment before you apply</h1>
          <p className="lede">
            Work out the amount, interest and fee up front. Apply in one sitting, then follow
            your application, schedule and payments from your own dashboard.
          </p>
          <ul className="hero-points">
            <li><ShieldCheck size={18} aria-hidden="true" /> No automatic approvals — a loan officer reviews each application</li>
            <li><ClipboardList size={18} aria-hidden="true" /> Interest and the 1% origination fee shown before submission</li>
            <li><CalendarClock size={18} aria-hidden="true" /> A clear repayment schedule from the day your loan starts</li>
          </ul>
          {!user && (
            <div className="hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => go('register')}>Create account</button>
            </div>
          )}
        </div>
        <LedgerPreview calcState={calcState} />
      </section>

      <Calculator calcState={calcState} onChange={setCalcState} onApply={onApply} applyLabel={applyLabel} />

      <section className="steps" aria-labelledby="steps-title">
        <h2 id="steps-title">How it works</h2>
        <ol className="steps-list">
          <li>
            <span className="step-num">1</span>
            <div><h3>Apply with your figures</h3><p className="muted">Income, work type, amount, term and what the money is for. Two short steps, and your draft is saved on this device.</p></div>
          </li>
          <li>
            <span className="step-num">2</span>
            <div><h3>A loan officer reviews it</h3><p className="muted">You can watch the status change: pending, approved, active. If it is rejected, the reason is on your dashboard.</p></div>
          </li>
          <li>
            <span className="step-num">3</span>
            <div><h3>Repay on schedule</h3><p className="muted">Each installment shows its principal and interest split. Record payments against the earliest amount due.</p></div>
          </li>
        </ol>
      </section>
    </>
  );
}

/** Hero moment (desktop): the first lines of the schedule for the
 *  calculator figures, so the page shows the product it describes.
 *  Hidden on phones, where the calculator itself comes first. */
function LedgerPreview({ calcState }) {
  const principalCents = moneyFromInput(calcState.amount);
  const calc = useMemo(
    () => calcPreview(principalCents, Number(calcState.rate), Number(calcState.term)),
    [principalCents, calcState.rate, calcState.term],
  );
  return (
    <aside className="ledger-preview" aria-label="Example repayment schedule from the calculator figures">
      <p className="ledger-title"><CalendarClock size={18} aria-hidden="true" /> Your schedule, line by line</p>
      <ol className="ledger-rows">
        {calc.schedule.slice(0, 3).map((row) => (
          <li key={row.seq}>
            <span>Month {row.seq}</span>
            <span className="ledger-split">Principal {money(row.principalCents)} · Interest {money(row.interestCents)}</span>
            <strong>{money(row.paymentCents)}</strong>
          </li>
        ))}
      </ol>
      <p className="muted small ledger-note">
        {money(principalCents)} over {calcState.term} months at {calcState.rate}%. The full schedule appears on your dashboard once a loan starts.
      </p>
    </aside>
  );
}

/* ----------------------------------------------------------------------- auth */

function LoginView({ onAuthed, go }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
      onAuthed(data.token, data.user, `Signed in as ${data.user.name}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <section className="panel narrow" aria-labelledby="login-title">
      <h2 id="login-title">Sign in</h2>
      <p className="muted">Borrowers see only their own loans. Loan officers see the review queue.</p>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <form onSubmit={submit} noValidate={false}>
        <Field id="login-email" label="Email">
          <input {...inputProps('login-email')} type="email" autoComplete="username" required value={email}
            onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field id="login-password" label="Password">
          <input {...inputProps('login-password')} type="password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="demo-box">
        <p className="demo-title">Try the demo accounts</p>
        <div className="demo-row">
          <button type="button" className="btn btn-quiet" onClick={() => { setEmail('borrower@example.com'); setPassword('Borrower123!'); }}>Fill borrower demo</button>
          <button type="button" className="btn btn-quiet" onClick={() => { setEmail('officer@example.com'); setPassword('Officer123!'); }}>Fill officer demo</button>
        </div>
        <p className="muted small">Demo only — change these passwords before any real deployment.</p>
      </div>
      <p className="muted">New here? <button type="button" className="text-link" onClick={() => go('register')}>Create an account</button></p>
    </section>
  );
}

function RegisterView({ onAuthed }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', employmentType: 'salaried', income: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.password.length < 8) errs['reg-password'] = 'Use at least 8 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: form.name, email: form.email, password: form.password, phone: form.phone,
          employmentType: form.employmentType,
          monthlyIncomeCents: form.income ? moneyFromInput(form.income) : undefined,
        },
      });
      onAuthed(data.token, data.user, 'Account created. You can apply for a loan now');
    } catch (err) {
      setErrors({ 'reg-form': err.message });
    } finally { setBusy(false); }
  };
  return (
    <section className="panel narrow" aria-labelledby="reg-title">
      <h2 id="reg-title">Create your borrower account</h2>
      <p className="muted">Loan officer accounts are issued by the lender, not created here.</p>
      {errors['reg-form'] && <p className="alert alert-error" role="alert">{errors['reg-form']}</p>}
      <form onSubmit={submit}>
        <Field id="reg-name" label="Full name">
          <input {...inputProps('reg-name')} type="text" autoComplete="name" required value={form.name} onChange={set('name')} />
        </Field>
        <Field id="reg-email" label="Email">
          <input {...inputProps('reg-email')} type="email" autoComplete="username" required value={form.email} onChange={set('email')} />
        </Field>
        <Field id="reg-password" label="Password" hint="At least 8 characters" error={errors['reg-password']}>
          <input {...inputProps('reg-password', errors['reg-password'])} type="password" autoComplete="new-password" minLength={8} required
            value={form.password} onChange={set('password')} onBlur={() => {
              if (form.password && form.password.length < 8) setErrors((s) => ({ ...s, 'reg-password': 'Use at least 8 characters' }));
              else setErrors((s) => ({ ...s, 'reg-password': undefined }));
            }} />
        </Field>
        <Field id="reg-phone" label="Phone" required={false}>
          <input {...inputProps('reg-phone')} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
        </Field>
        <fieldset className="field">
          <legend>How do you earn your income?</legend>
          <div className="radio-stack">
            {EMPLOYMENT.map(([value, label]) => (
              <label key={value} className="radio-row">
                <input type="radio" name="reg-employment" value={value} checked={form.employmentType === value} onChange={set('employmentType')} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="reg-income" label="Monthly income" hint="Before tax, in dollars. You can update it on the application" required={false}>
          <div className="money-input"><span aria-hidden="true">$</span>
            <input {...inputProps('reg-income')} type="number" inputMode="decimal" min="0" step="1" value={form.income} onChange={set('income')} />
          </div>
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
    </section>
  );
}

/* ------------------------------------------------------------------- borrower */

function BorrowerDashboard({ token, user, go, notify }) {
  const [loans, setLoans] = useState([]);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [payLoan, setPayLoan] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/loans/mine?limit=50&offset=0', { token });
      setLoans(data.rows); setTotal(data.total); setError('');
      setSelectedId((cur) => cur || data.rows[0]?.id || null);
    } catch (err) { setError(err.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const selected = loans.find((l) => l.id === selectedId) || null;
  const active = loans.filter((l) => l.status === 'active');
  const outstanding = active.reduce((s, l) => s + l.remainingCents, 0);
  const nextDueLoan = active.filter((l) => l.nextDue).sort((a, b) => new Date(a.nextDue.dueDate) - new Date(b.nextDue.dueDate))[0];
  const pending = loans.filter((l) => l.status === 'pending').length;

  const submitPayment = async ({ loan, amountCents, method, reference, idempotencyKey }) => {
    setBusy(true);
    try {
      const result = await api(`/api/loans/${loan.id}/payments`, { method: 'POST', token, body: { amountCents, method, reference, idempotencyKey } });
      setPayLoan(null);
      notify({ kind: 'success', text: result.duplicate ? 'That payment was already recorded' : `Payment of ${money(amountCents)} recorded` });
      await load();
      if (result.loan) setSelectedId(result.loan.id);
    } catch (err) { notify({ kind: 'error', text: err.message }); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2>My loans</h2>
          <p className="muted">{user.name} · Showing your {loans.length} most recent of {total} loans</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => go('apply')}><Plus size={18} aria-hidden="true" /> Apply for a loan</button>
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      <section className="stat-row" aria-label="Account summary">
        <div className="stat"><span className="stat-label"><Wallet size={16} aria-hidden="true" /> Outstanding balance</span><strong>{money(outstanding)}</strong><span className="muted small">Across {active.length} active loan{active.length === 1 ? '' : 's'}</span></div>
        <div className="stat"><span className="stat-label"><CalendarClock size={16} aria-hidden="true" /> Next due</span><strong>{nextDueLoan ? money(nextDueLoan.nextDue.amountCents) : '—'}</strong><span className="muted small">{nextDueLoan ? fmtDate(nextDueLoan.nextDue.dueDate) : 'Nothing due'}</span></div>
        <div className="stat"><span className="stat-label"><ClipboardList size={16} aria-hidden="true" /> Awaiting review</span><strong>{pending}</strong><span className="muted small">Applications with a loan officer</span></div>
      </section>

      {loans.length === 0 && !error ? (
        <section className="panel">
          <h3>No applications yet</h3>
          <p className="muted">Use the calculator to see a monthly payment, then apply with that amount already filled in.</p>
          <button type="button" className="btn btn-primary" onClick={() => go('apply')}>Start an application</button>
        </section>
      ) : (
        <>
          <ul className="loan-list">
            {loans.map((loan) => (
              <li key={loan.id}>
                <button type="button" className={`loan-card${selectedId === loan.id ? ' selected' : ''}`} onClick={() => setSelectedId(loan.id)}
                  aria-pressed={selectedId === loan.id}>
                  <span className="loan-card-top">
                    <strong>{loan.purpose}</strong>
                    <StatusBadge status={loan.status} />
                  </span>
                  <span className="loan-card-meta">{money(loan.principalCents)} · {loan.termMonths} months · {money(loan.monthlyPaymentCents)}/month</span>
                  {loan.status === 'active' || loan.status === 'paid' ? (
                    <Progress paid={loan.paidCents} total={loan.totalPayableCents} />
                  ) : (
                    <span className="muted small">Submitted {fmtDate(loan.createdAt)}{loan.status === 'rejected' ? ' — ask your loan officer for the reason' : ''}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {selected && <LoanDetail loan={selected} onPay={setPayLoan} actorIsAdmin={false} />}
        </>
      )}
      <PaymentDialog loan={payLoan} onClose={() => setPayLoan(null)} onSubmit={submitPayment} busy={busy} />
    </>
  );
}

function ApplyView({ token, user, calcState, go, notify }) {
  const [step, setStep] = useState(1);
  const [draftRestored, setDraftRestored] = useState(false);
  const [form, setForm] = useState(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) { setTimeout(() => setDraftRestored(true), 0); return { ...defaultApplyForm(user, calcState), ...JSON.parse(raw) }; }
    } catch { /* fresh form */ }
    return defaultApplyForm(user, calcState);
  });
  const [errors, setErrors] = useState({});
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(form)); } catch { /* private mode */ }
  }, [form]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const principalCents = moneyFromInput(form.amount);
  const calc = useMemo(
    () => calcPreview(principalCents, Number(form.rate || 0), Number(form.term)),
    [principalCents, form.rate, form.term],
  );

  const validateStep1 = () => {
    const errs = {};
    if (!form.purpose.trim()) errs['app-purpose'] = 'Say what the loan is for, in a short phrase';
    if (!(Number(form.amount) >= 100)) errs['app-amount'] = 'Enter at least $100';
    if (Number(form.amount) > 100000) errs['app-amount'] = 'Enter at most $100,000';
    if (!(Number(form.rate) >= 0 && Number(form.rate) <= 36)) errs['app-rate'] = 'Enter a rate between 0 and 36';
    if (!(Number(form.income) > 0)) errs['app-income'] = 'Enter your monthly income';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!ack) { setErrors({ 'app-ack': 'Confirm you have read the monthly payment and total cost' }); return; }
    setBusy(true);
    try {
      await api('/api/loans', {
        method: 'POST', token,
        body: {
          principalCents, annualRatePct: Number(form.rate), termMonths: Number(form.term),
          purpose: form.purpose.trim(), employmentType: form.employmentType,
          monthlyIncomeCents: moneyFromInput(form.income),
        },
      });
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      notify({ kind: 'success', text: 'Application submitted. A loan officer will review it — nothing is approved yet' });
      go('dashboard');
    } catch (err) {
      setErrors({ 'app-form': err.message });
    } finally { setBusy(false); }
  };

  return (
    <section className="panel wide" aria-labelledby="apply-title">
      <h2 id="apply-title">Apply for a loan</h2>
      <p className="progress-steps" aria-label={`Step ${step} of 2`}>
        <span className={step === 1 ? 'step current' : 'step done'}>Step 1 of 2 · Your details</span>
        <span className="step-track" aria-hidden="true"><span style={{ width: step === 2 ? '100%' : '50%' }} /></span>
        <span className={step === 2 ? 'step current' : 'step'}>Step 2 · Review the cost</span>
      </p>
      {draftRestored && (
        <p className="notice">
          Your unfinished draft was restored from this device.
          <button type="button" className="text-link" onClick={() => { setForm(defaultApplyForm(user, calcState)); setDraftRestored(false); }}> Discard draft</button>
        </p>
      )}
      {errors['app-form'] && <p className="alert alert-error" role="alert">{errors['app-form']}</p>}

      {step === 1 ? (
        <form onSubmit={(e) => { e.preventDefault(); if (validateStep1()) setStep(2); }}>
          <fieldset>
            <legend>Borrower details</legend>
            <div className="form-grid">
              <Field id="app-name" label="Full name">
                <input {...inputProps('app-name')} type="text" autoComplete="name" value={form.name} onChange={set('name')} required />
              </Field>
              <Field id="app-phone" label="Phone" required={false}>
                <input {...inputProps('app-phone')} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
              </Field>
            </div>
            <p className="muted small">Signed in as {user.email}</p>
          </fieldset>

          <fieldset>
            <legend>Income and work</legend>
            <div className="form-grid">
              <Field id="app-income" label="Monthly income before tax" error={errors['app-income']}>
                <div className="money-input"><span aria-hidden="true">$</span>
                  <input {...inputProps('app-income', errors['app-income'])} type="number" inputMode="decimal" min="1" step="1" required
                    value={form.income} onChange={set('income')} />
                </div>
              </Field>
              <Field id="app-employment" label="Employment or business type">
                <select {...inputProps('app-employment')} value={form.employmentType} onChange={set('employmentType')}>
                  {EMPLOYMENT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend>Loan requested</legend>
            <div className="form-grid">
              <Field id="app-amount" label="Amount" error={errors['app-amount']}>
                <div className="money-input"><span aria-hidden="true">$</span>
                  <input {...inputProps('app-amount', errors['app-amount'])} type="number" inputMode="decimal" min="100" max="100000" step="100" required
                    value={form.amount} onChange={set('amount')} />
                </div>
              </Field>
              <Field id="app-term" label="Term">
                <select {...inputProps('app-term')} value={form.term} onChange={set('term')}>
                  {TERMS.map((t) => <option key={t} value={t}>{t} months</option>)}
                </select>
              </Field>
              <Field id="app-rate" label="Preview interest rate (%)" error={errors['app-rate']}
                hint="The loan officer confirms the final rate before approval">
                <input {...inputProps('app-rate', errors['app-rate'])} type="number" inputMode="decimal" min="0" max="36" step="0.25" required
                  value={form.rate} onChange={set('rate')} />
              </Field>
            </div>
            <Field id="app-purpose" label="What is the money for?" error={errors['app-purpose']}>
              <input {...inputProps('app-purpose', errors['app-purpose'])} type="text" maxLength={280} required
                placeholder="e.g. Stock for my shop" value={form.purpose} onChange={set('purpose')} />
            </Field>
            <p className="preview-line">
              At these figures the payment is <strong>{money(calc.monthlyPaymentCents)}/month</strong> for {form.term} months.
            </p>
          </fieldset>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary">Review the cost <ArrowRight size={18} aria-hidden="true" /></button>
            <span className="muted small">Your draft saves automatically on this device</span>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} aria-labelledby="review-title">
          <h3 id="review-title">Review the full cost before you submit</h3>
          <dl className="breakdown breakdown-box">
            <div><dt>Amount borrowed</dt><dd>{money(principalCents)}</dd></div>
            <div><dt>Interest rate</dt><dd>{form.rate}% per year</dd></div>
            <div><dt>Term</dt><dd>{form.term} months</dd></div>
            <div><dt>Monthly payment</dt><dd>{money(calc.monthlyPaymentCents)}</dd></div>
            <div><dt>Estimated interest</dt><dd>{money(calc.totalInterestCents)}</dd></div>
            <div><dt>Origination fee (1%)</dt><dd>{money(calc.feeCents)}</dd></div>
            <div><dt>Total cost of credit</dt><dd>{money(calc.totalInterestCents + calc.feeCents)}</dd></div>
            <div><dt>Total to repay</dt><dd>{money(calc.totalPayableCents)}</dd></div>
            <div><dt>Purpose</dt><dd>{form.purpose}</dd></div>
          </dl>
          <p className="muted">Submitting sends this application for review. It is not an approval, and the final rate is confirmed by your loan officer.</p>
          <div className="field">
            <label className="checkbox-row" htmlFor="app-ack">
              <input id="app-ack" name="app-ack" type="checkbox" checked={ack} aria-invalid={errors['app-ack'] ? true : undefined}
                aria-describedby={errors['app-ack'] ? 'app-ack-error' : undefined}
                onChange={(e) => setAck(e.target.checked)} />
              I have read the monthly payment of {money(calc.monthlyPaymentCents)} and the total to repay of {money(calc.totalPayableCents)}
            </label>
            {errors['app-ack'] && <span className="field-error" id="app-ack-error">{errors['app-ack']}</span>}
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn-quiet" onClick={() => setStep(1)}><ArrowLeft size={18} aria-hidden="true" /> Back to details</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit application for review'}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function defaultApplyForm(user, calcState) {
  return {
    name: user.name || '', phone: user.phone || '',
    income: user.monthlyIncomeCents ? String(user.monthlyIncomeCents / 100) : '',
    employmentType: user.employmentType || 'salaried',
    amount: calcState?.amount || '8500', rate: calcState?.rate || '11.5', term: calcState?.term || 24,
    purpose: '',
  };
}

/* ---------------------------------------------------------------------- admin */

function AdminView({ token, notify }) {
  const [summary, setSummary] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState({ status: '', search: '' });
  const [selectedId, setSelectedId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [payLoan, setPayLoan] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (off = offset) => {
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(off) });
      if (applied.status) params.set('status', applied.status);
      if (applied.search) params.set('search', applied.search);
      const [list, sum] = await Promise.all([
        api(`/api/admin/loans?${params}`, { token }),
        api('/api/admin/summary', { token }),
      ]);
      setRows(list.rows); setTotal(list.total); setSummary(sum); setError('');
      setSelectedId((cur) => (cur && list.rows.some((r) => r.id === cur) ? cur : list.rows[0]?.id || null));
    } catch (err) { setError(err.message); }
  }, [token, applied, offset, limit]);
  useEffect(() => { load(); }, [load]);

  const selected = rows.find((r) => r.id === selectedId) || null;

  const doTransition = async (action) => {
    setBusy(true);
    try {
      await api(`/api/admin/loans/${action.loan.id}/status`, { method: 'PATCH', token, body: { status: action.to } });
      setConfirmAction(null);
      notify({ kind: 'success', text: `Loan marked ${STATUS_LABELS[action.to].toLowerCase()}` });
      await load();
    } catch (err) { notify({ kind: 'error', text: err.message }); } finally { setBusy(false); }
  };

  const submitPayment = async ({ loan, amountCents, method, reference, idempotencyKey }) => {
    setBusy(true);
    try {
      const result = await api(`/api/admin/loans/${loan.id}/payments`, { method: 'POST', token, body: { amountCents, method, reference, idempotencyKey } });
      setPayLoan(null);
      notify({ kind: 'success', text: result.duplicate ? 'That payment was already recorded' : `Payment of ${money(amountCents)} recorded` });
      await load();
    } catch (err) { notify({ kind: 'error', text: err.message }); } finally { setBusy(false); }
  };

  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Loan queue</h2>
          <p className="muted">Review applications, move loans through their states, and record payments.</p>
        </div>
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {summary && (
        <section className="stat-row" aria-label="Portfolio summary">
          <div className="stat"><span className="stat-label"><ClipboardList size={16} aria-hidden="true" /> Awaiting review</span><strong>{summary.counts.pending}</strong><span className="muted small">{summary.counts.approved} approved, not yet disbursed</span></div>
          <div className="stat"><span className="stat-label"><Banknote size={16} aria-hidden="true" /> Disbursed</span><strong>{money(summary.disbursedCents)}</strong><span className="muted small">Principal on active and paid loans</span></div>
          <div className="stat"><span className="stat-label"><Wallet size={16} aria-hidden="true" /> Outstanding</span><strong>{money(summary.outstandingCents)}</strong><span className="muted small">{summary.counts.active} active loans</span></div>
          <div className="stat"><span className="stat-label"><Check size={16} aria-hidden="true" /> Collected</span><strong>{money(summary.collectedCents)}</strong><span className="muted small">{summary.counts.paid} loans fully paid</span></div>
        </section>
      )}

      <section className="panel" aria-labelledby="queue-title">
        <h3 id="queue-title">Applications and loans</h3>
        <search>
          <form className="filter-form" onSubmit={(e) => { e.preventDefault(); setOffset(0); setApplied({ status: statusFilter, search: search.trim() }); }}>
            <div className="field">
              <label htmlFor="filter-search">Search borrower, purpose or loan ID</label>
              <input {...inputProps('filter-search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="filter-status">Status</label>
              <select {...inputProps('filter-status')} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All statuses</option>
                {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary filter-btn"><Search size={18} aria-hidden="true" /> Filter</button>
          </form>
        </search>

        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="queue-caption">
          <table className="data-table queue-table">
            <caption id="queue-caption">Loan applications and loans, newest first</caption>
            <thead>
              <tr><th scope="col">Borrower</th><th scope="col">Purpose</th><th scope="col">Amount</th><th scope="col">Monthly</th><th scope="col">Term</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((loan) => (
                <tr key={loan.id} className={selectedId === loan.id ? 'row-selected' : ''}>
                  <th scope="row"><button type="button" className="text-link row-name" onClick={() => setSelectedId(loan.id)}>{loan.borrowerName}</button><span className="muted small block">{loan.borrowerEmail}</span></th>
                  <td data-label="Purpose">{loan.purpose}</td>
                  <td data-label="Amount">{money(loan.principalCents)}</td>
                  <td data-label="Monthly">{money(loan.monthlyPaymentCents)}</td>
                  <td data-label="Term">{loan.termMonths}m</td>
                  <td data-label="Status"><StatusBadge status={loan.status} /></td>
                  <td data-label="Submitted">{fmtDate(loan.createdAt)}</td>
                  <td data-label="Actions">
                    <span className="row-actions">
                      {loan.status === 'pending' && (
                        <>
                          <button type="button" className="btn btn-primary btn-small" onClick={() => setConfirmAction({ kind: 'approve', to: 'approved', loan })}>Approve</button>
                          <button type="button" className="btn btn-danger-outline btn-small" onClick={() => setConfirmAction({ kind: 'reject', to: 'rejected', loan })}>Reject</button>
                        </>
                      )}
                      {loan.status === 'approved' && (
                        <button type="button" className="btn btn-primary btn-small"
                          onClick={async () => { setBusy(true); try { await api(`/api/admin/loans/${loan.id}/status`, { method: 'PATCH', token, body: { status: 'active' } }); notify({ kind: 'success', text: 'Loan marked active — funds disbursed' }); await load(); } catch (err) { notify({ kind: 'error', text: err.message }); } finally { setBusy(false); } }}>
                          Mark active (disbursed)
                        </button>
                      )}
                      {loan.status === 'active' && (
                        <button type="button" className="btn btn-quiet btn-small" onClick={() => setPayLoan(loan)}>Record payment</button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={8} className="muted">No loans match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span className="muted">Page {page} of {pages} · {total} loans</span>
          <span className="pager-btns">
            <button type="button" className="btn btn-quiet btn-small" disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}><ArrowLeft size={16} aria-hidden="true" /> Previous</button>
            <button type="button" className="btn btn-quiet btn-small" disabled={offset + limit >= total}
              onClick={() => setOffset(offset + limit)}>Next <ArrowRight size={16} aria-hidden="true" /></button>
          </span>
        </div>
      </section>

      {selected && <LoanDetail loan={selected} onPay={setPayLoan} actorIsAdmin />}
      <ConfirmDialog action={confirmAction} onClose={() => setConfirmAction(null)} onConfirm={doTransition} busy={busy} />
      <PaymentDialog loan={payLoan} onClose={() => setPayLoan(null)} onSubmit={submitPayment} busy={busy} />
    </>
  );
}
