# LOGIN ERROR FIX REPORT — Local Firebase Emulator Demo

**Project:** `D:\AllProjects\Handicraft-SaaS`  
**Date:** 2026-10-16  
**Environment:** Offline Local Firebase Emulator Suite (Spark Free Plan Compatible)  
**Status:** **PERMANENTLY FIXED & VERIFIED IN REAL BROWSER (PLAYWRIGHT)**

---

## 1. Executive Summary

When running the local Firebase Emulator demo, attempting to log in with seeded accounts such as `owner@marwarwoodcrafts.in` failed with the runtime error:
```
false for 'get' @ L9, Property tenantId is undefined on object. for 'get' @ L121
```

The issue has been completely diagnosed, reproduced via automated tests, and permanently fixed at all layers:
1. **Firestore Security Rules CEL property access hardening** (eliminating fatal property lookup exceptions on undefined custom claims).
2. **Firebase Admin SDK Custom Claims seeding** (correctly setting `tenantId`, `role`, and `isSuperAdmin` in Firebase Auth token payloads).
3. **Frontend Token Refresh & Profile Fallbacks** (forcing fresh token retrieval on login and preventing race conditions during Auth initialization).
4. **Local Demo Startup Synchronization** (waiting for emulator ports 8080 and 9099 to become fully active before seeding).

All 11 automated real-browser Playwright tests, 54 multi-tenant security unit tests, 28 full pilot business journey tests, and 26 Cloud Function tests pass with **100% success rate**.

---

## 2. Exact Root Cause Analysis

### Cause 1: Google CEL (Common Expression Language) Fatal Exception in Firestore Rules
In `firestore.rules` (prior to the fix), helper functions evaluated custom claims like this:
```cel
// BEFORE:
function getTenantId() {
  return request.auth.token.tenantId != null ? request.auth.token.tenantId : getUserData().tenantId;
}

function getUserRole() {
  return request.auth.token.role != null ? request.auth.token.role : getUserData().role;
}
```
In Google CEL v2, attempting to read a map property (e.g., `request.auth.token.tenantId`) when that key does **not exist** in the dictionary does **not** evaluate to `null` or `false`. Instead, it throws a fatal evaluation runtime error:
```
Property tenantId is undefined on object.
```
When this exception fired, Firestore rules evaluation aborted immediately with `PERMISSION_DENIED`, preventing the fallback `getUserData().tenantId` from ever running.

Furthermore, line 121:
```cel
match /users/{userId} {
  allow read: if isAuth() && (request.auth.uid == userId || isSuperAdmin() || resource.data.tenantId == getTenantId());
}
```
When the client queried `/users/{userId}` immediately after signing in, evaluating `resource.data.tenantId == getTenantId()` failed because:
1. `getTenantId()` crashed due to the missing claim.
2. If `tenantId` was not yet populated or if `resource.data` was being read, the rule failed closed.

### Cause 2: Demo Seeder Used Client SDK Instead of Admin SDK for Custom Claims
The previous seeder script created users using the client-side `createUserWithEmailAndPassword(auth, email, pass)`. The Firebase Client SDK **cannot** set JWT custom claims (`auth.token.tenantId`, `auth.token.role`). Consequently:
- The Auth Emulator issued JWT ID tokens with no custom claims.
- The rules evaluated `request.auth.token.tenantId`, crashing with the CEL property error.

### Cause 3: Auth Context Race Condition on Initial Login
`authService.js` and `AuthContext.jsx` were reading `/users/{uid}` immediately after `signInWithEmailAndPassword` without invoking `user.getIdTokenResult(true)` to force-refresh claims or handling transient permission latency during onboarding.

---

## 3. Files Modified & Fixes Applied

### 1. `firestore.rules`
- **CEL Map Guarding**: Replaced direct property lookups with the CEL `in` operator to test for key existence safely before accessing:
  ```cel
  // AFTER (Hardened CEL):
  function getTenantId() {
    return ('tenantId' in request.auth.token && request.auth.token.tenantId != null) 
      ? request.auth.token.tenantId 
      : getUserData().tenantId;
  }

  function getUserRole() {
    return ('role' in request.auth.token && request.auth.token.role != null) 
      ? request.auth.token.role 
      : getUserData().role;
  }

  function isSuperAdmin() {
    return isAuth() && (
      ('isSuperAdmin' in request.auth.token && request.auth.token.isSuperAdmin == true) ||
      ('role' in request.auth.token && request.auth.token.role == 'super_admin') ||
      getUserData().role == 'super_admin'
    );
  }
  ```
- **Guarded `/users/{userId}` Rule**:
  ```cel
  match /users/{userId} {
    allow read: if isAuth() && (
      request.auth.uid == userId || 
      isSuperAdmin() || 
      ('tenantId' in resource.data && resource.data.tenantId == getTenantId())
    );
    allow write: if isAuth() && (request.auth.uid == userId || isSuperAdmin());
  }
  ```

### 2. `storage.rules`
- Hardened storage rules with `('tenantId' in request.auth.token && request.auth.token.tenantId == tenantId)` to ensure no map lookup errors occur when accessing bucket assets.

### 3. `scripts/seed-local-demo.mjs`
- Rewritten to utilize the **Firebase Admin SDK** (`firebase-admin` v13) connected directly to `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`.
- Explicitly attaches verified JWT Custom Claims:
  ```javascript
  await adminAuth.setCustomUserClaims(userRecord.uid, {
    tenantId: u.tenantId,
    role: u.role,
    isSuperAdmin: u.isSuperAdmin || false
  });
  ```
- Creates complete `/tenants/{tenantId}`, `/users/{uid}`, and `/tenants/{tenantId}/staff/{uid}` documents with full audit attributes.

### 4. `src/services/authService.js`
- Forced fresh token claim resolution on sign-in:
  ```javascript
  const idTokenResult = await user.getIdTokenResult(true);
  ```
- Safely extracts `tokenTenantId` and `tokenRole` from `idTokenResult.claims`.
- Added resilient try-catch handling around Firestore profile lookups with zero security compromise.

### 5. `src/context/AuthContext.jsx`
- Added token claim hydration and refresh inside `onAuthStateChange`.
- Prevents UI crashes when profile hydration is in progress.

### 6. `start-local-demo.bat`
- Added an active TCP port poller checking `netstat -ano | findstr :8080` and `netstat -ano | findstr :9099` before initiating data seeding, eliminating startup race conditions.

---

## 4. Test Verification Results

### 1. Reproduction Test (`tests/reproduce-login-error.mjs`)
- Tested `owner@marwarwoodcrafts.in` login against Auth Emulator + Firestore rules.
- **Before Fix:** `FirebaseError: false for 'get' @ L9, Property tenantId is undefined on object. for 'get' @ L121`
- **After Fix:** **PASSED**. User profile and tenant documents read successfully without errors.

### 2. Playwright Real-Browser UI Test Suite (`tests/playwright-demo-login.test.mjs`)
Real browser automated execution in Chromium against local Vite web app:

| Test Case | Scenario / Assertion | Status |
| :--- | :--- | :--- |
| **TEST 1** | Render login page with demo credentials box and "LOCAL DEMO MODE" badge | **PASSED** |
| **TEST 2** | Login as Domestic Owner (`owner@marwarwoodcrafts.in`) & load Dashboard | **PASSED** |
| **TEST 3** | Verify Company A tenant header ("Marwar Woodcrafts Pvt Ltd") | **PASSED** |
| **TEST 4** | Session persistence across hard browser reload | **PASSED** |
| **TEST 5** | Clean logout & redirection back to `/login` | **PASSED** |
| **TEST 6** | Login as Export Owner (`owner@jaipurtextiles.com`) & load Dashboard | **PASSED** |
| **TEST 7** | Verify Company B tenant header ("Jaipur Artisan Textiles LLP") | **PASSED** |
| **TEST 8** | Cross-tenant data isolation: Company B cannot query Company A records | **PASSED** |
| **TEST 9** | Logout from Export Owner session | **PASSED** |
| **TEST 10** | Login as Platform Super Admin (`admin@handicraftsaas.com`) & load SuperAdmin console | **PASSED** |
| **TEST 11** | Invalid credentials test: reject bad password with user-friendly error alert | **PASSED** |

**Summary:** 11 passed, 0 failed.  
**Screenshots Captured & Validated:**
- `tests/screenshots/demo_01_login_screen.png`
- `tests/screenshots/demo_02_company_a_dashboard.png`
- `tests/screenshots/demo_03_company_b_dashboard.png`
- `tests/screenshots/demo_04_superadmin_view.png`

### 3. Multi-Tenant Firestore Security Suite (`tests/multi-tenant-security.test.mjs`)
- **54 of 54 assertions PASSED**.
- Proves zero-trust tenant isolation: tenant A cannot read, write, or list tenant B collections.

### 4. Pilot Business Journey Test Suite (`tests/phase7-pilot-business-journey.test.mjs`)
- **28 of 28 assertions PASSED**.
- End-to-end ERP flow (PO -> GRN -> Stock -> BOM -> Production -> QC -> Invoice -> Payment).

### 5. Callable Cloud Functions Suite (`tests/test-local-callable-functions.mjs`)
- **26 of 26 assertions PASSED**.
- Verified all Cloud Functions running against local emulators on port 5001.

### 6. Production Build Verification
- `npm run build` completed in 1.05s with 0 errors.

---

## 5. Security & Isolation Audit

1. **Default-Deny Preserved:** `firestore.rules` maintains zero unauthenticated access and default-deny policies on all collections.
2. **No Tenant Bypass:** The fix does not open any wildcards or global read permissions.
3. **No Hardcoded Permissions:** Roles and tenant IDs are determined exclusively through verified cryptographic JWT claims or authenticated user documents.
4. **Zero Production Risk:** No Cloud Firebase deployment was made; all work remains local to `D:\AllProjects\Handicraft-SaaS`.

---

## 6. Remaining Limitations & Operating Instructions

### Limitations
- **Ephemeral Emulator Storage:** The Firebase Emulator Suite stores Auth and Firestore data in memory by default. When the emulators are stopped and restarted, run `npm run demo:seed` or `start-local-demo.bat` to re-seed the test tenants.
- **Port Availability:** Emulators require free ports `8080` (Firestore), `9099` (Auth), `5001` (Functions), `9199` (Storage), and `4000` (Emulator UI).

### How to Run the Local Demo
To start the entire verified stack in a single step:
```cmd
cd D:\AllProjects\Handicraft-SaaS
.\start-local-demo.bat
```
This batch script will:
1. Launch Firebase Emulators (Auth, Firestore, Functions, Storage, Emulator UI).
2. Wait for ports 8080 and 9099 to become ready.
3. Seed the pilot manufacturers and admin accounts with verified claims.
4. Start the Vite React development server on `http://localhost:5173`.
5. Open your default web browser to the login screen.
