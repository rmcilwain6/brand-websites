# Contract and invoice builder

The admin produces session agreements and invoices as PDFs. Reed uploads contracts to OpenSign and
emails invoices by hand. Nothing here sends anything to a client.

## Decisions (Reed, Dec 25, 2026)

- Job types in this version: Evryday, Together, In Practice, As It Unfolds. Any of them can be
  gifted. **Weddings are out** until they have their own package and contract.
- Clauses are fixed text that switches on or off, plus a Special Terms box. No free editing of
  clauses.
- Signing allows portfolio use. The client can opt out in writing before the session.
- Passion Projects features are for people 19 and older.
- Events with people under 19 add a clause and a printable parent consent form.
- Invoices come in two parts: deposit, then balance with extra images.
- Invoice numbers are `EAC-YEAR-###` and restart at 001 each year. The last one sent by hand was
  EAC-2026-019, and more may be sent by hand, so the last number used must be editable in Settings.
- Mailing address and e-transfer email are entered in Settings. **This repo is public: never put
  them, or any client's details, in code, tests, fixtures, commits or PR text.** Use invented data.

## Shared code (`packages/core/src/documents`)

| File                  | Holds                                                                    |
| --------------------- | ------------------------------------------------------------------------ |
| `business.ts`         | `BusinessProfileSchema`                                                  |
| `contract.ts`         | `ContractDetailsSchema`, `contractTotals`, `contractProblems`, job types |
| `contract-wording.ts` | All contract wording, the release, and the parent consent form           |
| `invoice.ts`          | Lines, totals, numbering, deposit and balance lines, `invoiceProblems`   |
| `model.ts`            | `DocumentModel`: a finished document as data, which the PDF code draws   |

Reed approved the contract wording on December 25, 2026. Check with him before changing it.

## Rules

1. **Freezing.** Marking a contract sent, or issuing an invoice, stores `document` (and `business`
   for contracts). From then on the PDF is drawn from the stored copy and the content can't be
   edited. To change one, void it and duplicate it.
2. **Status changes.** Contract: DRAFT → SENT → SIGNED, or VOID from SENT or SIGNED. Invoice:
   DRAFT → ISSUED → PAID, PAID back to ISSUED for a mistake, or VOID from ISSUED. Nothing else.
3. **Only drafts can be deleted.** A contract with any invoice can't be deleted.
4. **Numbers** are given out when an invoice is issued, in the same database transaction that
   raises `InvoiceCounter`, using the BC calendar year. They're never reused. A void invoice keeps
   its number.
5. **Totals are worked out on the server** from the details. Never trust a total from the browser.
6. **`contractProblems` / `invoiceProblems` must be empty** before sending or issuing. Drafts always
   save, and their PDF is marked DRAFT.
7. Every admin page calls `requireAdminPage()` first, and every route calls `requireAdminSession`.
8. Client components import from `@repo/core/documents/contract` and friends, not `@repo/core`.

## Routes

| Route                                  | Does                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `GET/PUT /api/business-profile`        | Settings                                                                        |
| `GET/PUT /api/invoice-counters`        | Last number used, by year. Can't go below a number already in the database      |
| `POST /api/contracts`                  | New draft: `{}`, `{ bookingId }` or `{ duplicateOf }`                           |
| `GET/PATCH/DELETE /api/contracts/[id]` | `PATCH { details }` or `PATCH { status }`                                       |
| `GET /api/contracts/[id]/pdf`          | Add `?download=1` to save it. `?part=consent` or `?part=release` for the extras |
| `POST /api/invoices`                   | New draft: `{}`, `{ contractId, kind, extraImages? }` or `{ duplicateOf }`      |
| `GET/PATCH/DELETE /api/invoices/[id]`  | `PATCH { fields }` or `PATCH { status, issuedOn?, paidOn?, paymentMethod? }`    |
| `GET /api/invoices/[id]/pdf`           | Add `?download=1` to save it                                                    |
| `GET /api/invoices/export`             | CSV of issued, paid and void invoices for a year                                |

## Later

Weddings, card payments (#89), sending to OpenSign through its API, emailing invoices.
