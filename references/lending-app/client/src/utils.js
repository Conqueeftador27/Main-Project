const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function money(cents) {
  if (cents === null || cents === undefined) return '—';
  return moneyFmt.format(cents / 100);
}
export function moneyFromInput(dollars) { return Math.round(Number(dollars || 0) * 100); }
export function fmtDate(iso) { return iso ? dateFmt.format(new Date(iso)) : '—'; }

export const STATUS_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  active: 'Active',
  paid: 'Paid',
};

/** Client mirror of the server amortisation, for instant preview only.
 *  The server recomputes authoritatively on every submission. */
export function calcPreview(principalCents, annualRatePct, termMonths) {
  const r = annualRatePct / 100 / 12;
  const monthly = r === 0
    ? Math.round(principalCents / termMonths)
    : Math.round((principalCents * r) / (1 - Math.pow(1 + r, -termMonths)));
  let balance = principalCents;
  let interest = 0;
  const schedule = [];
  for (let seq = 1; seq <= termMonths; seq += 1) {
    const interestPart = Math.round(balance * r);
    const principalPart = seq === termMonths ? balance : Math.max(0, monthly - interestPart);
    const payment = principalPart + interestPart;
    interest += interestPart;
    balance -= principalPart;
    schedule.push({ seq, principalCents: principalPart, interestCents: interestPart, paymentCents: payment });
  }
  return {
    monthlyPaymentCents: monthly,
    feeCents: Math.round(principalCents * 0.01),
    totalInterestCents: interest,
    totalPayableCents: principalCents + interest,
    schedule,
  };
}
