# Phase 2: Multi-Tenant Authentication & Company Registration Report

- **Date:** October 2026
- **Project:** Handicraft Manufacturing SaaS (`D:\AllProjects\Handicraft-SaaS`)
- **Phase:** Phase 2 — Multi-Tenant Authentication & Company Onboarding
- **Status:** Complete, Tested & Verified (All 8 Security Tests Passed)

---

## 1. Executive Summary

Phase 2 transitions the application from a legacy, single-restaurant POS prototype into a production-ready, multi-tenant enterprise architecture. 

All hardcoded client credentials and plaintext password storage have been eradicated. In their place, a complete **Firebase Authentication (Identity Platform)** engine, path-based multi-tenant Firestore schema (`/tenants/{tenantId}/...`), enterprise Role-Based Access Control (RBAC), and server-side **Firebase Cloud Functions v2** have been implemented. 

The security architecture was validated through automated integration tests executed against the **Firebase Emulator Suite**, confirming strict cross-tenant isolation and least-privilege role enforcement.

---

## 2. Multi-Tenant Architecture & Data Model

Each registered manufacturing enterprise operates in total isolation under its own path-based partition:

```
/tenants/{tenantId}/
    ├── (Root Document): Company Profile, Plan, Country, Currency, GSTIN, IEC
    ├── staff/{uid}              # Employee & artisan directory with assigned RBAC
    ├── rawMaterials/{id}        # Timber logs, lumber, brass fittings, lacquers
    ├── products/{id}            # Finished goods catalog & Bill of Materials (BOM)
    ├── productionOrders/{id}    # Shop-floor work orders & craftsmanship stages
    ├── artisans/{id}            # Master craftsmen & piece-rate payout ledgers
    ├── jobWork/{id}             # Subcontractor delivery challans & material issues
    ├── salesOrders/{id}         # Wholesale domestic & export buyer orders
    ├── invoices/{id}            # GST Tax Invoices (SAC/HSN) & Export Bills
    ├── shipments/{id}           # Packaging lists, carton dimensions & CBM
    ├── customers/{id}           # B2B buyer directory & credit limits
    ├── suppliers/{id}           # Raw material vendors & purchase orders
    └── settings/config          # Company-specific workflow configurations

/users/{uid}                     # Global User Mapping: uid -> tenantId, role, status
```

### Unique Tenant ID Generation
Tenant IDs are programmatically generated using a URL-safe company slug combined with a high-entropy random suffix (e.g. `royal-heritage-crafts-8f3a`). This guarantees human readability while preventing ID collisions and guessing attacks.

---

## 3. Role-Based Access Control (RBAC) Matrix

Seven dedicated manufacturing roles are defined in [`src/utils/roles.js`](file:///d:/AllProjects/Handicraft-SaaS/src/utils/roles.js):

| Role | Badge | Permissions & Access Scope |
| :--- | :---: | :--- |
| **Owner** | 👑 | Full ownership. Tenant root document, billing, deleting company, inviting admins, and all operational modules. |
| **Admin** | 🛡️ | Operational administrator. Manages team roster, inventory, production, sales, reports, and company settings. Cannot demote Owner. |
| **Manager** | 🧑‍💼 | Plant/general manager. Oversees production stages, inventory, sales orders, and reports. Cannot modify team roles or company billing. |
| **Production** | ⚙️ | Shop-floor supervisor. Manages craftsmanship stages (cutting, carving, polishing, packing), artisan job cards, and material consumption. |
| **Inventory** | 📦 | Store/warehouse manager. Controls raw materials (timber, brass, paints, cartons), stock ledgers, and goods receipt notes. |
| **Sales** | 💼 | Sales & export executive. B2B buyer CRM, domestic sales orders, export shipments, packing lists, and commercial proformas. |
| **Accounts** | 📊 | Finance & compliance. GST tax invoices, export LUT filings, artisan piece-rate wage settlements, and financial ledgers. |

---

## 4. Cloud Functions v2 (`functions/index.js`)

To enforce the rule that **users must never assign themselves privileged roles through client-side writes**, Cloud Functions v2 callable endpoints were implemented using `firebase-admin` and `firebase-functions/v2`:

1. **`registerCompany`:**
   - Validates input parameters.
   - Creates the user in Firebase Authentication.
   - Generates a unique, sanitized `tenantId`.
   - Assigns custom JWT claims server-side: `{ tenantId, role: "Owner" }`.
   - Atomically writes `/tenants/{tenantId}`, `/users/{uid}`, and `/tenants/{tenantId}/staff/{uid}`.
2. **`inviteStaffMember`:**
   - Validates that caller is authenticated and holds `Owner` or `Admin` role for the target tenant.
   - Prohibits assigning the `Owner` role.
   - Prohibits an `Admin` from provisioning another `Admin` (only `Owner` can create Admins).
   - Creates the staff member in Firebase Auth and sets custom claims: `{ tenantId, role }`.
   - Provisions Firestore records under `/users/{newUid}` and `/tenants/{tenantId}/staff/{newUid}`.

---

## 5. Least-Privilege Firestore Security Rules (`firestore.rules`)

The Phase 1 permissive tenant rule was replaced with a granular, least-privilege ruleset:

1. **Global Default Deny:**
   All root collections and legacy restaurant endpoints (`/menuItems`, `/orders`, `/tables`, `/categories`, etc.) are blocked by default:
   ```javascript
   match /{document=**} {
     allow read, write: if false;
   }
   ```
2. **User Profile Protection:**
   Users can read and update their own basic profile info, but **CANNOT** modify their own `tenantId`, `role`, `uid`, or `email` fields.
3. **Cross-Tenant Isolation:**
   ```javascript
   function isTenantMember(tenantId) {
     return isSignedIn() && getTenantId() == tenantId;
   }
   ```
   Users from Company A are rejected with `PERMISSION_DENIED` if attempting to read or write any document in Company B.
4. **Collection-Specific RBAC:**
   - `/rawMaterials`: Only `Inventory`, `Production`, `Manager`, `Admin`, `Owner` can write.
   - `/productionOrders`: Only `Production`, `Manager`, `Admin`, `Owner` can write (`Sales` is denied).
   - `/salesOrders`: Only `Sales`, `Manager`, `Admin`, `Owner` can write (`Production` is denied).
   - `/staff`: Only `Admin` and `Owner` can create or modify staff.

---

## 6. Frontend Authentication & Routing Overhaul

1. **`src/context/AuthContext.jsx`:**
   - Provides global reactive state: `currentUser`, `userProfile`, `tenant`, `tenantId`, `role`, `loading`.
   - Real-time `onAuthStateChanged` session synchronization.
   - Methods: `login(email, password)`, `registerCompany(data)`, `logout()`, `resetPassword(email)`.
2. **`src/components/ProtectedRoute.jsx`:**
   - Completely removes legacy `localStorage.getItem("role")` inspection.
   - Evaluates authentication status and tenant presence.
   - Renders a styled **403 Forbidden** barrier if the user's role lacks access to the target route.
3. **`src/pages/Login.jsx`:**
   - Eradicated hardcoded `admin / admin@7878` bypass.
   - Eradicated plaintext phone number queries.
   - Implemented real Firebase Authentication with password visibility toggle, error mapping, and a password reset modal.
4. **`src/pages/Register.jsx`:**
   - Two-step enterprise onboarding wizard:
     * Step 1: Owner Account Credentials (Full Name, Work Email, Password).
     * Step 2: Company Profile (Enterprise Name, Sector, Operating Currency, Phone, GSTIN, IEC).
   - Automatic tenant initialization and dashboard redirection.
5. **`src/pages/Staff.jsx`:**
   - Upgraded from restaurant staff to **Handicraft Enterprise Team Directory**.
   - Filter by all 7 RBAC roles.
   - "Invite Team Member" modal restricted to `Owner` and `Admin`.
6. **`src/layouts/Sidebar.jsx` & `src/layouts/MainLayout.jsx`:**
   - Dynamic company branding (`tenant?.companyName`).
   - Dynamic user profile pill with initials avatar and role badge.
   - Automatic navigation filtering based on role permissions.
   - Secure one-click sign out via `authService.logoutUser()`.

---

## 7. Automated Security Test Results

Automated security tests were implemented in [`tests/multi-tenant-security.test.mjs`](file:///d:/AllProjects/Handicraft-SaaS/tests/multi-tenant-security.test.mjs) and executed against the **Firebase Firestore Emulator** via `npm run test:security`:

```
=================================================================
   AUTOMATED MULTI-TENANT SECURITY & ISOLATION TEST SUITE
=================================================================

Connected to Firestore Emulator on 127.0.0.1:8080

[PASS] Company A Owner can create their own tenant document
[PASS] SECURITY: Company B CANNOT read Company A tenant data
[PASS] SECURITY: Company B CANNOT write to Company A products catalog
[PASS] SECURITY: Unauthenticated user CANNOT read any tenant data
[PASS] Company A Owner can add products to their own catalog
[PASS] RBAC: Sales staff CANNOT write into production orders
[PASS] RBAC: Sales staff CAN create sales orders
[PASS] DEFAULT DENY: Legacy global /menuItems collection is completely blocked

=================================================================
TEST RESULTS: 8 PASSED, 0 FAILED
=================================================================
```

---

## 8. Build & Verification Status

- `npm run build`: **PASSED (0 errors in 1.01s)**.
- Transformed 71 modules into production-optimized client bundle.
- Legacy restaurant software (`D:\AllProjects\TFT softare complete wirh firebase`) and its live database (`swastikrestrobill`) remained completely untouched and isolated throughout.

---

## 9. Next Steps for Phase 3

With a secure multi-tenant identity foundation in place, the application is ready for **Phase 3: Catalog & Inventory Architecture**:
1. **Raw Material Master:** Wood timber (CFT/logs), metals, brass fittings, finishes, resins, fabrics.
2. **Finished Product Catalog & SKU Engine:** Dimensional variants, finishes, and export classifications.
3. **Bill of Materials (BOM) Sub-Module:** Mathematical consumption ratios linking raw materials to finished products.
