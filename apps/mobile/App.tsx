import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';

// Sandbox API base. Android emulator: http://10.0.2.2:4000/api/v1 — physical device: LAN IP of dev machine.
const API_BASE = 'http://127.0.0.1:4000/api/v1';

interface Me {
  id: string;
  displayName: string;
  roles: string[];
  entityIds: string[];
}

interface Product {
  id: string;
  name: string;
  kind: string;
}

interface Quote {
  totalPayablePeso: string;
  financeChargePeso: string;
  monthlyPaymentPeso: string;
  eirMonthlyPercent: string;
  caps: { allowed: boolean; violations: string[] };
}

interface LoanApplication {
  id: string;
  status: string;
  disclosureId?: string;
  rejectionReason?: string;
}

interface Disclosure {
  id: string;
  totalPayablePeso: string;
  acknowledgedAt?: string;
}

interface Loan {
  id: string;
  principalPeso: string;
  months: number;
  status: string;
}

interface PaymentRow {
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

interface ConsentState {
  purpose: string;
  granted: boolean;
  noticeVersion: string | null;
}

interface PrivacyNotice {
  version: string;
  title: string;
  body: string;
}

interface PrivacyRequestRow {
  id: string;
  type: string;
  status: string;
  dueAt: string;
}

interface KycDocumentRow {
  id: string;
  docType: string;
  fileName: string;
  status: string;
  rejectionReason?: string;
}

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt?: string;
}

async function api<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(body.message ?? `Request failed (${res.status})`);
  return body as T;
}

const peso = (v: string | number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(Number(v));

function Field(props: { label: string; value: string; onChangeText: (v: string) => void; keyboardType?: 'default' | 'numeric' | 'phone-pad'; secureTextEntry?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        keyboardType={props.keyboardType ?? 'default'}
        secureTextEntry={props.secureTextEntry}
        autoCapitalize="none"
      />
    </View>
  );
}

function Btn(props: { title: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable style={[styles.btn, props.primary ? styles.btnPrimary : styles.btnGhost]} onPress={props.onPress} accessibilityRole="button">
      <Text style={[styles.btnText, props.primary ? styles.btnTextPrimary : styles.btnTextGhost]}>{props.title}</Text>
    </Pressable>
  );
}

export default function App() {
  const [health, setHealth] = useState('checking…');
  const [mobile, setMobile] = useState('+639175550142');
  const [code, setCode] = useState('');
  const [sandboxCode, setSandboxCode] = useState('');
  const [token, setToken] = useState('');
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');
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
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [payLoanId, setPayLoanId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [financings, setFinancings] = useState<ItemFinancing[]>([]);
  const [finMonths, setFinMonths] = useState('12');
  const [consents, setConsents] = useState<ConsentState[]>([]);
  const [notice, setNotice] = useState<PrivacyNotice | null>(null);
  const [privacyReqs, setPrivacyReqs] = useState<PrivacyRequestRow[]>([]);
  const [reqType, setReqType] = useState('access');
  const [reqMessage, setReqMessage] = useState('');
  const [docType, setDocType] = useState('gov_id');
  const [myDocs, setMyDocs] = useState<KycDocumentRow[]>([]);

  const [complaintText, setComplaintText] = useState('');
  const [myComplaints, setMyComplaints] = useState<Array<{ id: string; category: string; status: string }>>([]);
  const [notifs, setNotifs] = useState<NotificationRow[]>([]);

  const entityId = me?.entityIds[0] ?? '';
  const fail = (err: unknown) => setError(err instanceof Error ? err.message : 'Request failed');

  useEffect(() => {
    api<{ status: string }>('/health')
      .then((h) => setHealth(h.status))
      .catch(() => setHealth('unreachable — is the API running?'));
  }, []);

  async function loadData(tk: string, entId: string) {
    const [prods, loanList, catalog, fins, consentStates, currentNotice, reqs, comps, docs, notifList] = await Promise.all([
      api<Product[]>(`/pricing/products?entityId=${entId}`, undefined, tk),
      api<Loan[]>('/loans', undefined, tk),
      api<CatalogItem[]>('/items/catalog', undefined, tk),
      api<ItemFinancing[]>('/items/financings', undefined, tk),
      api<ConsentState[]>(`/identity/consents/current?entityId=${entId}`, undefined, tk),
      api<PrivacyNotice | null>(`/identity/privacy-notices/current?entityId=${entId}`, undefined, tk),
      api<PrivacyRequestRow[]>('/identity/privacy-requests', undefined, tk),
      api<Array<{ id: string; category: string; status: string }>>('/complaints', undefined, tk),
      api<KycDocumentRow[]>(`/identity/documents?entityId=${entId}`, undefined, tk),
      api<NotificationRow[]>('/notifications', undefined, tk),
    ]);
    setProducts(prods);
    setProductId(prods[0]?.id ?? '');
    setLoans(loanList);
    setPayLoanId(loanList[0]?.id ?? '');
    setItems(catalog);
    setFinancings(fins);
    setConsents(consentStates);
    setNotice(currentNotice);
    setPrivacyReqs(reqs);
    setMyComplaints(comps);
    setMyDocs(docs);
    setNotifs(notifList);
  }

  async function onPickAndUploadDocument() {
    setError('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/png', 'image/jpeg', 'application/pdf'],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 5 * 1024 * 1024) {
        setError('File must be 5 MB or smaller.');
        return;
      }
      const contentType = asset.mimeType ?? '';
      if (!['image/png', 'image/jpeg', 'application/pdf'].includes(contentType)) {
        setError('Use a PNG, JPEG, or PDF file.');
        return;
      }
      const contentBase64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await api('/identity/documents', {
        method: 'POST',
        body: JSON.stringify({ entityId, docType, fileName: asset.name, contentType, contentBase64 }),
      }, token);
      setMyDocs(await api<KycDocumentRow[]>(`/identity/documents?entityId=${entityId}`, undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onCreatePaymentIntent() {
    setError('');
    try {
      await api('/payments/intents', {
        method: 'POST',
        body: JSON.stringify({ loanAccountId: payLoanId, amountPeso: Number(payAmount), channel: 'gcash', idempotencyKey: `mob-${Date.now()}` }),
      }, token);
      setPayments(await api<PaymentRow[]>(`/payments?loanAccountId=${payLoanId}`, undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onCheckoutPayment(paymentId: string) {
    setError('');
    try {
      const session = await api<{ checkoutUrl: string }>(`/payments/${paymentId}/checkout-session`, { method: 'POST', body: '{}' }, token);
      await Linking.openURL(session.checkoutUrl);
    } catch (err) {
      fail(err);
    }
  }

  async function onCreateFinancing(itemId: string) {
    setError('');
    try {
      await api('/items/financings', {
        method: 'POST',
        body: JSON.stringify({ entityId, catalogItemId: itemId, months: Number(finMonths) }),
      }, token);
      setFinancings(await api<ItemFinancing[]>('/items/financings', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onConfirmDelivery(id: string) {
    setError('');
    try {
      await api(`/items/financings/${id}/deliver`, { method: 'POST', body: '{}' }, token);
      setFinancings(await api<ItemFinancing[]>('/items/financings', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onSetConsent(purpose: string, granted: boolean) {
    setError('');
    try {
      await api('/identity/consents', { method: 'POST', body: JSON.stringify({ entityId, purpose, granted }) }, token);
      setConsents(await api<ConsentState[]>(`/identity/consents/current?entityId=${entityId}`, undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onSubmitPrivacyRequest() {
    setError('');
    try {
      await api('/identity/privacy-requests', {
        method: 'POST',
        body: JSON.stringify({ entityId, type: reqType, message: reqMessage || undefined }),
      }, token);
      setReqMessage('');
      setPrivacyReqs(await api<PrivacyRequestRow[]>('/identity/privacy-requests', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onSendComplaint() {
    setError('');
    try {
      await api('/complaints', {
        method: 'POST',
        body: JSON.stringify({ entityId, category: 'General (mobile)', message: complaintText }),
      }, token);
      setComplaintText('');
      setMyComplaints(await api('/complaints', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onReadNotif(id: string) {
    setError('');
    try {
      await api(`/notifications/${id}/read`, { method: 'POST', body: '{}' }, token);
      setNotifs(await api<NotificationRow[]>('/notifications', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onReadAllNotifs() {
    setError('');
    try {
      await api('/notifications/read-all', { method: 'POST', body: '{}' }, token);
      setNotifs(await api<NotificationRow[]>('/notifications', undefined, token));
    } catch (err) {
      fail(err);
    }
  }

  async function onRequestOtp() {
    setError('');
    try {
      const res = await api<{ sandboxCode?: string }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ mobile }),
      });
      setSandboxCode(res.sandboxCode ?? '');
    } catch (err) {
      fail(err);
    }
  }

  async function onVerify() {
    setError('');
    try {
      const res = await api<{ accessToken: string; user: Me }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ mobile, code }),
      });
      setToken(res.accessToken);
      setMe(res.user);
      await loadData(res.accessToken, res.user.entityIds[0] ?? '');
    } catch (err) {
      fail(err);
    }
  }

  async function onQuote() {
    setError('');
    try {
      setQuote(await api<Quote>('/pricing/quote', {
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
      const app = await api<LoanApplication>('/applications', {
        method: 'POST',
        body: JSON.stringify({ entityId, productId, amountPeso: Number(amount), months: Number(months), purpose: 'Mobile (SAMPLE)' }),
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
      await api(`/applications/${application.id}/affordability`, {
        method: 'POST',
        body: JSON.stringify({ monthlyIncomePeso: Number(income), existingDebtsPeso: Number(debts), livingExpensesPeso: Number(expenses) }),
      }, token);
      const submitted = await api<LoanApplication>(`/applications/${application.id}/submit`, { method: 'POST', body: '{}' }, token);
      setApplication(submitted);
      if (submitted.disclosureId) {
        setDisclosure(await api<Disclosure>(`/pricing/disclosures/${submitted.disclosureId}`, undefined, token));
      }
    } catch (err) {
      fail(err);
    }
  }

  async function onAcknowledge() {
    if (!disclosure) return;
    setError('');
    try {
      setDisclosure(await api<Disclosure>(`/pricing/disclosures/${disclosure.id}/acknowledge`, { method: 'POST', body: '{}' }, token));
    } catch (err) {
      fail(err);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>Marketplace Lending (SAMPLE)</Text>
      <Text style={styles.sub}>API health: {health}</Text>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}

      {!me ? (
        <View style={styles.card}>
          <Text style={styles.h2}>Sign in with a one-time code</Text>
          <Text style={styles.small}>Sandbox mode returns the code on screen. In production it arrives by SMS.</Text>
          <Field label="Mobile number" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
          <Btn title="Send code" onPress={onRequestOtp} />
          {sandboxCode ? <Text style={styles.small}>Sandbox code: {sandboxCode}</Text> : null}
          <Field label="One-time code" value={code} onChangeText={setCode} keyboardType="numeric" />
          <Btn title="Verify & sign in" onPress={onVerify} primary />
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.h2}>Kumusta, {me.displayName}</Text>
            <Text style={styles.small}>Roles: {me.roles.join(', ')}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Quote & apply</Text>
            <Text style={styles.label}>Product</Text>
            <View style={styles.rowWrap}>
              {products.map((p) => (
                <Pressable
                  key={p.id}
                  style={[styles.chip, productId === p.id ? styles.chipActive : null]}
                  onPress={() => setProductId(p.id)}
                  accessibilityRole="button"
                >
                  <Text style={productId === p.id ? styles.chipTextActive : undefined}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Amount (PHP)" value={amount} onChangeText={setAmount} keyboardType="numeric" />
            <Field label="Term (months)" value={months} onChangeText={setMonths} keyboardType="numeric" />
            <View style={styles.rowWrap}>
              <Btn title="Get quote" onPress={onQuote} />
              <Btn title="Start application" onPress={onCreateDraft} primary />
            </View>
            {quote ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.kv}>Total payable: {peso(quote.totalPayablePeso)}</Text>
                <Text style={styles.kv}>Finance charge: {peso(quote.financeChargePeso)}</Text>
                <Text style={styles.kv}>First monthly: {peso(quote.monthlyPaymentPeso)}</Text>
                <Text style={styles.kv}>EIR (monthly): {quote.eirMonthlyPercent}%</Text>
                <Text style={styles.kv}>Ceilings OK: {quote.caps.allowed ? 'Yes' : quote.caps.violations.join(' ')}</Text>
              </View>
            ) : null}
            {application ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.small}>Application {application.id} · {application.status}{application.rejectionReason ? ` · ${application.rejectionReason}` : ''}</Text>
                <Field label="Monthly income (PHP)" value={income} onChangeText={setIncome} keyboardType="numeric" />
                <Field label="Existing debts (PHP)" value={debts} onChangeText={setDebts} keyboardType="numeric" />
                <Field label="Living expenses (PHP)" value={expenses} onChangeText={setExpenses} keyboardType="numeric" />
                <Btn title="Assess affordability & submit" onPress={onAssessAndSubmit} primary />
                {disclosure ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={styles.small}>
                      Frozen disclosure: total {peso(disclosure.totalPayablePeso)} · acknowledged: {disclosure.acknowledgedAt ? 'Yes' : 'No'}
                    </Text>
                    {!disclosure.acknowledgedAt ? <Btn title="Acknowledge disclosure" onPress={onAcknowledge} /> : null}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>My loans</Text>
            {loans.length === 0 ? (
              <Text style={styles.small}>No loans yet. Approved applications appear here after staff disbursement confirmation.</Text>
            ) : (
              loans.map((l) => (
                <Text key={l.id} style={styles.kv}>{l.id} · {peso(l.principalPeso)} · {l.months} mo · {l.status}</Text>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Payments</Text>
            {loans.length === 0 ? <Text style={styles.small}>No active loans to pay yet.</Text> : (
              <>
                <View style={styles.rowWrap}>
                  {loans.map((l) => (
                    <Pressable key={l.id} style={[styles.chip, payLoanId === l.id ? styles.chipActive : null]} onPress={() => setPayLoanId(l.id)} accessibilityRole="button">
                      <Text style={payLoanId === l.id ? styles.chipTextActive : undefined}>{l.id}</Text>
                    </Pressable>
                  ))}
                </View>
                <Field label="Amount (PHP)" value={payAmount} onChangeText={setPayAmount} keyboardType="numeric" />
                <Btn title="Create payment intent (GCash)" onPress={onCreatePaymentIntent} primary />
                <Text style={styles.small}>Intents stay pending until the provider/staff verifies them — a screenshot is never proof of payment.</Text>
                {payments.map((p) => (
                  <View key={p.id} style={styles.rowBetween}>
                    <Text style={styles.kv}>{p.providerRef} · {peso(p.amountPeso)} · {p.status}</Text>
                    {p.status === 'pending' ? <Btn title="Pay via checkout" onPress={() => void onCheckoutPayment(p.id)} /> : null}
                  </View>
                ))}
              </>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Item installments</Text>
            <View style={styles.rowWrap}>
              {['6', '12', '18', '24'].map((m) => (
                <Pressable key={m} style={[styles.chip, finMonths === m ? styles.chipActive : null]} onPress={() => setFinMonths(m)} accessibilityRole="button">
                  <Text style={finMonths === m ? styles.chipTextActive : undefined}>{m} mo</Text>
                </Pressable>
              ))}
            </View>
            {items.map((it) => (
              <View key={it.id} style={styles.rowBetween}>
                <Text style={styles.kv}>{it.name} · {peso(it.cashPricePeso)} · stock {it.stock}</Text>
                {it.stock > 0 ? (
                  <Btn title="Apply" onPress={() => void onCreateFinancing(it.id)} />
                ) : (
                  <Text style={styles.small}>Out of stock</Text>
                )}
              </View>
            ))}
            {financings.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.label}>My financings</Text>
                {financings.map((f) => (
                  <View key={f.id} style={styles.rowBetween}>
                    <Text style={styles.kv}>{f.id} · {f.status}</Text>
                    {f.status === 'pending_delivery' ? <Btn title="Confirm delivery" onPress={() => void onConfirmDelivery(f.id)} /> : null}
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Privacy center</Text>
            {notice ? (
              <>
                <Text style={styles.kv}>{notice.title} (v{notice.version})</Text>
                <Text style={styles.small}>{notice.body}</Text>
              </>
            ) : <Text style={styles.small}>No active privacy notice for this entity.</Text>}
            {consents.map((c) => (
              <View key={c.purpose} style={styles.rowBetween}>
                <Text style={styles.kv}>{c.purpose.replace(/_/g, ' ')}: {c.granted ? 'Granted' : 'Not granted'}</Text>
                <Btn title={c.granted ? 'Withdraw' : 'Grant'} onPress={() => void onSetConsent(c.purpose, !c.granted)} />
              </View>
            ))}
            <View style={styles.rowWrap}>
              {['access', 'rectification', 'erasure', 'portability', 'objection'].map((t) => (
                <Pressable key={t} style={[styles.chip, reqType === t ? styles.chipActive : null]} onPress={() => setReqType(t)} accessibilityRole="button">
                  <Text style={reqType === t ? styles.chipTextActive : undefined}>{t}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Message (optional)" value={reqMessage} onChangeText={setReqMessage} />
            <Btn title="Submit privacy request" onPress={onSubmitPrivacyRequest} primary />
            {privacyReqs.map((r) => (
              <Text key={r.id} style={styles.kv}>{r.id} · {r.type} · {r.status} · due {new Date(r.dueAt).toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' })}</Text>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Identity documents</Text>
            <Text style={styles.small}>Upload a clear photo/scan (PNG, JPEG, or PDF, max 5 MB). Staff verify each file; rejected documents can be re-uploaded.</Text>
            <View style={styles.rowWrap}>
              {[
                ['gov_id', 'Government ID'],
                ['selfie', 'Selfie with ID'],
                ['proof_of_income', 'Proof of income'],
                ['proof_of_address', 'Proof of address'],
                ['business_permit', 'Business permit'],
                ['other', 'Other'],
              ].map(([value, label]) => (
                <Pressable key={value} style={[styles.chip, docType === value ? styles.chipActive : null]} onPress={() => setDocType(value)} accessibilityRole="button">
                  <Text style={docType === value ? styles.chipTextActive : undefined}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Btn title="Pick file & upload" onPress={onPickAndUploadDocument} primary />
            {myDocs.map((d) => (
              <Text key={d.id} style={styles.kv}>{d.docType} · {d.fileName} · {d.status}{d.rejectionReason ? ` · ${d.rejectionReason}` : ''}</Text>
            ))}
            {myDocs.length === 0 ? <Text style={styles.small}>No documents uploaded yet.</Text> : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Notifications</Text>
            {notifs.length === 0 ? (
              <Text style={styles.small}>No notifications yet. Application, disbursement, and payment updates appear here.</Text>
            ) : (
              <>
                <Btn title="Mark all read" onPress={onReadAllNotifs} />
                {notifs.map((n) => (
                  <View key={n.id} style={styles.rowBetween}>
                    <Text style={styles.kv}>{n.title}{n.readAt ? '' : ' · New'}</Text>
                    {!n.readAt ? <Btn title="Mark read" onPress={() => void onReadNotif(n.id)} /> : null}
                  </View>
                ))}
              </>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.h2}>Help & complaints</Text>
            <Field label="Message" value={complaintText} onChangeText={setComplaintText} />
            <Btn title="Send complaint" onPress={onSendComplaint} primary />
            {myComplaints.map((c) => (
              <Text key={c.id} style={styles.kv}>{c.id} · {c.category} · {c.status}</Text>
            ))}
          </View>
        </>
      )}
      <StatusBar style="dark" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, gap: 16, backgroundColor: '#f8f2e4', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '700', color: '#2b1b16' },
  sub: { fontSize: 15, color: '#6f5a4e' },
  h2: { fontSize: 18, fontWeight: '600', color: '#2b1b16', marginBottom: 8 },
  small: { fontSize: 14, color: '#6f5a4e', marginBottom: 8 },
  error: { fontSize: 15, fontWeight: '600', color: '#9c2b21' },
  card: { backgroundColor: '#fffdf6', borderColor: '#e7d7b4', borderWidth: 1, borderRadius: 14, padding: 16, gap: 8 },
  field: { gap: 4, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', color: '#2b1b16' },
  input: {
    minHeight: 48,
    borderColor: '#cbb27f',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fffdf6',
    fontSize: 16,
    color: '#2b1b16',
  },
  btn: { minHeight: 48, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  btnPrimary: { backgroundColor: '#8f1d22' },
  btnGhost: { borderColor: '#cbb27f', borderWidth: 1 },
  btnText: { fontWeight: '600', fontSize: 16 },
  btnTextPrimary: { color: '#ffffff' },
  btnTextGhost: { color: '#2b1b16' },
  chip: { borderColor: '#cbb27f', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: '#8f1d22', borderColor: '#8f1d22' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  kv: { fontSize: 15, color: '#2b1b16', paddingVertical: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 4 },
});
