import { FormEvent, useEffect, useState } from 'react';
import { api, ConsentState, KycDocument, Me, NotificationRow, PrivacyNotice, PrivacyRequestRow } from './api';

interface OtpRequestResponse {
  mobile: string;
  expiresAt: string;
  sandboxCode?: string;
  channel: string;
}

interface TokenResponse {
  accessToken: string;
  user: Me;
}

interface Product {
  id: string;
  code: string;
  name: string;
  kind: string;
}

interface Quote {
  totalPayablePeso: string;
  financeChargePeso: string;
  monthlyPaymentPeso: string;
  eirMonthlyPercent: string;
  caps: { allowed: boolean; violations: string[] };
  coverage: { covered: boolean };
}

interface LoanApplication {
  id: string;
  status: string;
  amountPeso: string;
  months: number;
  disclosureId?: string;
  rejectionReason?: string;
}

interface Disclosure {
  id: string;
  totalPayablePeso: string;
  financeChargePeso: string;
  eirMonthlyPercent: string;
  acknowledgedAt?: string;
}

interface Loan {
  id: string;
  principalPeso: string;
  months: number;
  status: string;
}

interface Payment {
  id: string;
  amountPeso: string;
  channel: string;
  providerRef: string;
  status: string;
}

interface CatalogItem {
  id: string;
  name: string;
  category: string;
  cashPricePeso: string;
  stock: number;
}

interface ItemFinancing {
  id: string;
  catalogItemId: string;
  status: string;
}

const peso = (v: string | number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(Number(v));

export default function App() {
  const [health, setHealth] = useState('');
  const [mobile, setMobile] = useState('+639175550142');
  const [code, setCode] = useState('');
  const [sandboxCode, setSandboxCode] = useState('');
  const [token, setToken] = useState('');
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productId, setProductId] = useState('');
  const [amount, setAmount] = useState('20000');
  const [months, setMonths] = useState('6');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [application, setApplication] = useState<LoanApplication | null>(null);
  const [disclosure, setDisclosure] = useState<Disclosure | null>(null);
  const [income, setIncome] = useState('28000');
  const [debts, setDebts] = useState('4000');
  const [expenses, setExpenses] = useState('12000');

  const [loans, setLoans] = useState<Loan[]>([]);
  const [payLoanId, setPayLoanId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payments, setPayments] = useState<Payment[]>([]);

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [financings, setFinancings] = useState<ItemFinancing[]>([]);
  const [finMonths, setFinMonths] = useState('12');

  const [docType, setDocType] = useState('gov_id');
  const [docFile, setDocFile] = useState<{ fileName: string; contentType: string; contentBase64: string } | null>(null);
  const [myDocs, setMyDocs] = useState<KycDocument[]>([]);
  const [consents, setConsents] = useState<ConsentState[]>([]);
  const [notice, setNotice] = useState<PrivacyNotice | null>(null);
  const [privacyReqs, setPrivacyReqs] = useState<PrivacyRequestRow[]>([]);
  const [reqType, setReqType] = useState('access');
  const [reqMessage, setReqMessage] = useState('');

  const [complaintText, setComplaintText] = useState('');
  const [myComplaints, setMyComplaints] = useState<Array<{ id: string; category: string; status: string }>>([]);
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);

  const entityId = me?.entityIds[0] ?? '';

  useEffect(() => {
    api<{ status: string }>('/api/v1/health')
      .then((h) => setHealth(h.status))
      .catch(() => setHealth('unreachable — is the API running on :4000?'));
  }, []);

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Request failed');

  async function loadBorrowerData(tk: string, entId: string) {
    const [prods, loanList, catalog, fins, comps, docs, consentStates, currentNotice, reqs, notifList] = await Promise.all([
      api<Product[]>(`/api/v1/pricing/products?entityId=${entId}`, undefined, tk),
      api<Loan[]>('/api/v1/loans', undefined, tk),
      api<CatalogItem[]>('/api/v1/items/catalog', undefined, tk),
      api<ItemFinancing[]>('/api/v1/items/financings', undefined, tk),
      api<Array<{ id: string; category: string; status: string }>>('/api/v1/complaints', undefined, tk),
      api<KycDocument[]>(`/api/v1/identity/documents?entityId=${entId}`, undefined, tk),
      api<ConsentState[]>(`/api/v1/identity/consents/current?entityId=${entId}`, undefined, tk),
      api<PrivacyNotice | null>(`/api/v1/identity/privacy-notices/current?entityId=${entId}`, undefined, tk),
      api<PrivacyRequestRow[]>('/api/v1/identity/privacy-requests', undefined, tk),
      api<NotificationRow[]>('/api/v1/notifications', undefined, tk),
    ]);
    setProducts(prods);
    setProductId(prods[0]?.id ?? '');
    setLoans(loanList);
    setPayLoanId(loanList[0]?.id ?? '');
    setItems(catalog);
    setFinancings(fins);
    setMyComplaints(comps);
    setMyDocs(docs);
    setConsents(consentStates);
    setNotice(currentNotice);
    setPrivacyReqs(reqs);
    setNotifs(notifList);
  }

  async function reloadNotifs() {
    setNotifs(await api<NotificationRow[]>('/api/v1/notifications', undefined, token));
  }

  async function onReadNotif(id: string) {
    setError('');
    try {
      await api(`/api/v1/notifications/${id}/read`, { method: 'POST', body: '{}' }, token);
      await reloadNotifs();
    } catch (err) {
      fail(err);
    }
  }

  async function onReadAllNotifs() {
    setError('');
    try {
      await api('/api/v1/notifications/read-all', { method: 'POST', body: '{}' }, token);
      await reloadNotifs();
    } catch (err) {
      fail(err);
    }
  }

  async function onSetConsent(purpose: string, granted: boolean) {
    setError('');
    try {
      await api('/api/v1/identity/consents', {
        method: 'POST',
        body: JSON.stringify({ entityId, purpose, granted }),
      }, token);
      setConsents(await api<ConsentState[]>(`/api/v1/identity/consents/current?entityId=${entityId}`, undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onSubmitPrivacyRequest(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/v1/identity/privacy-requests', {
        method: 'POST',
        body: JSON.stringify({ entityId, type: reqType, message: reqMessage || undefined }),
      }, token);
      setReqMessage('');
      setPrivacyReqs(await api<PrivacyRequestRow[]>('/api/v1/identity/privacy-requests', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onDocFile(file: File | null) {
    setError('');
    if (!file) {
      setDocFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File must be 5 MB or smaller.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)) {
      setError('Use a PNG, JPEG, or PDF file.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
    setDocFile({ fileName: file.name, contentType: file.type, contentBase64: dataUrl.split(',')[1] ?? '' });
  }

  async function onUploadDoc() {
    setError('');
    if (!docFile) {
      setError('Choose a file first.');
      return;
    }
    try {
      await api('/api/v1/identity/documents', {
        method: 'POST',
        body: JSON.stringify({ entityId, docType, ...docFile }),
      }, token);
      setMyDocs(await api<KycDocument[]>(`/api/v1/identity/documents?entityId=${entityId}`, undefined, token));
      setDocFile(null);
    } catch (err) {
      fail(err);
    }
  }

  async function onRequestOtp(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<OtpRequestResponse>('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobile }),
      });
      setSandboxCode(res.sandboxCode ?? '');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<TokenResponse>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ mobile, code }),
      });
      setToken(res.accessToken);
      setMe(res.user);
      await loadBorrowerData(res.accessToken, res.user.entityIds[0] ?? '');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function onQuote() {
    setError('');
    try {
      setQuote(await api<Quote>('/api/v1/pricing/quote', {
        method: 'POST',
        body: JSON.stringify({ entityId, productId, amountPeso: Number(amount), months: Number(months) }),
      }, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onCreateDraft() {
    setError('');
    try {
      const app = await api<LoanApplication>('/api/v1/applications', {
        method: 'POST',
        body: JSON.stringify({ entityId, productId, amountPeso: Number(amount), months: Number(months), purpose: 'Borrower web (SAMPLE)' }),
      }, token);
      setApplication(app);
    } catch (err) {
      fail(err);
    }
  }

  async function onAssessAndSubmit() {
    if (!application) return;
    setError('');
    try {
      await api(`/api/v1/applications/${application.id}/affordability`, {
        method: 'POST',
        body: JSON.stringify({ monthlyIncomePeso: Number(income), existingDebtsPeso: Number(debts), livingExpensesPeso: Number(expenses) }),
      }, token);
      const submitted = await api<LoanApplication>(`/api/v1/applications/${application.id}/submit`, { method: 'POST', body: '{}' }, token);
      setApplication(submitted);
      if (submitted.disclosureId) {
        setDisclosure(await api<Disclosure>(`/api/v1/pricing/disclosures/${submitted.disclosureId}`, undefined, token));
      }
    } catch (err) {
      fail(err);
    }
  }

  async function onAcknowledge() {
    if (!disclosure) return;
    setError('');
    try {
      setDisclosure(await api<Disclosure>(`/api/v1/pricing/disclosures/${disclosure.id}/acknowledge`, { method: 'POST', body: '{}' }, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onPay() {
    setError('');
    try {
      const intent = await api<{ id: string; providerRef: string; status: string }>('/api/v1/payments/intents', {
        method: 'POST',
        body: JSON.stringify({
          loanAccountId: payLoanId,
          amountPeso: Number(payAmount),
          channel: 'gcash',
          idempotencyKey: `web-${Date.now()}`,
        }),
      }, token);
      setPayments(await api<Payment[]>(`/api/v1/payments?loanAccountId=${payLoanId}`, undefined, token));
      setError(`Intent ${intent.id} created (${intent.status}) — provider/staff verification completes it. A screenshot is never proof.`);
    } catch (err) {
      fail(err);
    }
  }

  async function onCheckout(paymentId: string) {
    setError('');
    try {
      const session = await api<{ checkoutUrl: string }>(`/api/v1/payments/${paymentId}/checkout-session`, {
        method: 'POST',
        body: JSON.stringify({ successUrl: window.location.href }),
      }, token);
      window.open(session.checkoutUrl, '_blank', 'noopener');
    } catch (err) {
      fail(err);
    }
  }

  async function onCreateFinancing(itemId: string) {
    setError('');
    try {
      await api('/api/v1/items/financings', {
        method: 'POST',
        body: JSON.stringify({ entityId, catalogItemId: itemId, months: Number(finMonths) }),
      }, token);
      setFinancings(await api<ItemFinancing[]>('/api/v1/items/financings', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onConfirmDelivery(id: string) {
    setError('');
    try {
      await api(`/api/v1/items/financings/${id}/deliver`, { method: 'POST', body: '{}' }, token);
      setFinancings(await api<ItemFinancing[]>('/api/v1/items/financings', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onComplaint(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/v1/complaints', {
        method: 'POST',
        body: JSON.stringify({ entityId, category: 'General (web)', message: complaintText }),
      }, token);
      setComplaintText('');
      setMyComplaints(await api('/api/v1/complaints', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div className="wrap">
      <header className="topbar">
        <span className="brand"><span className="mark">M</span> Marketplace Lending</span>
        <span className="tag">SAMPLE · API {health || '…'}</span>
      </header>

      {error ? <p className="error" role="alert">{error}</p> : null}

      {!me ? (
        <section className="card" style={{ maxWidth: 460 }}>
          <h2>Sign in with a one-time code</h2>
          <p className="small">Sandbox mode returns the code on screen. In production it arrives by SMS.</p>
          <form onSubmit={onRequestOtp}>
            <label>Mobile number <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} required autoComplete="tel" /></label>
            <button className="btn btn-primary" type="submit" disabled={busy}>Send code</button>
          </form>
          {sandboxCode ? <p className="small" style={{ marginTop: '.7rem' }}>Sandbox code: <strong>{sandboxCode}</strong></p> : null}
          <form onSubmit={onVerify} style={{ marginTop: '1rem' }}>
            <label>One-time code <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required /></label>
            <button className="btn btn-primary" type="submit" disabled={busy}>Verify &amp; sign in</button>
          </form>
        </section>
      ) : (
        <>
          <section className="card">
            <h2>Kumusta, {me.displayName}</h2>
            <p className="small">Roles: {me.roles.join(', ')} · Entity: {entityId}</p>
          </section>

          <section className="card">
            <h2>Identity documents</h2>
            <p className="small">Upload a clear photo/scan (PNG, JPEG, or PDF, max 5 MB). Staff verify each file; rejected documents can be re-uploaded.</p>
            <label>Document type
              <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="gov_id">Government ID</option>
                <option value="selfie">Selfie with ID</option>
                <option value="proof_of_income">Proof of income</option>
                <option value="proof_of_address">Proof of address</option>
                <option value="business_permit">Business permit</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>File <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => void onDocFile(e.target.files?.[0] ?? null)} /></label>
            {docFile ? <p className="small">Selected: {docFile.fileName}</p> : null}
            <button className="btn btn-primary" type="button" onClick={onUploadDoc}>Upload document</button>
            <div className="stack" style={{ marginTop: '.7rem' }}>
              {myDocs.map((d) => (
                <p className="small" key={d.id}>
                  <strong>{d.docType}</strong> · {d.fileName}<span className="pill">{d.status}</span>
                  {d.rejectionReason ? <span> · Reason: {d.rejectionReason}</span> : null}
                </p>
              ))}
              {myDocs.length === 0 ? <p className="small">No documents uploaded yet.</p> : null}
            </div>
          </section>

          <section className="card">
            <h2>Privacy center</h2>
            {notice ? (
              <>
                <p><strong>{notice.title}</strong> <span className="pill">v{notice.version}</span></p>
                <p className="small">{notice.body}</p>
              </>
            ) : <p className="small">No active privacy notice for this entity.</p>}
            <div className="stack" style={{ marginTop: '.6rem' }}>
              {consents.map((c) => (
                <div className="topbar" key={c.purpose}>
                  <span><strong>{c.purpose.replace(/_/g, ' ')}</strong> <span className="pill">{c.granted ? 'Granted' : 'Not granted'}</span></span>
                  <button className="btn btn-ghost" type="button" onClick={() => void onSetConsent(c.purpose, !c.granted)}>
                    {c.granted ? 'Withdraw' : 'Grant'}
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={onSubmitPrivacyRequest} style={{ marginTop: '.8rem' }}>
              <label>Request type
                <select value={reqType} onChange={(e) => setReqType(e.target.value)}>
                  <option value="access">Access my data</option>
                  <option value="rectification">Correct my data</option>
                  <option value="erasure">Request erasure</option>
                  <option value="portability">Data portability</option>
                  <option value="objection">Object to processing</option>
                </select>
              </label>
              <label>Message (optional) <input value={reqMessage} onChange={(e) => setReqMessage(e.target.value)} placeholder="Anything we should know" /></label>
              <button className="btn btn-primary" type="submit">Submit privacy request</button>
            </form>
            <div className="stack" style={{ marginTop: '.7rem' }}>
              {privacyReqs.map((r) => (
                <p className="small" key={r.id}>
                  {r.id} · <strong>{r.type}</strong> · {r.status} · due {new Date(r.dueAt).toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              ))}
              {privacyReqs.length === 0 ? <p className="small">No privacy requests yet.</p> : null}
            </div>
          </section>

          <section className="card">
            <h2>Quote &amp; apply (cash loan)</h2>
            <label>Product
              <select value={productId} onChange={(e) => setProductId(e.target.value)}>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label>Amount (PHP) <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
            <label>Term (months) <input inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} /></label>
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" type="button" onClick={onQuote}>Get quote</button>
              <button className="btn btn-primary" type="button" onClick={onCreateDraft}>Start application</button>
            </div>
            {quote ? (
              <dl className="kv" style={{ marginTop: '.8rem' }}>
                <div className="row"><dt>Total payable (estimate)</dt><dd>{peso(quote.totalPayablePeso)}</dd></div>
                <div className="row"><dt>Finance charge</dt><dd>{peso(quote.financeChargePeso)}</dd></div>
                <div className="row"><dt>First monthly payment</dt><dd>{peso(quote.monthlyPaymentPeso)}</dd></div>
                <div className="row"><dt>EIR (monthly)</dt><dd>{quote.eirMonthlyPercent}%</dd></div>
                <div className="row"><dt>MC 14 covered</dt><dd>{quote.coverage.covered ? 'Yes' : 'No'}</dd></div>
                <div className="row"><dt>Ceilings OK</dt><dd>{quote.caps.allowed ? 'Yes' : quote.caps.violations.join(' ')}</dd></div>
              </dl>
            ) : null}
            {application ? (
              <div className="stack" style={{ marginTop: '1rem' }}>
                <p className="small">Application {application.id} · {application.status}{application.rejectionReason ? ` · ${application.rejectionReason}` : ''}</p>
                <label>Monthly income (PHP) <input inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
                <label>Existing debts (PHP) <input inputMode="decimal" value={debts} onChange={(e) => setDebts(e.target.value)} /></label>
                <label>Living expenses (PHP) <input inputMode="decimal" value={expenses} onChange={(e) => setExpenses(e.target.value)} /></label>
                <button className="btn btn-primary" type="button" onClick={onAssessAndSubmit}>Assess affordability &amp; submit</button>
                {disclosure ? (
                  <>
                    <p className="small">Frozen disclosure: total {peso(disclosure.totalPayablePeso)} · finance charge {peso(disclosure.financeChargePeso)} · EIR {disclosure.eirMonthlyPercent}%/mo · acknowledged: {disclosure.acknowledgedAt ? 'Yes' : 'No'}</p>
                    {!disclosure.acknowledgedAt ? <button className="btn btn-ghost" type="button" onClick={onAcknowledge}>Acknowledge disclosure</button> : null}
                  </>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="card">
            <h2>My loans &amp; payments</h2>
            {loans.length === 0 ? <p className="small">No loans yet. Approved applications appear here after staff disbursement confirmation.</p> : (
              <>
                <label>Loan
                  <select value={payLoanId} onChange={(e) => setPayLoanId(e.target.value)}>
                    {loans.map((l) => <option key={l.id} value={l.id}>{l.id} · {peso(l.principalPeso)} · {l.status}</option>)}
                  </select>
                </label>
                <label>Amount (PHP) <input inputMode="decimal" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
                <button className="btn btn-primary" type="button" onClick={onPay}>Create payment intent (GCash)</button>
                <p className="small" style={{ marginTop: '.5rem' }}>Created intents stay pending until the provider/staff verifies them — a screenshot is never proof of payment.</p>
                <div className="stack" style={{ marginTop: '.6rem' }}>
                  {payments.map((p) => (
                    <div className="topbar" key={p.id}>
                      <span className="small">{p.providerRef} · {peso(p.amountPeso)} · {p.status}</span>
                      {p.status === 'pending' ? (
                        <button className="btn btn-ghost" type="button" onClick={() => void onCheckout(p.id)}>Pay via checkout</button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="card">
            <h2>Item installments</h2>
            <label>Term (months)
              <select value={finMonths} onChange={(e) => setFinMonths(e.target.value)}>
                <option value="6">6</option><option value="12">12</option><option value="18">18</option><option value="24">24</option>
              </select>
            </label>
            <div className="stack">
              {items.map((it) => (
                <div className="topbar" key={it.id}>
                  <span><strong>{it.name}</strong><br /><span className="small">{peso(it.cashPricePeso)} · stock {it.stock}</span></span>
                  <button className="btn btn-ghost" type="button" disabled={it.stock <= 0} onClick={() => void onCreateFinancing(it.id)}>
                    {it.stock <= 0 ? 'Out of stock' : 'Apply'}
                  </button>
                </div>
              ))}
            </div>
            {financings.length > 0 ? (
              <div className="stack" style={{ marginTop: '.8rem' }}>
                <strong>My financings</strong>
                {financings.map((f) => (
                  <div className="topbar" key={f.id}>
                    <span className="small">{f.id} · {f.status}</span>
                    {f.status === 'pending_delivery' ? <button className="btn btn-ghost" type="button" onClick={() => void onConfirmDelivery(f.id)}>Confirm delivery</button> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <section className="card">
            <h2>Notifications</h2>
            {notifs.length === 0 ? <p className="small">No notifications yet. Application, disbursement, and payment updates appear here.</p> : (
              <>
                <button className="btn btn-ghost" type="button" onClick={onReadAllNotifs}>Mark all read</button>
                <div className="stack" style={{ marginTop: '.6rem' }}>
                  {notifs.map((n) => (
                    <div className="topbar" key={n.id}>
                      <span><strong>{n.title}</strong>{n.readAt ? null : <span className="pill">New</span>}<br /><span className="small">{n.body}</span></span>
                      {!n.readAt ? <button className="btn btn-ghost" type="button" onClick={() => void onReadNotif(n.id)}>Mark read</button> : null}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="card">
            <h2>Help &amp; complaints</h2>
            <form onSubmit={onComplaint}>
              <label>Message <input value={complaintText} onChange={(e) => setComplaintText(e.target.value)} required placeholder="Tell us what happened" /></label>
              <button className="btn btn-primary" type="submit">Send complaint</button>
            </form>
            <div className="stack" style={{ marginTop: '.6rem' }}>
              {myComplaints.map((c) => <p className="small" key={c.id}>{c.id} · {c.category} · {c.status}</p>)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
