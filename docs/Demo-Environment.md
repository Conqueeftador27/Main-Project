# Demo Environment Guide (SAMPLE)

This guide explains how to explore the interactive Marketplace Lending Portal demo. All data is fictional and runs in the in-memory sandbox; nothing connects to real payment providers or financial institutions.

## Sign in

- Open the portal at `http://127.0.0.1:5173` (API at `http://127.0.0.1:4000/api/v1`).
- Every SAMPLE employee account uses the demo password `Demo123!`.
- Switch employees from **Access Control → Demo user switcher** (authorized demo administrators only). The switcher signs you in as the selected sample employee and their permissions apply immediately.

| Username | Employee | Role |
|---|---|---|
| `superadmin` | Sofia Ramirez | Super Administrator (both entities) |
| `sysadmin` | Marco Villanueva | System Administrator |
| `branchmanager` | Bianca Santos | Branch Manager |
| `loanofficer` | Paolo Reyes | Loan Officer |
| `investigator` | Elena Garcia | Credit Investigator |
| `kycofficer` | Kristine Bautista | KYC Officer |
| `analyst` | Rafael Mendoza | Credit Analyst |
| `seniorapprover` | Camila Torres | Senior Approver |
| `cashier` | Jasmine Lim | Cashier / Disbursement |
| `collector` | Dennis Aquino | Collection Officer |
| `auditor` | Victor Tan | Auditor |
| `dpo` | Data Protection Officer | Data Protection Officer |

The Foundation Admin (`admin` / `Admin123!`) additionally holds the original sandbox seed accounts.

## Entities and data

Two sample entities are seeded: `ent_sec_sample` (Marketplace Lending Corp.) and `ent_coop_sample` (Sample Multipurpose Cooperative). The Super Administrator covers both; other demo employees are scoped to the SEC entity, so the entity filter changes what they see.

Seeded records stay consistent across modules: the same borrowers, references (`CL-2026-xxx`, `AF-2026-xxx`) and amounts appear in Applications, Workflow, KYC, Loans, Payments, Collections, Complaints, Privacy, Reports and the Audit Trail.

## The five end-to-end scenarios

### 1. Successful cash loan
1. Sign in as `loanofficer` → **Workflow** → create a cash loan (₱20,000, 6 months) for a borrower.
2. Submit it for investigation.
3. As `investigator`, record the investigation as *Verified* with comments.
4. As `analyst`, record a *Recommend* evaluation.
5. As `branchmanager`, approve (amount is within the ₱50,000 branch authority).
6. As `cashier`, disburse the loan.
7. Open **Loans** to see the account and repayment schedule, then record the first installment in **Workflow** (detail → Record payment).
8. Check the updated balance, the demo receipt in **Payments**, and the timeline entries.

### 2. Appliance installment financing
1. As `loanofficer`, create an *Appliance / Gadget Financing* application for a Samsung Smart TV at ₱35,000 with 12 months.
2. The down payment (20% = ₱7,000) and financed amount (₱28,000) are calculated by the backend.
3. Complete investigation and evaluation, then obtain approval (`branchmanager`; `seniorapprover` above ₱30,000 financed).
4. As `cashier`, confirm the down payment, then release the unit.
5. Record installments in Workflow and watch the balance in Loans/Payments.

### 3. Rejected loan application
1. Create and submit a cash loan as `loanofficer`.
2. Complete investigation with *Flagged* findings (returns the application), or continue to the manager.
3. As `branchmanager` (or `seniorapprover`), choose **Reject** and enter a required reason.
4. The rejection reason appears in the detail view, the timeline, and the *Rejected Loan Report*.

### 4. Overdue loan collection
1. Sign in as `collector` and open **Collections**.
2. Select an overdue account (for example `AF-2026-005` or `CL-2026-010`).
3. Log a call attempt with a **promise to pay** date and amount.
4. Log another attempt and tick **Escalate**.
5. Record a partial payment in Workflow as `cashier`; the outstanding balance and collection history update.

### 5. Customer complaint
1. Open **Complaints** (staff users with complaint access).
2. Acknowledge a received complaint (e.g. *Payment Not Reflected*).
3. Suspend charges if applicable, escalate or resolve with a resolution note.
4. Every action is written to the Audit Trail under the complaint's record id.

## Demo reset

**Access Control → Reset demo data** (requires `settings:manage`, e.g. `sysadmin`) restores the original SAMPLE dataset after a confirmation dialog: applications, loans, payments, collections, complaints, privacy requests, roles and assignments. System configuration and application code are preserved, and existing sign-in sessions remain valid.

## Notes

- All authority limits are SAMPLE values pending Decision D-09.
- Reports export as CSV and can be printed (the browser print dialog can save PDF).
- KYC documents are clearly labeled fictional previews; no real identity documents are used.
