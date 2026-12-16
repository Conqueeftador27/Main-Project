# Delivery matrix and summary (Dec 16, 2026)

Admin pages against the list checklist (Demo Standard 4.3.1 and 8.3). "Yes" means built and exercised in a headless DOM run (jsdom). It does not mean checked in a real browser.

| Page | Add | Edit | CSV | PDF | Pagination (20, 10/20/50) | Search and filters | Empty state with Clear filters | Detail | 45+ rows |
|---|---|---|---|---|---|---|---|---|---|
| Borrowers | Yes | Yes | Yes | n/a: not a document page | Yes | Yes | Yes | Yes | 48 |
| Loan applications | n/a: created in the Borrower app; staff review and decide | n/a: status changes happen in Review | Yes | n/a | Yes | Yes | Yes | Yes (Review) | 46 |
| Installment applications | n/a: same as above | n/a | Yes | n/a | Yes | Yes | Yes | Yes (Review) | 45 |
| Payments | n/a: submitted in the Borrower app | n/a: verified or rejected in Review | Yes | Yes (print view) | Yes | Yes | Yes | Yes (Review) | 51 |
| Audit log | n/a: written by the system | n/a: records are immutable | Yes | Yes (print view) | Yes | Search only | Yes | n/a: one-line records | 87 |
| Notifications | n/a: raised by borrower activity | n/a: mark as read only | Yes | n/a | Yes | Yes | Yes | Opens the related record | 87 |
| Cash loan products | Yes | Yes | No | n/a | No | No | n/a | Edit form | 3 (fixed catalog) |
| Item products | Yes | Yes | No | n/a | No | No | n/a | Edit form | 6 (fixed catalog) |
| Dashboard | n/a | n/a | Reports on More | n/a | n/a | Range and branch filters | n/a | n/a | n/a |

## Checked
- Store tests: 11 of 11 pass (`npm run demo:test`).
- Headless run of the merged `index.html`: both apps load into their iframes, share one store, no script errors.
- Lists: 20 rows per page, page 2 and a 10 row page size work, a search with no match shows "No results" and Clear filters restores the list, Add borrower and Edit borrower change the store.

## Not checked
- Rendering, overflow and 44 px touch targets at 360, 768 and desktop in a real browser (the new pager, forms and CSS were not seen).
- Console in a real browser, the CSV download and the print view.
- unslop was not re-run after this change.
- Two-tap reach of every sub-item on mobile.
- Cash and item product lists have no search, pagination or CSV (3 and 6 fixed rows).
- Sample payment channels still show GCash and Maya in the older rows (Demo Standard 6.1 against 6.4).
- Registry row, DNS and Infrastructure Map entries for the demo subdomain (needs access).
- Performance is not profiled.
