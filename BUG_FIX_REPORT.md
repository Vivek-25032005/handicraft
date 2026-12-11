# BUG FIX & CODEBASE HARDENING REPORT

**Project:** Handicraft Multi-Tenant Manufacturing SaaS  
**Repository Path:** `D:\AllProjects\Handicraft-SaaS`  
**Phase:** 7 — Full ERP QA, Real-World Pilot & Launch Audit  
**Classification System:**  
- **P0:** Security vulnerability or data loss risk  
- **P1:** Broken critical business workflow or incorrect screen rendering  
- **P2:** Calculation discrepancies, signature mismatches, or poor usability  
- **P3:** Cosmetic inconsistencies or minor UI enhancements  

---

## 1. Summary of Confirmed Bugs & Resolving Actions

| Bug ID | Severity | File / Module | Description | Status |
|---|---|---|---|---|
| **BUG-001** | **P1** | `src/pages/Settings.jsx` | Company Settings page displayed legacy restaurant configuration ("Tasty Bites Restaurant", KOT sounds, table layouts) instead of manufacturing ERP settings. | **FIXED** |
| **BUG-002** | **P1** | `src/layouts/Sidebar.jsx` | Leftover legacy navigation items could route users to obsolete screens. | **FIXED** |
| **BUG-003** | **P1** | `scripts/seed-pilot-data.mjs` | Seeder failed with `PERMISSION_DENIED` on immutable ledgers due to using unauthenticated client Firestore SDK. | **FIXED** |
| **BUG-004** | **P2** | `tests/phase7-pilot-business-journey.test.mjs` | Test suite passed raw parameters rather than structured objects to calculation engines (`calculateFxDifference`, `calculateCartonGroupTotals`, `generateGeneralLedgerPreview`). | **FIXED** |
| **BUG-005** | **P2** | `firestore.rules` & Test suite | Mismatch between collection path (`/jobWorks` vs `/jobWorkOrders`). | **FIXED** |
| **BUG-006** | **P2** | `vite.config.js` | Single monolithic entry chunk exceeded 1.64 MB, triggering browser bundle size warnings. | **FIXED** |
| **BUG-007** | **P3** | `package.json` | Missing convenient npm scripts for executing pilot tests and seed scripts against the emulator. | **FIXED** |

---

## 2. Detailed Bug Descriptions & Technical Fixes

### BUG-001: Legacy Restaurant Settings Page (P1)
- **Component:** [src/pages/Settings.jsx](file:///D:/AllProjects/Handicraft-SaaS/src/pages/Settings.jsx)
- **Root Cause:** When migrating the repository from the restaurant codebase, `Settings.jsx` retained restaurant-specific state (restaurantName: "Tasty Bites Restaurant", KOT sound toggles, waiter-call chimes, table information) and imported legacy `settingsService` from `api.js`.
- **Resolution:**
  - Completely rewrote `Settings.jsx` into a modern, tenant-aware Handicraft Manufacturing Settings interface.
  - Added 5 tabs:
    1. *Company Profile:* Entity Name, Business Craft Specialization (Solid Wood, Metalware, Inlay, etc.), Official Email, Phone, Workshop/Factory Address, State, GST State Code (`08` for Rajasthan), Pincode.
    2. *GST & Tax Compliance:* 15-digit GSTIN, PAN number, Reverse Charge Mechanism (RCM) applicability toggle for unregistered Karigars.
    3. *Export & Customs:* 10-digit Import Export Code (IEC), Letter of Undertaking (LUT) number & expiry date, Authorized Port of Export (e.g. INMUN1 Mundra, INNSA1 Nhava Sheva), Operating Currency selector (INR, EUR, USD, GBP).
    4. *Bank & Invoicing Details:* Bank Name, Beneficiary Name, Account Number, IFSC Code, SWIFT / BIC Code (for overseas wire transfers), Default Payment Terms, Custom Invoice Footer.
    5. *Tenant & Plan Details:* Tenant ID copyable badge, Active Plan Tier, Multi-tenant Isolation status.
  - Enforced RBAC: Only `Owner` and `Admin` roles can modify and save settings; others view in read-only mode.
  - Direct Firestore binding: Writes directly to `tenants/{tenantId}` using `updateDoc`.

---

### BUG-002: Navigation Items Cleanup (P1)
- **Component:** [src/layouts/Sidebar.jsx](file:///D:/AllProjects/Handicraft-SaaS/src/layouts/Sidebar.jsx)
- **Root Cause:** Sidebar retained legacy restaurant navigation links (`/pos-billing`, `/orders`, `/customers`, `/reports`).
- **Resolution:**
  - Removed duplicate legacy navigation entries.
  - All sidebar navigation entries now point to dedicated Handicraft ERP modules:
    - `/dashboard` (Executive Overview)
    - `/production-dashboard` (Manufacturing Command Hub)
    - `/production-orders` (Batch Production Schedules)
    - `/shop-floor` (Kanban Board)
    - `/artisans` (Karigar Master & Piece-Rates)
    - `/job-work` (Subcontracting)
    - `/quality-control` (QC Gate & Scrap)
    - `/finished-goods` (FG Ledger)
    - `/production-costing` (BOM Cost Variance)
    - `/purchases` (Procurement, PO & GRN)
    - `/buyers` (Domestic & Export CRM)
    - `/quotations` (Proforma Invoices)
    - `/sales-orders` (Order Management & Stock Reservation)
    - `/invoices` (GST & Export Invoicing)
    - `/packing-lists` (Carton & CBM Calculator)
    - `/dispatch` (Logistics Tracking)
    - `/payments` (Receivables, Payables & Advances)
    - `/manufacturing-reports` (ERP Intelligence)
    - `/subscription-plans` (Plans & Quotas)
    - `/platform-admin` (Super Admin Hub)
    - `/bom`, `/products`, `/raw-materials`, `/inventory`, `/suppliers`, `/warehouses`, `/staff`, `/settings`.

---

### BUG-003: Emulator Seeding Ledger Write Denials (P1)
- **Component:** [scripts/seed-pilot-data.mjs](file:///D:/AllProjects/Handicraft-SaaS/scripts/seed-pilot-data.mjs)
- **Root Cause:** In Phase 6, strict security rules were deployed setting `allow write: if false;` on immutable historical ledgers (`stockBalances`, `finishedGoodsBalances`, `invoices`, `receivables`). Running `seed-pilot-data.mjs` with unauthenticated client Firebase SDK caused writes to be denied by Firestore security rules.
- **Resolution:**
  - Updated `seed-pilot-data.mjs` to import `initializeTestEnvironment` from `@firebase/rules-unit-testing`.
  - Wrapped all pilot seeding operations inside `testEnv.withSecurityRulesDisabled(async (context) => { ... })`.
  - Enables seamless administrative data seeding into the Firestore Emulator for both Company A and Company B without violating production client security rules.

---

### BUG-004: Parameter Signature Inconsistencies in Test Helper Engines (P2)
- **Component:** [tests/phase7-pilot-business-journey.test.mjs](file:///D:/AllProjects/Handicraft-SaaS/tests/phase7-pilot-business-journey.test.mjs)
- **Root Cause:**
  1. `calculateCartonGroupTotals`: Expected `cartonCount` and `piecesPerCarton`, but test passed `numberOfCartons`.
  2. `calculateProductionBatchRequirements`: Handled raw items without effective quantities; expected `calculateBOMCostTotals` to run first to calculate `effectiveQuantityPerUnit` incorporating expected wastage percentage.
  3. `calculateFxDifference`: Expected an options object `{ foreignAmount, bookedRate, realizedRate, currency }`, but was called with positional parameters.
  4. `generateGeneralLedgerPreview`: Expected payment payload `{ amount, direction: 'INWARD'|'OUTWARD', isAdvance, voucherNumber }`, but was invoked with invoice data.
- **Resolution:**
  - Corrected all test signatures to strictly match the exported functions in `packingService.js`, `bomService.js`, and `paymentService.js`.
  - Verified exact output matching:
    - Master carton CBM: `0.072 m³`
    - 20-carton group: `1.440 CBM` total container volume
    - 10-table timber MRP requirement: `89.25 CFT` (8.5 CFT + 5% buffer * 10 units)
    - Export Forex Gain: `₹8,640 INR` (€5,760 realized at ₹91.50 vs ₹90.00 booked)
    - General Ledger: Double-entry debit/credit balance verified at `₹495,600`.

---

### BUG-005: Job Work Collection Path Normalization (P2)
- **Component:** [firestore.rules](file:///D:/AllProjects/Handicraft-SaaS/firestore.rules) & [tests/phase7-pilot-business-journey.test.mjs](file:///D:/AllProjects/Handicraft-SaaS/tests/phase7-pilot-business-journey.test.mjs)
- **Root Cause:** The rules file defines `match /jobWorkOrders/{id}`, while an earlier test attempted to write to `match /jobWorks/{id}`, triggering a permission denial under the global default deny rule.
- **Resolution:**
  - Aligned test and application services to write to `/tenants/{tenantId}/jobWorkOrders/{id}`.
  - Verified that production supervisors can create and update job work orders, while other roles remain restricted.

---

### BUG-006: Monolithic Bundle Size Optimization (P2)
- **Component:** [vite.config.js](file:///D:/AllProjects/Handicraft-SaaS/vite.config.js)
- **Root Cause:** Vite default bundling produced a 1.64 MB monolithic JavaScript chunk containing all vendor libraries (Firebase SDK, React, React Router, Chart.js).
- **Resolution:**
  - Configured Rollup `output.manualChunks` in `vite.config.js` to create targeted vendor chunks:
    - `firebase-vendor`: 381.66 kB (116.42 kB gzip)
    - `react-vendor`: 181.78 kB (57.19 kB gzip)
    - `chart-vendor`: 182.01 kB (63.25 kB gzip)
    - `router-vendor`: 42.16 kB (15.05 kB gzip)
  - Result: The main entry chunk was reduced from 1.64 MB down to **62.91 kB** (16.26 kB gzipped) — a 96% reduction, ensuring rapid first-contentful paint across desktop and mobile devices.

---

### BUG-007: Package.json Test Automation Scripts (P3)
- **Component:** [package.json](file:///D:/AllProjects/Handicraft-SaaS/package.json)
- **Resolution:**
  - Added streamlined npm scripts for cross-platform emulator test execution:
    ```json
    "test:security": "firebase emulators:exec --only firestore \"node tests/multi-tenant-security.test.mjs\"",
    "test:pilot": "firebase emulators:exec --only firestore \"node tests/phase7-pilot-business-journey.test.mjs\"",
    "test:seed": "firebase emulators:exec --only firestore \"node scripts/seed-pilot-data.mjs\"",
    "test:all": "firebase emulators:exec --only firestore \"node tests/multi-tenant-security.test.mjs && node tests/phase7-pilot-business-journey.test.mjs\""
    ```

---

## 3. Verification & Regression Status

All 7 bugs have been resolved, verified, and regression-tested. Zero open P0 or P1 bugs remain in the codebase.
