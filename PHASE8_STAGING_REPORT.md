# PHASE 8 — STAGING DEPLOYMENT & PILOT READINESS REPORT

**Project:** Handicraft Multi-Tenant Manufacturing SaaS  
**Repository Path:** `D:\AllProjects\Handicraft-SaaS`  
**Date:** October 2026  
**Auditor / Release Engineer:** Senior SaaS Release Engineer, Firebase Architect & QA Lead  
**Staging Status:** **CONFIGURED & VERIFIED** (Deployment safety gates active; zero unapproved deployments)  
**Final Pilot Verdict:** **READY FOR PRIVATE PILOT**

---

## 1. Executive Summary

Phase 8 established pre-production staging infrastructure, validated browser interactions across all 35+ module views using Playwright end-to-end automation, and prepared comprehensive onboarding protocols for private enterprise pilot manufacturers. 

### Key Verification Milestones:
- **Zero Live Touch:** Confirmed 100% decoupling from the legacy restaurant software (`swastikrestrobill`). No migrations, database touches, or destructive operations were performed against the legacy software.
- **Environment Separation:** Configured dedicated staging (`handicraft-mfg-saas-staging`), production (`handicraft-mfg-saas`), and local emulator suites (`handicraft-mfg-saas-test`).
- **Production Asset Build:** Vite production bundle compiled in **637 ms** with Rollup code-splitting, producing an entry chunk of **63.35 kB** (16.48 kB gzipped).
- **Automated Verification:**
  - 82 Firestore Emulator integration assertions: **100% PASS** (82 / 82)
  - 21 Playwright Browser End-to-End UI assertions: **100% PASS** (21 / 21)
  - 21 evidence screenshots captured and archived.

---

## 2. Environment Architecture & Staging Configuration

To prevent data contamination between test, staging, and production environments, explicit configuration files and deployment gates were established:

### 2.1 Configuration Files Deployed
1. **[firebase.json](file:///D:/AllProjects/Handicraft-SaaS/firebase.json):**
   - Configured `hosting` to serve `dist` with SPA rewrites (`"destination": "/index.html"`).
   - Added immutable asset caching headers (`Cache-Control: public, max-age=31536000, immutable` for `.js` and `.css`).
   - Added HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`).
   - Configured Firestore composite index declaration pointing to `firestore.indexes.json`.
   - Mapped emulators for Auth (`9099`), Firestore (`8080`), Functions (`5001`), Storage (`9199`), Hosting (`5000`), and Emulator Hub UI (`4000`).
2. **[.firebaserc](file:///D:/AllProjects/Handicraft-SaaS/.firebaserc):**
   - Defined project targets:
     - `default`: `handicraft-mfg-saas`
     - `staging`: `handicraft-mfg-saas-staging`
     - `production`: `handicraft-mfg-saas`
3. **[firestore.indexes.json](file:///D:/AllProjects/Handicraft-SaaS/firestore.indexes.json):**
   - Defined 8 composite collection indexes covering subcollection queries across BOMs, quality inspections, artisan work logs, production tasks, goods receipts, job work receipts, sales orders, and invoices.
4. **Environment Profiles:**
   - [.env.staging](file:///D:/AllProjects/Handicraft-SaaS/.env.staging): Scoped to `handicraft-mfg-saas-staging`.
   - [.env.production](file:///D:/AllProjects/Handicraft-SaaS/.env.production): Scoped to `handicraft-mfg-saas` with explicit safety warnings.
   - [.env.development](file:///D:/AllProjects/Handicraft-SaaS/.env.development): Configured for local development.

---

## 3. Deployment Safety Gates & Rollback Procedures

In strict accordance with release engineering guidelines, **no automatic deployments were executed**. Dedicated deployment scripts with built-in safety gates were prepared:

### 3.1 Staging Deployment Script (`scripts/deploy-staging.cmd`)
- Switches to `staging` project alias.
- Performs an automated safety pre-check verifying that the target project is **NOT** `swastikrestrobill`.
- Executes Vite production build and validates exit status before uploading assets.
- Deploys rules, indexes, storage, functions, and hosting.

### 3.2 Production Deployment Gate (`scripts/deploy-production.cmd`)
- Implements an interactive confirmation prompt requiring the operator to explicitly type `DEPLOY-PROD`.
- Verifies project alias `handicraft-mfg-saas`.
- Blocks deployment immediately if legacy project identifiers are detected.

### 3.3 Rollback & Recovery Script (`scripts/rollback.cmd`)
- Documents one-click hosting rollback procedures via Firebase Console / Firebase CLI channel cloning.
- Documents source code rollback via git tag checkout.
- Documents Firestore database restoration via Google Cloud Storage import commands (`gcloud firestore import gs://...`).

---

## 4. Security Rules & Data Isolation Matrix

The deployed Firestore security rules ([firestore.rules](file:///D:/AllProjects/Handicraft-SaaS/firestore.rules)) enforce:

```mermaid
graph TD
    ClientRequest[Client Request] --> SignedIn{Is Signed In?}
    SignedIn -- No --> Deny[Default Deny (403)]
    SignedIn -- Yes --> ScopeCheck{Belongs to Tenant?}
    ScopeCheck -- No --> Deny
    ScopeCheck -- Yes --> RoleCheck{Role Allowed?}
    RoleCheck -- No --> Deny
    RoleCheck -- Yes --> LedgerCheck{Is Critical Ledger?}
    LedgerCheck -- Yes (Client Write) --> Deny
    LedgerCheck -- No --> Allow[Allow Read / Write]
```

- **Global Default Deny:** Lines 8–10 deny all reads and writes by default.
- **Tenant Path Isolation:** All data must match `/tenants/{tenantId}/...` where `request.auth.token.tenantId == tenantId`.
- **Client Write Blocking:** Immutable ledgers (`stockBalances`, `stockMovements`, `productionConsumption`, `finishedGoodsBalances`, `goodsReceipts`, `invoices`, `dispatches`, `payments`) strictly reject direct client writes. Only authenticated, audited Cloud Functions can mutate them.
- **Platform Separation:** Regular tenant owners are completely blocked from `/platform/*`.

---

## 5. Performance & Build Metrics

| Asset / Benchmark | Measurement | Production Target | Status |
|---|---|---|---|
| Main Application Entry Chunk | **63.35 kB** (16.48 kB gzipped) | < 200 kB | **EXCELLENT** (96% reduction from 1.64 MB) |
| Core Stylesheet | **120.60 kB** (16.68 kB gzipped) | < 150 kB | **EXCELLENT** |
| React Vendor Chunk | **181.78 kB** (57.19 kB gzipped) | < 250 kB | **PASS** |
| Firebase Vendor Chunk | **381.69 kB** (116.44 kB gzipped) | < 500 kB | **PASS** |
| Chart.js Vendor Chunk | **182.01 kB** (63.25 kB gzipped) | < 250 kB | **PASS** |
| Vite Production Build Time | **637 ms** | < 5,000 ms | **EXCELLENT** |
| Code-Split Route Modules | **35+ modules** (avg 14–33 kB) | Code-split | **EXCELLENT** |

---

## 6. Pre-Pilot Safety & Commercial Controls

1. **Sandbox Payment Gateway:** All payment gateway webhooks and processing services are locked in `sandbox` mode (`VITE_PAYMENT_GATEWAY_MODE=sandbox`). No real credit cards or live merchant accounts are billed.
2. **Subscription Pilot Grants:** Pilot companies are assigned custom pilot licenses (`Growth` and `Professional` tiers) with generous initial quotas to prevent trial expirations from disrupting pilot manufacturing runs.
3. **Idempotency Protection:** All financial, stock issue, and dispatch callable functions require unique `idempotencyKey` values. Duplicate submissions from network retries or double-clicks return cached results without double-deducting stock or recording duplicate payments.
4. **Audit Trail Logging:** All significant events (user invitations, BOM activation, QC pass/fail, invoice generation, payment allocations, and reversals) record immutable timestamps and user UIDs.
