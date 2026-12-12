# Philippine Digital Lending Platform

A multi-entity digital lending and cooperative management platform for the
Philippine market. One shared technology platform serves two legally separate
entities — an SEC-authorized lending company and a CDA-regulated multipurpose
cooperative — with separate records, ledgers, permissions, and rules per entity.

**Status: Phase 1 approved 2026-12-06 with owner corrections — now finalizing
design (M2/M3). No application code yet.** Owner decisions: both entities
launch together; one shared person record with per-entity borrower accounts;
build team is the owner + AI solo. Coding starts only after the v1.1 design
and plan are confirmed at the approval gate before M5 (approval record in
each document's header).

## Documents (start here)

| Document | What it holds |
|---|---|
| `docs/Project-Discovery-and-Requirements.md` | Analysis, missing requirements, regulatory and financial risks |
| `docs/System-Design-and-Architecture.md` | Recommended architecture, screens, access matrix, phases |
| `docs/Database-Design.md` | Initial PostgreSQL design (tables, rules, entity isolation) |
| `docs/Development-Backlog-and-WBS.md` | Prioritized backlog and work breakdown structure |
| `docs/Decision-Log.md` | Decisions that need the owner's approval, and the approval record |

## Planned structure

```
apps/
  api/            Backend: Node.js + NestJS + TypeScript + PostgreSQL + Prisma
  admin-web/      Staff dashboard: React + Vite + TypeScript
  borrower-web/   Borrower portal:  React + Vite + TypeScript
  mobile/         Mobile app:       React Native + Expo + TypeScript
packages/         Shared code, added only when real duplication is proven
infra/            Deployment configuration (created when hosting is decided)
scripts/          Project scripts
docs/             Hand-written guides (this Phase 1 set first)
```

The app folders are intentionally empty except for `.gitkeep`. Detailed inner
folders are created per phase, after approval, so we do not lock in a wrong
structure before the design is signed off.

## Rules that do not change

- No invented interest rates, fees, limits, or eligibility rules. Sample data
  is always labeled as sample until the owner (and counsel/accountant where
  required) approves real values.
- Money is calculated with decimal arithmetic on the server — never with
  normal floating-point numbers, never only in the phone/browser.
- The two entities never share a ledger or a login scope. Every financial
  record belongs to exactly one entity.
- A payment screenshot is never proof of payment. Only verified provider
  results or authorized manual verification mark a payment successful.
- Posted financial records are never edited. Corrections go through an
  authorized reversal or adjustment, recorded in the audit trail.
- No secrets in this repository. Configuration lives in environment variables;
  `.env` files are ignored by Git.

## Next step

Phase 1 is approved with corrections (2026-12-06); the remaining decisions in
`docs/Decision-Log.md` D-04 to D-22 are answered at their milestones. Next:
finalize architecture (M2) and database design (M3), then the approval gate
before any coding (M5).
