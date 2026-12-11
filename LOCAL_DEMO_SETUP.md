# LOCAL DEMO & DEVELOPMENT SETUP GUIDE
**Handicraft Manufacturing SaaS — 100% Offline Local Demonstration**  
**Project:** `D:\AllProjects\Handicraft-SaaS`  
**Firebase Plan:** Spark (Free Tier — Zero Credit Card / No Blaze Plan Required)  
**Target Environment:** Local Firebase Emulator Suite & Vite Dev Server  

---

## 1. Executive Summary

This configuration enables **complete end-to-end local development, full feature demonstrations, and automated test execution** without upgrading to a paid Google Cloud Blaze plan.

### Key Capabilities in Local Demo Mode:
- **Zero Cloud Costs:** Runs entirely inside offline local Firebase Emulators on `localhost`.
- **Preserved Existing Project:** Targets project ID `handicraft-mfg-saas` without modifying production data or requiring additional GCP projects.
- **27 Real Cloud Functions:** All 27 HTTP callable Cloud Functions v2 execute locally on port `5001`.
- **Multi-Tenant RBAC & Security:** Full Firestore security rules (435 lines) and Storage rules (36 lines) are actively enforced by local emulators.
- **Visual Demo Indicator:** A high-visibility banner at the top of the viewport confirms offline status, active ports, and zero cloud consumption.
- **Fictional Test Data:** Realistic datasets for domestic (Company A) and export (Company B) handicraft factories pre-seeded for immediate login.

---

## 2. Port & Service Mapping

| Service | Local Emulator Port | Web Interface | Description |
| :--- | :---: | :---: | :--- |
| **Authentication** | `9099` | `http://127.0.0.1:4000/auth` | Email/password sign-in and custom claims (`tenantId`, `role`). |
| **Cloud Firestore** | `8080` | `http://127.0.0.1:4000/firestore` | Multi-tenant schema, security rules, composite indexes. |
| **Cloud Functions v2** | `5001` | `http://127.0.0.1:4000/functions` | 27 callable functions managing all ERP business logic. |
| **Cloud Storage** | `9199` | `http://127.0.0.1:4000/storage` | Tenant-isolated document and image storage. |
| **Emulator UI Hub** | `4000` | `http://127.0.0.1:4000` | Visual administrative console to inspect live collections and auth tokens. |
| **React Frontend** | `5173` | `http://localhost:5173` | Client web application with real-time UI and ERP dashboards. |

---

## 3. One-Click Startup Instructions

### Method A: One-Click Windows Batch Script (Recommended)
Simply double-click:
```cmd
D:\AllProjects\Handicraft-SaaS\start-local-demo.bat
```
*(Or run `scripts\start-local-demo.cmd`)*

### What the Script Does Automatically:
1. Verifies that Java (11+) is installed on the host system.
2. Checks and installs required dependencies for both frontend and functions.
3. Spawns the Firebase Emulator Suite in a dedicated window.
4. Automatically seeds realistic demonstration users and ERP datasets.
5. Launches the Vite development server on `http://localhost:5173`.

### Method B: Terminal Command (npm)
```bash
npm run demo
```
Or start each service separately:
```bash
# Terminal 1: Start Emulators
npm run emulators

# Terminal 2: Seed Demo Data
npm run seed:demo

# Terminal 3: Start Frontend
npm run dev
```

---

## 4. Pre-Configured Demo Accounts & Login Credentials

All accounts are pre-seeded in the local Auth emulator with password `Password@123`:

| Account Type | Email | Password | Company Name & Scope |
| :--- | :--- | :--- | :--- |
| **Domestic Furniture (Company A)** | `owner@marwarwoodcrafts.in` | `Password@123` | **Marwar Woodcrafts & Inlay Pvt Ltd**<br>Solid wood dining tables, bone inlay beds, domestic GST (12/18%), timber raw materials. |
| **Export Handicrafts (Company B)** | `export@thardesertcrafts.com` | `Password@123` | **Thar Desert Artisans Export House**<br>Hand-carved armchairs, brass statues, Export Zero-Tax (LUT), EUR pricing, container CBM calculations. |
| **Platform SuperAdmin** | `admin@handicraft-saas.com` | `Password@123` | **Platform Administration Console**<br>Tenant management, subscription upgrades, platform-wide analytics. |

---

## 5. Safety & Production Isolation Verification

1. **Safety Lock in Code (`src/services/firebase.js`):**
   - If `VITE_USE_FIREBASE_EMULATOR="true"`, all network calls are forcefully routed to `127.0.0.1`.
   - If emulator connection fails, the client halts immediately rather than silently falling back to Google Cloud servers.
2. **Strict Production Environment Isolation:**
   - `.env.production` has `VITE_USE_FIREBASE_EMULATOR=false` and is untouched.
   - Live production Firebase servers will never receive test traffic during local development.
3. **Legacy Restaurant Safeguard:**
   - Active runtime validation blocks any request containing `swastikrestrobill`.

---

## 6. Callable Functions Verification & Test Results

A full integration test suite was executed against the active local emulators:
```bash
node tests/test-local-callable-functions.mjs
```

### Verified Business Operations (26 / 26 Assertions Passed):
- `registerCompany`: Provisions tenant partition `/tenants/{tenantId}` and assigns token claims (`Owner`).
- `postStockMovement`: Records atomic inward material stock movement and recalculates inventory valuations.
- `releaseProductionOrder`: Validates raw material BOM availability, reserves materials, and transitions order state to `RELEASED`.
- `issueMaterialToProduction`: Deducts physical on-hand stock and issues materials to shop floor WIP.
- `submitQualityInspection`: Records final QA pass inspection and updates order to `QC_APPROVED`.
- `completeProductionOrder`: Capitalizes finished goods, calculates actual vs standard cost variances, and marks order `COMPLETED`.
- `confirmSalesOrder`: Checks finished goods availability and commits sales order.
- `postSalesDispatch`: Generates dispatch note, deducts finished goods inventory, and records carrier tracking.
- `generateTaxInvoice`: Computes GST/LUT taxes, creates customer receivable, and generates sequential financial year invoice number (`EXP/2026-27/0001`).
- `recordCustomerPayment`: Records incoming wire transfer payment, knocks off open receivable, and issues payment receipt voucher (`PMT-2026-3588`).

---

## 7. Known Limitations of Local Spark / Free Tier Mode

While the local emulator suite provides complete ERP functionality, note the following limitations compared to a live Blaze deployment:

1. **Local Host Only:**
   - Emulators run on `127.0.0.1`. External mobile devices on different networks cannot connect unless port forwarding (e.g. ngrok or LAN binding) is configured.
2. **Ephemeral Storage by Default:**
   - Data stored in emulators is kept in memory. When the emulator process is closed, newly created data will reset unless the `--export-on-exit` flag is passed.
   - Re-running `node scripts/seed-local-demo.mjs` instantly restores the standard demo state.
3. **Third-Party Outbound Integrations:**
   - Live payment gateway webhooks (e.g., live Razorpay/Stripe auto-debit) and SMS gateways require external internet access; in local mode, the application uses simulated sandbox webhooks (`VITE_PAYMENT_GATEWAY_MODE=sandbox`).
