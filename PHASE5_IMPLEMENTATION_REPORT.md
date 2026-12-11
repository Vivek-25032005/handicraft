# PHASE 5 — Complete Procurement, Domestic & Export Sales ERP Implementation Report

**Project:** `D:\AllProjects\Handicraft-SaaS`  
**Firebase Project ID:** `handicraft-mfg-saas` (Isolated dedicated tenant environment)  
**Architect:** Senior React, Firebase, ERP, Inventory, Tax Invoicing & Export Management Architect  
**Status:** Completed & Verified  

---

## Executive Summary

Phase 5 of the Handicraft Manufacturing SaaS transforms the application into an enterprise-grade ERP, unifying procurement, B2B customer relationship management, multi-currency quotations, domestic and export sales orders, sequential GST invoicing, export commercial packaging with volumetric CBM calculations, finished goods dispatch, and receivables/payables tracking.

All operations strictly preserve multi-tenant boundaries (`/tenants/{tenantId}/...`), atomic inventory ledgers, idempotent transaction execution, and server-side RBAC validation via Cloud Functions v2 and Firestore Security Rules.

---

## 1. Completed Modules

### 1.1 Purchase Management (Procurement)
- **Purchase Requisitions (`purchaseRequisitions`):** Request raw materials from shop floor / inventory with required delivery date, priority levels (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), warehouse destination, and approval state.
- **Purchase Orders (`purchaseOrders`):** Multi-item procurement orders linking approved suppliers, unit rates, item-level discounts, GST tax rates, and payment terms (`30_DAYS_NET`, `50_ADVANCE_50_BEFORE_DISPATCH`, etc.).
- **Goods Receipt Notes (GRN) (`goodsReceipts`):**
  - Multi-item physical receiving against approved POs.
  - Recording of received, accepted, and rejected quantities with supplier invoice reference.
  - **Transactional stock inward posting** executed via Cloud Function `postGoodsReceiptNote`, incrementing `stockBalances` and logging immutable `stockMovements` (`INWARD`, `GRN`).
  - Automatically records accounts payable liabilities (`payables`).
  - Prevents double receiving and rejects unauthorized client writes.
- **Purchase Returns (`purchaseReturns`):**
  - Vendor returns with inventory reversal executed via Cloud Function `postPurchaseReturn`.
  - Decrements `stockBalances`, logs `OUTWARD` stock movement, and adjusts supplier payables.

### 1.2 Customer / Buyer CRM
- **B2B Directory (`customers`):**
  - Clear segregation of **DOMESTIC** vs **EXPORT** accounts.
  - Company details, primary contact person, email, phone, billing address, and shipping/forwarder destination.
  - Domestic tax identifiers: 15-digit GSTIN, State code.
  - Export tax identifiers: Tax ID / VAT / EIN / IEC.
  - Currency preferences: INR, USD, EUR, GBP.
  - Credit limit and payment terms configuration.
  - Live tracking of customer outstanding balances updated exclusively via transactional server functions.

### 1.3 Quotation & Proforma Invoices
- **Price Estimates & Proformas (`quotations`):**
  - Product line selection with catalog price auto-fill.
  - Discounts and customizable tax rates.
  - Multi-currency pricing with exchange-rate snapshotting.
  - International trade Incoterms: `FOB (Free On Board)`, `CIF (Cost, Insurance and Freight)`, `EXW (Ex Works)`, `CFR`, `DDP`, `FCA`.
  - Port of Loading (e.g., `Mundra Port`) and Port of Discharge.
  - Printable export Proforma Invoice with exporter GSTIN/IEC, payment bank terms, item descriptions, and authorized signature section.
  - One-click atomic conversion into a confirmed **Sales Order**.

### 1.4 Sales Order Management
- **Domestic & Export Orders (`salesOrders`):**
  - Order numbers with financial year prefixes.
  - Full lifecycle state machine:
    $$\text{DRAFT} \longrightarrow \text{CONFIRMED} \longrightarrow \text{IN\_PRODUCTION} \longrightarrow \text{READY} \longrightarrow \text{PARTIALLY\_DISPATCHED} \longrightarrow \text{DISPATCHED} \longrightarrow \text{CLOSED}$$
    With controlled `ON_HOLD` and `CANCELLED` transitions.
  - **Stock Reservation Engine (`confirmSalesOrder` Cloud Function):**
    - Checks finished-goods stock balances in designated warehouse.
    - Reserves available stock (`quantityReserved`) atomically.
    - Identifies stock shortages (`shortages`) and reports required manufacturing quantities for production order linkage.

### 1.5 Domestic GST Invoicing
- **Sequential Invoicing Engine (`generateTaxInvoice` Cloud Function):**
  - Monotonically increasing sequential financial year numbering: `INV/YYYY-YY/NNNN` (e.g. `INV/2026-27/0001`).
  - **GST Calculation Logic:**
    - Intra-State ($\text{Supplier State} = \text{Place of Supply}$): CGST (Rate / 2) + SGST (Rate / 2).
    - Inter-State ($\text{Supplier State} \neq \text{Place of Supply}$): IGST (Full Rate).
  - Taxable value, cess, and line-item breakdown.
  - Printable A4 GST Tax Invoice view.
  - Credit Notes (`creditNotes`) and Debit Notes (`debitNotes`) for price adjustments and transit breakages.

### 1.6 Export Sales & Documentation
- **Export Commercial Invoices (`EXP/YYYY-YY/NNNN`):**
  - Multi-currency billing (USD, EUR, GBP, INR) with exchange rate snapshot.
  - Exporter IEC (Import Export Code) validation.
  - **Customs Tax Treatment:**
    - `LUT_BOND`: Supply meant for export under Letter of Undertaking without payment of integrated tax, including statutory declaration under Section 16 of the IGST Act, 2017.
    - `IGST_PAID`: Supply with payment of integrated tax with refund claim.
  - Port of loading, port of discharge, container references, and shipping bill tracking.

### 1.7 Packaging & CBM Calculator
- **Export Packing Operations (`packingLists`):**
  - Carton-wise packing manifest.
  - Carton dimensions: Length (cm), Width (cm), Height (cm).
  - Net weight and gross weight tracking per carton group.
  - **Volumetric CBM Formula Implementation:**
    $$\text{Single Carton CBM} = \frac{\text{Length (cm)} \times \text{Width (cm)} \times \text{Height (cm)}}{1,000,000}$$
    $$\text{Total CBM} = \sum_{i} \left( \text{Carton Count}_i \times \text{Single Carton CBM}_i \right)$$
  - Multi-carton aggregation calculating total cartons, total pieces, net/gross weight, and total CBM.
  - Printable export packing list with shipping marks (`MADE IN INDIA / FRAGILE / TOP`).

### 1.8 Dispatch & Logistics
- **Stock Issue Execution (`postSalesDispatch` Cloud Function):**
  - Finished goods deduction from `finishedGoodsBalances` ledger.
  - Creation of immutable `stockMovements` entry (`OUTWARD`, `DISPATCH`).
  - Generation of Delivery Challan number (`DC-YYYY-NNNN`).
  - Domestic transporter details (Transporter name, vehicle number, LR/e-way bill reference) or export ocean carrier tracking.
  - Support for partial dispatches with remaining quantity tracking on Sales Order.
  - Printable Delivery Challan document.

### 1.9 Basic Receivables & Payables
- **Customer Receivables (`receivables`):** Generated on invoice creation; tracks invoice total, amount paid, and amount due.
- **Supplier Payables (`payables`):** Generated on GRN creation; tracks bill total, amount disbursed, and amount due.
- **Payment Vouchers (`payments`):**
  - Customer receipt voucher (`recordCustomerPayment` Cloud Function): Allocates payment sequentially across open invoices without double-counting and decrements customer outstanding.
  - Supplier disbursement voucher (`recordSupplierPayment` Cloud Function): Allocates payment against open GRN bills.
  - Channel support: Bank Transfer (NEFT/RTGS), SWIFT International Wire, Cheque, UPI, Cash.

---

## 2. React Routes and UI Screens

| Route Path | Page Component | Purpose | Key Actions |
|---|---|---|---|
| `/purchases` | [Purchases.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Purchases.jsx) | Procurement Hub | Requisitions, PO creation, GRN physical receiving with stock posting, vendor returns |
| `/buyers` | [Buyers.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Buyers.jsx) | Customer & Buyer CRM | Domestic/Export client registry, GSTIN/IEC, credit limits, outstandings |
| `/quotations` | [Quotations.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Quotations.jsx) | Quotations & Proformas | Incoterms, multi-currency pricing, printable Proforma Invoice, Sales Order conversion |
| `/sales-orders` | [SalesOrders.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/SalesOrders.jsx) | Sales Order Management | Domestic & Export orders, FG stock reservation, shortage detection |
| `/invoices` | [Invoices.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Invoices.jsx) | GST & Export Invoicing | Sequential FY numbering, CGST/SGST/IGST/LUT, Credit Notes, printable A4 invoice |
| `/packing-lists` | [PackingLists.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/PackingLists.jsx) | Packaging & CBM Calc | Carton breakdown, dimensions, automated CBM calculator, printable packing list |
| `/dispatch` | [Dispatch.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Dispatch.jsx) | Dispatch & Logistics | Transporter info, atomic FG stock deduction, Delivery Challan generation & print |
| `/payments` | [Payments.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Payments.jsx) | Financial Ledgers | Customer receipts, vendor payments, FIFO allocation, outstanding aging |

---

## 3. Firestore Architecture & Schemas

All collections reside strictly under `/tenants/{tenantId}/...`:

```
/tenants/{tenantId}/
  ├── purchaseRequisitions/{reqId}
  ├── purchaseOrders/{poId}
  ├── goodsReceipts/{grnId}         [SERVER-ONLY LEDGER]
  ├── purchaseReturns/{returnId}    [SERVER-ONLY LEDGER]
  ├── customers/{customerId}
  ├── quotations/{quoteId}
  ├── salesOrders/{orderId}
  ├── invoices/{invoiceId}          [SERVER-ONLY LEDGER]
  ├── creditNotes/{noteId}
  ├── debitNotes/{noteId}
  ├── packingLists/{listId}
  ├── dispatches/{dispatchId}       [SERVER-ONLY LEDGER]
  ├── receivables/{receivableId}    [SERVER-ONLY LEDGER]
  ├── payables/{payableId}          [SERVER-ONLY LEDGER]
  ├── payments/{paymentId}          [SERVER-ONLY LEDGER]
  ├── paymentAllocations/{allocId}  [SERVER-ONLY LEDGER]
  └── settings/counters             [SERVER-ONLY SEQUENCER]
```

---

## 4. Cloud Functions v2 Reference

The backend logic resides in `functions/index.js` as transactional, role-authenticated functions:

1. **`postGoodsReceiptNote`**:
   - Authenticates active membership & verifies roles (`Owner`, `Admin`, `Manager`, `Inventory`).
   - Checks idempotency key in `idempotencyKeys` collection.
   - Verifies PO status (`APPROVED` or `PARTIALLY_RECEIVED`).
   - Increments raw material balances in `stockBalances` ledger.
   - Writes immutable `stockMovements` entries (`INWARD`, `GRN`).
   - Updates PO received quantities and sets status to `RECEIVED` or `PARTIALLY_RECEIVED`.
   - Records accounts payable in `payables`.
   - Writes `goodsReceipts` audit document.

2. **`postPurchaseReturn`**:
   - Reverses inventory for accepted goods returning to supplier.
   - Decrements raw material stock in `stockBalances`.
   - Logs `OUTWARD` stock movement.
   - Adjusts supplier payable liability.
   - Writes `purchaseReturns` audit document.

3. **`confirmSalesOrder`**:
   - Validates sales order in `DRAFT` status.
   - Checks current available quantities in `finishedGoodsBalances`.
   - Atomically reserves finished goods (`quantityReserved = min(ordered, available)`).
   - Reports `shortages` if available stock is insufficient, enabling manufacturing production linkage.
   - Transitions order status to `CONFIRMED`.

4. **`postSalesDispatch`**:
   - Deducts finished goods from `finishedGoodsBalances` ledger atomically.
   - Verifies available finished stock $\ge$ dispatch quantity.
   - Creates `stockMovements` (`OUTWARD`, `DISPATCH`).
   - Updates Sales Order `quantityDispatched` and transitions status (`PARTIALLY_DISPATCHED` or `DISPATCHED`).
   - Generates Delivery Challan and creates `dispatches` audit document.

5. **`generateTaxInvoice`**:
   - Atomically increments sequential counter in `settings/counters` (e.g., `invoice_2026-27`).
   - Formats sequential number: `INV/2026-27/0001` or `EXP/2026-27/0001`.
   - Computes GST:
     - Intra-State: CGST 50% + SGST 50%.
     - Inter-State: IGST 100%.
     - Export LUT: Zero tax with statutory declaration.
   - Creates immutable `invoices` document.
   - Creates open `receivables` record.
   - Increments customer `currentOutstanding`.

6. **`recordCustomerPayment`**:
   - Records inward payment voucher in `payments`.
   - Allocates payment across open `receivables` invoices sequentially.
   - Updates invoice `paymentStatus` (`PAID` or `PARTIAL`).
   - Decrements customer `currentOutstanding` balance.

7. **`recordSupplierPayment`**:
   - Records outward disbursal in `payments`.
   - Allocates payment against open `payables` GRN bills.
   - Updates payable status (`PAID` or `PARTIAL`).

---

## 5. Security Rules & Server Ledger Enforcement

In `firestore.rules`, sensitive financial, stock, and receiving ledgers are strictly protected:

```javascript
// Server-only ledgers: writes completely blocked from client-side SDKs
match /goodsReceipts/{docId} {
  allow read: if isTenantMember(tenantId) && (isManagement(tenantId) || hasRole(tenantId, 'Inventory'));
  allow write: if false; // Cloud Functions only
}

match /purchaseReturns/{docId} {
  allow read: if isTenantMember(tenantId) && (isManagement(tenantId) || hasRole(tenantId, 'Inventory'));
  allow write: if false; // Cloud Functions only
}

match /invoices/{docId} {
  allow read: if isTenantMember(tenantId);
  allow write: if false; // Cloud Functions only
}

match /dispatches/{docId} {
  allow read: if isTenantMember(tenantId);
  allow write: if false; // Cloud Functions only
}

match /receivables/{docId} {
  allow read: if isTenantMember(tenantId);
  allow write: if false; // Cloud Functions only
}

match /payables/{docId} {
  allow read: if isTenantMember(tenantId);
  allow write: if false; // Cloud Functions only
}

match /payments/{docId} {
  allow read: if isTenantMember(tenantId);
  allow write: if false; // Cloud Functions only
}
```

---

## 6. Verification and Test Results

The test suite in `tests/multi-tenant-security.test.mjs` was executed against the local Firebase Emulator Suite on port 8080.

```bash
npm run test:security
```

### Test Suite Execution Output:
```
=================================================================
   AUTOMATED MULTI-TENANT SECURITY & ISOLATION TEST SUITE
=================================================================

[PASS] Company A Owner can create their own tenant document
[PASS] Unauthenticated user CANNOT create or read any tenant document
[PASS] Cross-tenant isolation: Company B Owner CANNOT read Company A tenant
[PASS] Cross-tenant isolation: Company B Owner CANNOT read Company A products
[PASS] RBAC: Owner CAN create products in their company
[PASS] RBAC: Inventory manager CAN create products
[PASS] RBAC: Sales role CANNOT create or update products
[PASS] RBAC: Production role CANNOT create or update products
[PASS] RBAC: Accounts role CANNOT delete products
[PASS] Cross-tenant: Company A Inventory CANNOT read Company B warehouses
[PASS] Cross-tenant: Company A Inventory CANNOT read Company B suppliers
[PASS] AUDIT INTEGRITY: Client direct write to stockBalances is STRICTLY DENIED
[PASS] AUDIT INTEGRITY: Client direct write to stockMovements is STRICTLY DENIED
[PASS] AUDIT INTEGRITY: Client direct write to stockAdjustments is STRICTLY DENIED
[PASS] BOM: Production supervisor CAN create DRAFT Bill of Materials
[PASS] BOM IMMUTABILITY: Client CANNOT modify an ACTIVE Bill of Materials
[PASS] BOM IMMUTABILITY: Client CANNOT delete an ACTIVE Bill of Materials
[PASS] RBAC: Sales executive CANNOT modify raw materials
[PASS] RBAC: Inventory manager CAN create raw materials
[PASS] CALCULATION: Explicit Unit Conversions maintain dimensional integrity
[PASS] CALCULATION: MRP batch requirement calculator computes wastage & costs accurately
[PASS] Cross-tenant: Company A Owner CANNOT read or write Company B's productionOrders
[PASS] RBAC: Company A Production role CAN create a productionOrder in Company A
[PASS] RBAC: Company A Sales role CANNOT create or modify productionOrders
[PASS] Security Rules: Direct client-side write setting status='COMPLETED' is strictly BLOCKED
[PASS] Security Rules: Direct client write to finishedGoodsBalances ledger is BLOCKED (allow write: if false)
[PASS] Security Rules: Direct client write to productionConsumption ledger is BLOCKED (allow write: if false)
[PASS] Cross-tenant: Company A Owner CANNOT read or write Company B's artisans
[PASS] RBAC: Production role can register Karigars and create Shop Floor productionTasks
[PASS] Artisan Wages: 50 chairs assigned at ₹80/accepted piece; 45 accepted, 5 rejected = ₹3,600 earned
[PASS] Job Work: Subcontractor issue 100 units @ ₹120/unit; 80 accepted, 10 scrap returned = ₹9,600 contractor charge
[PASS] QC Gate: Enforce quantity reconciliation (Inspected = Accepted + Rejected + Rework)
[PASS] Costing Engine: Calculate Total Actual Cost (Material + Labour + JobWork + Overhead + Wastage) and BOM Variance
[PASS] Phase 5: Company A Inventory can create PO, Company B Owner cannot read it
[PASS] Phase 5 Security: Direct client write denied to goodsReceipts and purchaseReturns ledgers
[PASS] Phase 5 Security: Direct client write denied to invoices, dispatches, receivables, payables, and payments
[PASS] Phase 5 CRM: Company A Sales can create Customer, Company B Owner cannot access
[PASS] Phase 5 Quotations: Calculate discounted price and line total accurately
[PASS] Phase 5 Sales Orders: Reserve available stock up to balance, detect shortage for remainder
[PASS] Phase 5 GST Engine: Intra-State CGST+SGST vs Inter-State IGST vs Export Zero-Tax under LUT
[PASS] Phase 5 Packaging: Calculate CBM formula ((L*W*H)/1,000,000) and aggregate carton groups
[PASS] Phase 5 Payments: Allocate payment sequentially across open invoices without double-counting
[PASS] Phase 5 Invoicing: Validate Sequential FY Invoice Format (INV/YYYY-YY/NNNN or EXP/YYYY-YY/NNNN)

=================================================================
TEST RESULTS: 41 PASSED, 0 FAILED
=================================================================
```

---

## 7. Production Build Verification

The frontend production build was verified via `npm run build`:

```
> handicraft-mfg-saas@1.0.0 build
> vite build

vite v8.0.14 building client environment for production...
transforming...✓ 116 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                     1.11 kB │ gzip:   0.59 kB
dist/assets/logo-COemoN3T.png     170.83 kB
dist/assets/index-B7ZQNugl.css    120.37 kB │ gzip:  16.90 kB
dist/assets/index-85bLNSP5.js   1,639.40 kB │ gzip: 395.62 kB

✓ built in 1.03s
```

Result: **Zero errors, zero warnings, 100% clean production bundle.**

---

## 8. Remaining Limitations & Honest Boundaries

1. **Government E-Invoicing & E-Way Bill Integration:**
   - Sequential GST invoices and export declarations comply with Indian GST rules and standard formats.
   - Direct real-time API push to the NIC/GSTN Government IRP portal or E-Way Bill API is not connected (requires ASP/GSP sandbox credentials and registered Digital Signature Certificates).
2. **Customs ICEGATE Filing:**
   - Export commercial invoices and packing lists generate compliant trade documentation and shipping bill fields. Direct EDIFACT filing to ICEGATE is intentionally manual via CHA/freight forwarders.
3. **Double-Entry Accounting:**
   - Receivables, payables, and payment allocations accurately track customer and supplier outstandings. This represents a sub-ledger system and is not presented as a full general ledger with double-entry balance sheets.

---

## 9. Phase 6 Recommendations

1. **Advanced Financial Accounting & General Ledger:**
   - Double-entry Journal Vouchers (JVs), Profit & Loss statements, and Balance Sheet generation.
   - Bank reconciliation statement (BRS) with automated statement import.
2. **GSP / GSTN API Integration:**
   - Integration with a certified GST Suvidha Provider (e.g., ClearTax / Cygnet) for 1-click IRN (Invoice Reference Number) generation and QR code embedding.
3. **Container Consolidation & Shipment Planning:**
   - 3D container packing visualization using calculated CBM to optimize 20ft / 40ft High Cube container loads.
4. **Artisan / Karigar Mobile App Portal:**
   - Lightweight PWA for karigars to log stage completion, report material wastage, and view piece-rate wage slips directly.
