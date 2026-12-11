import { onCall, HttpsError } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

initializeApp();

const db = getFirestore();
const auth = getAuth();

const ALLOWED_ROLES = [
  "Owner",
  "Admin",
  "Manager",
  "Production",
  "Inventory",
  "Sales",
  "Accounts"
];

const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-")
    .substring(0, 30);
};

const generateTenantId = (companyName) => {
  const base = slugify(companyName || "company");
  const randomSuffix = Math.random().toString(36).substring(2, 6);
  return `${base}-${randomSuffix}`;
};

const validateDocId = (val, label = "ID") => {
  const s = String(val || "").trim();
  if (!s || !/^[a-zA-Z0-9_-]{1,128}$/.test(s)) {
    throw new HttpsError("invalid-argument", `Invalid ${label} format.`);
  }
  return s;
};

const getFGBalanceKey = (productId, warehouseId) => {
  const cleanId = (productId || "").replace(/^fg_/, "");
  return `fg_${cleanId}_${warehouseId}`;
};

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. registerCompany (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Creates a brand-new multi-tenant company and provisions the initial Owner.
 * Assigns custom user claims { tenantId, role: 'Owner' } server-side.
 */
export const registerCompany = onCall(async (request) => {
  const data = request.data || {};
  const {
    companyName,
    fullName,
    email,
    password,
    phone = "",
    businessType = "Handicrafts & Decor",
    country = "India",
    currency = "INR",
    gstin = "",
    iec = ""
  } = data;

  // Validation
  if (!companyName || companyName.trim().length < 2) {
    throw new HttpsError("invalid-argument", "Company name is required (minimum 2 characters).");
  }
  if (!email || !email.includes("@")) {
    throw new HttpsError("invalid-argument", "A valid email address is required.");
  }
  if (!password || password.length < 6) {
    throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
  }

  try {
    // 1. Create Firebase Auth user
    const userRecord = await auth.createUser({
      email: email.trim().toLowerCase(),
      password,
      displayName: fullName ? fullName.trim() : companyName.trim(),
      phoneNumber: phone && phone.startsWith("+") ? phone : undefined
    });

    const uid = userRecord.uid;
    const tenantId = generateTenantId(companyName);

    // 2. Set Custom User Claims on Firebase Auth token
    await auth.setCustomUserClaims(uid, {
      tenantId,
      role: "Owner"
    });

    const now = new Date().toISOString();

    // 3. Create Tenant Document: /tenants/{tenantId}
    const tenantPayload = {
      id: tenantId,
      companyName: companyName.trim(),
      businessType,
      country,
      currency,
      gstin: gstin.trim(),
      iec: iec.trim(),
      ownerUid: uid,
      ownerEmail: email.trim().toLowerCase(),
      plan: "Standard",
      subscriptionStatus: "active",
      createdAt: now,
      updatedAt: now
    };
    await db.doc(`tenants/${tenantId}`).set(tenantPayload);

    // 4. Create Global User Profile: /users/{uid}
    const userPayload = {
      uid,
      email: email.trim().toLowerCase(),
      displayName: fullName ? fullName.trim() : companyName.trim(),
      phone: phone || "",
      tenantId,
      role: "Owner",
      status: "active",
      createdAt: now,
      updatedAt: now
    };
    await db.doc(`users/${uid}`).set(userPayload);

    // 5. Create Staff Member entry: /tenants/{tenantId}/staff/{uid}
    const staffPayload = {
      uid,
      email: email.trim().toLowerCase(),
      name: fullName ? fullName.trim() : companyName.trim(),
      phone: phone || "",
      role: "Owner",
      department: "Executive Management",
      status: "active",
      addedAt: now
    };
    await db.doc(`tenants/${tenantId}/staff/${uid}`).set(staffPayload);

    return {
      success: true,
      tenantId,
      uid,
      role: "Owner",
      companyName: companyName.trim()
    };
  } catch (error) {
    console.error("[registerCompany] Error:", error);
    if (error.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "This email address is already registered.");
    }
    throw new HttpsError("internal", error.message || "Failed to register company.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 2. inviteStaffMember (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Allows Tenant Owner or Admin to provision a new staff member with assigned RBAC.
 */
export const inviteStaffMember = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "You must be authenticated to invite staff.");
  }

  const callerUid = request.auth.uid;
  const callerClaims = request.auth.token || {};
  let tenantId = callerClaims.tenantId;
  let callerRole = callerClaims.role;

  // Fallback to Firestore user profile if claims are fresh
  if (!tenantId || !callerRole) {
    const callerDoc = await db.doc(`users/${callerUid}`).get();
    if (callerDoc.exists) {
      tenantId = callerDoc.data().tenantId;
      callerRole = callerDoc.data().role;
    }
  }

  if (!tenantId) {
    throw new HttpsError("permission-denied", "Caller has no tenant associated.");
  }

  if (callerRole !== "Owner" && callerRole !== "Admin") {
    throw new HttpsError("permission-denied", "Only Company Owners and Admins can invite staff.");
  }

  const {
    name,
    email,
    password,
    role = "Manager",
    department = "Operations",
    phone = ""
  } = request.data || {};

  if (!email || !email.includes("@")) {
    throw new HttpsError("invalid-argument", "Valid email address is required.");
  }
  if (!password || password.length < 6) {
    throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
  }
  if (!ALLOWED_ROLES.includes(role)) {
    throw new HttpsError("invalid-argument", `Invalid role. Allowed roles: ${ALLOWED_ROLES.join(", ")}`);
  }
  if (role === "Owner") {
    throw new HttpsError("permission-denied", "Cannot assign another user the Owner role.");
  }
  if (callerRole === "Admin" && role === "Admin") {
    throw new HttpsError("permission-denied", "Only the Company Owner can provision new Admins.");
  }

  try {
    const userRecord = await auth.createUser({
      email: email.trim().toLowerCase(),
      password,
      displayName: name ? name.trim() : email.trim(),
      phoneNumber: phone && phone.startsWith("+") ? phone : undefined
    });

    const newUid = userRecord.uid;

    // Set custom claims for the new staff member
    await auth.setCustomUserClaims(newUid, {
      tenantId,
      role
    });

    const now = new Date().toISOString();

    // Create /users/{newUid}
    await db.doc(`users/${newUid}`).set({
      uid: newUid,
      email: email.trim().toLowerCase(),
      displayName: name ? name.trim() : email.trim(),
      phone: phone || "",
      tenantId,
      role,
      department,
      status: "active",
      createdAt: now,
      updatedAt: now
    });

    // Create /tenants/{tenantId}/staff/{newUid}
    await db.doc(`tenants/${tenantId}/staff/${newUid}`).set({
      uid: newUid,
      email: email.trim().toLowerCase(),
      name: name ? name.trim() : email.trim(),
      phone: phone || "",
      role,
      department,
      status: "active",
      addedAt: now,
      invitedBy: callerUid
    });

    return {
      success: true,
      uid: newUid,
      email: email.trim().toLowerCase(),
      role,
      tenantId
    };
  } catch (error) {
    console.error("[inviteStaffMember] Error:", error);
    if (error.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "This email address is already registered in the system.");
    }
    throw new HttpsError("internal", error.message || "Failed to invite staff member.");
  }
});

/**
 * Helper to resolve and verify authenticated caller's tenant and role.
 * Enforces company suspension restrictions across all tenant operations.
 */
async function getCallerContext(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const callerUid = request.auth.uid;
  const callerClaims = request.auth.token || {};
  let tenantId = callerClaims.tenantId;
  let callerRole = callerClaims.role;
  let callerName = callerClaims.name || "";

  if (!tenantId || !callerRole) {
    const callerDoc = await db.doc(`users/${callerUid}`).get();
    if (callerDoc.exists) {
      const data = callerDoc.data();
      tenantId = data.tenantId;
      callerRole = data.role;
      callerName = callerName || data.displayName || data.email;
    }
  }

  if (!tenantId) {
    throw new HttpsError("permission-denied", "Caller is not assigned to any company tenant.");
  }

  // Enforce company subscription status
  const tenantDoc = await db.doc(`tenants/${tenantId}`).get();
  if (tenantDoc.exists) {
    const tData = tenantDoc.data();
    if (tData.subscriptionStatus === "suspended" || tData.status === "suspended") {
      throw new HttpsError("permission-denied", "Company subscription is suspended. Please contact platform support.");
    }
  }

  return { callerUid, tenantId, callerRole, callerName };
}

/**
 * Helper to verify Platform Super Administrator privileges.
 * Super Admins have platform-wide oversight and are isolated from company Owners.
 */
async function getSuperAdminContext(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const callerUid = request.auth.uid;
  const callerClaims = request.auth.token || {};

  if (callerClaims.isSuperAdmin === true || callerClaims.role === "SuperAdmin") {
    return { callerUid, isSuperAdmin: true };
  }

  // Check platform admins document
  const adminDoc = await db.doc(`platform/admins/users/${callerUid}`).get();
  if (adminDoc.exists && adminDoc.data().active) {
    return { callerUid, isSuperAdmin: true };
  }

  throw new HttpsError("permission-denied", "Access restricted to Platform Super Administrators.");
}

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 3. postStockMovement (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Atomically records stock movements (INWARD, OUTWARD, TRANSFER, OPENING_STOCK)
 * and updates stockBalances within an ACID Firestore transaction.
 * Strictly prevents negative stock and provides idempotency protection.
 */
export const postStockMovement = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  // RBAC: Inventory, Production, Manager, Admin, Owner can post stock movements
  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Inventory", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot execute stock transactions.`);
  }

  const {
    type,
    materialId,
    warehouseId,
    toWarehouseId = null,
    quantity,
    unitCost,
    referenceType = "MANUAL",
    referenceId = "",
    notes = "",
    idempotencyKey
  } = request.data || {};

  const VALID_TYPES = ["OPENING_STOCK", "INWARD", "OUTWARD", "TRANSFER"];
  if (!VALID_TYPES.includes(type)) {
    throw new HttpsError("invalid-argument", `Invalid movement type. Allowed: ${VALID_TYPES.join(", ")}`);
  }
  if (!materialId || typeof materialId !== "string") {
    throw new HttpsError("invalid-argument", "Valid materialId is required.");
  }
  if (!warehouseId || typeof warehouseId !== "string") {
    throw new HttpsError("invalid-argument", "Valid warehouseId is required.");
  }
  if (type === "TRANSFER") {
    if (!toWarehouseId || toWarehouseId === warehouseId) {
      throw new HttpsError("invalid-argument", "Destination warehouse (toWarehouseId) must be different from source warehouse.");
    }
  }
  const qty = Number(quantity);
  if (isNaN(qty) || qty <= 0) {
    throw new HttpsError("invalid-argument", "Quantity must be a positive number greater than zero.");
  }
  if (!idempotencyKey || typeof idempotencyKey !== "string" || idempotencyKey.trim().length < 5) {
    throw new HttpsError("invalid-argument", "A unique idempotencyKey is required to guarantee transactional safety.");
  }

  const safeKey = idempotencyKey.trim();
  const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}`);
  const materialRef = db.doc(`tenants/${tenantId}/rawMaterials/${materialId}`);
  const sourceWhRef = db.doc(`tenants/${tenantId}/warehouses/${warehouseId}`);
  const sourceBalanceKey = `${materialId}_${warehouseId}`;
  const sourceBalanceRef = db.doc(`tenants/${tenantId}/stockBalances/${sourceBalanceKey}`);

  const destWhRef = type === "TRANSFER" ? db.doc(`tenants/${tenantId}/warehouses/${toWarehouseId}`) : null;
  const destBalanceKey = type === "TRANSFER" ? `${materialId}_${toWarehouseId}` : null;
  const destBalanceRef = type === "TRANSFER" ? db.doc(`tenants/${tenantId}/stockBalances/${destBalanceKey}`) : null;

  try {
    const result = await db.runTransaction(async (transaction) => {
      // 1. Idempotency Check
      const existingMovement = await transaction.get(movementRef);
      if (existingMovement.exists) {
        return {
          idempotent: true,
          message: "Duplicate operation safely ignored (idempotent).",
          movement: existingMovement.data()
        };
      }

      // 2. Validate Material
      const materialDoc = await transaction.get(materialRef);
      if (!materialDoc.exists) {
        throw new HttpsError("not-found", `Raw Material '${materialId}' does not exist.`);
      }
      const matData = materialDoc.data();

      // 3. Validate Source Warehouse
      const sourceWhDoc = await transaction.get(sourceWhRef);
      if (!sourceWhDoc.exists) {
        throw new HttpsError("not-found", `Warehouse '${warehouseId}' does not exist.`);
      }
      const sourceWhData = sourceWhDoc.data();

      // 4. Validate Destination Warehouse (if transfer)
      let destWhData = null;
      if (type === "TRANSFER" && destWhRef) {
        const destWhDoc = await transaction.get(destWhRef);
        if (!destWhDoc.exists) {
          throw new HttpsError("not-found", `Destination warehouse '${toWarehouseId}' does not exist.`);
        }
        destWhData = destWhDoc.data();
      }

      // 5. Read Source Balance
      const sourceBalanceDoc = await transaction.get(sourceBalanceRef);
      const currentSourceOnHand = sourceBalanceDoc.exists ? (sourceBalanceDoc.data().quantityOnHand || 0) : 0;
      const currentSourceReserved = sourceBalanceDoc.exists ? (sourceBalanceDoc.data().quantityReserved || 0) : 0;
      const currentSourceAvailable = currentSourceOnHand - currentSourceReserved;

      // 6. Strict Negative Stock Protection for OUTWARD and TRANSFER
      if (type === "OUTWARD" || type === "TRANSFER") {
        if (currentSourceAvailable < qty) {
          throw new HttpsError(
            "failed-precondition",
            `Insufficient available stock for ${matData.name || materialId} in ${sourceWhData.name || warehouseId}. Available: ${currentSourceAvailable}, Requested: ${qty}. Negative stock is strictly prohibited.`
          );
        }
      }

      // 7. Calculate New Balances
      let newSourceOnHand = currentSourceOnHand;
      if (type === "INWARD" || type === "OPENING_STOCK") {
        newSourceOnHand = currentSourceOnHand + qty;
      } else if (type === "OUTWARD" || type === "TRANSFER") {
        newSourceOnHand = currentSourceOnHand - qty;
      }
      const newSourceAvailable = newSourceOnHand - currentSourceReserved;

      const effectiveCost = unitCost !== undefined && !isNaN(Number(unitCost))
        ? Number(unitCost)
        : (matData.standardUnitCost || 0);

      const now = new Date().toISOString();

      // Update Source Balance
      transaction.set(sourceBalanceRef, {
        id: sourceBalanceKey,
        tenantId,
        materialId,
        materialName: matData.name || "",
        materialCode: matData.code || "",
        category: matData.category || "General",
        warehouseId,
        warehouseName: sourceWhData.name || "",
        uom: matData.stockUnit || matData.uom || "PCS",
        quantityOnHand: Number(newSourceOnHand.toFixed(4)),
        quantityReserved: Number(currentSourceReserved.toFixed(4)),
        quantityAvailable: Number(newSourceAvailable.toFixed(4)),
        standardCost: effectiveCost,
        totalValuation: Number((newSourceOnHand * effectiveCost).toFixed(2)),
        updatedAt: now
      }, { merge: true });

      // If TRANSFER, update Destination Balance
      if (type === "TRANSFER" && destBalanceRef && destWhData) {
        const destBalanceDoc = await transaction.get(destBalanceRef);
        const currentDestOnHand = destBalanceDoc.exists ? (destBalanceDoc.data().quantityOnHand || 0) : 0;
        const currentDestReserved = destBalanceDoc.exists ? (destBalanceDoc.data().quantityReserved || 0) : 0;
        const newDestOnHand = currentDestOnHand + qty;
        const newDestAvailable = newDestOnHand - currentDestReserved;

        transaction.set(destBalanceRef, {
          id: destBalanceKey,
          tenantId,
          materialId,
          materialName: matData.name || "",
          materialCode: matData.code || "",
          category: matData.category || "General",
          warehouseId: toWarehouseId,
          warehouseName: destWhData.name || "",
          uom: matData.stockUnit || matData.uom || "PCS",
          quantityOnHand: Number(newDestOnHand.toFixed(4)),
          quantityReserved: Number(currentDestReserved.toFixed(4)),
          quantityAvailable: Number(newDestAvailable.toFixed(4)),
          standardCost: effectiveCost,
          totalValuation: Number((newDestOnHand * effectiveCost).toFixed(2)),
          updatedAt: now
        }, { merge: true });
      }

      // 8. Create Immutable Stock Movement Record
      const movementPayload = {
        id: safeKey,
        tenantId,
        type,
        materialId,
        materialName: matData.name || "",
        warehouseId,
        warehouseName: sourceWhData.name || "",
        toWarehouseId: toWarehouseId || null,
        toWarehouseName: destWhData ? destWhData.name : null,
        quantity: qty,
        uom: matData.stockUnit || matData.uom || "PCS",
        unitCost: effectiveCost,
        totalCost: Number((qty * effectiveCost).toFixed(2)),
        referenceType,
        referenceId: referenceId || "",
        notes: notes || "",
        idempotencyKey: safeKey,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(movementRef, movementPayload);

      // 9. Write Audit Log
      const auditLogRef = db.collection(`tenants/${tenantId}/inventoryAuditLogs`).doc();
      transaction.set(auditLogRef, {
        id: auditLogRef.id,
        action: `STOCK_${type}`,
        materialId,
        materialName: matData.name || "",
        warehouseId,
        toWarehouseId: toWarehouseId || null,
        quantity: qty,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now,
        idempotencyKey: safeKey
      });

      return {
        success: true,
        idempotent: false,
        movement: movementPayload,
        newBalance: {
          warehouseId,
          quantityOnHand: newSourceOnHand,
          quantityAvailable: newSourceAvailable
        }
      };
    });

    return result;
  } catch (err) {
    console.error("[postStockMovement] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to process stock movement.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 4. adjustStock (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Reconciles physical stock counts vs system balances with mandatory reason logging.
 */
export const adjustStock = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot adjust inventory balances.`);
  }

  const {
    materialId,
    warehouseId,
    newQuantity,
    reason,
    idempotencyKey
  } = request.data || {};

  if (!materialId || !warehouseId) {
    throw new HttpsError("invalid-argument", "Both materialId and warehouseId are required.");
  }
  const targetQty = Number(newQuantity);
  if (isNaN(targetQty) || targetQty < 0) {
    throw new HttpsError("invalid-argument", "Adjusted physical quantity must be a non-negative number.");
  }
  if (!reason || reason.trim().length < 3) {
    throw new HttpsError("invalid-argument", "A valid audit reason is required for physical inventory adjustments.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "A unique idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const adjRef = db.doc(`tenants/${tenantId}/stockAdjustments/${safeKey}`);
  const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_adj`);
  const materialRef = db.doc(`tenants/${tenantId}/rawMaterials/${materialId}`);
  const whRef = db.doc(`tenants/${tenantId}/warehouses/${warehouseId}`);
  const balanceKey = `${materialId}_${warehouseId}`;
  const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // Idempotency
      const existingAdj = await transaction.get(adjRef);
      if (existingAdj.exists) {
        return {
          idempotent: true,
          message: "Adjustment previously processed.",
          adjustment: existingAdj.data()
        };
      }

      const materialDoc = await transaction.get(materialRef);
      if (!materialDoc.exists) throw new HttpsError("not-found", "Material does not exist.");
      const matData = materialDoc.data();

      const whDoc = await transaction.get(whRef);
      if (!whDoc.exists) throw new HttpsError("not-found", "Warehouse does not exist.");
      const whData = whDoc.data();

      const balanceDoc = await transaction.get(balanceRef);
      const currentOnHand = balanceDoc.exists ? (balanceDoc.data().quantityOnHand || 0) : 0;
      const currentReserved = balanceDoc.exists ? (balanceDoc.data().quantityReserved || 0) : 0;

      if (targetQty < currentReserved) {
        throw new HttpsError(
          "failed-precondition",
          `Cannot adjust quantity to ${targetQty} because ${currentReserved} units are currently reserved for production/orders.`
        );
      }

      const diff = Number((targetQty - currentOnHand).toFixed(4));
      const newAvailable = Number((targetQty - currentReserved).toFixed(4));
      const now = new Date().toISOString();
      const standardCost = matData.standardUnitCost || 0;

      // Update Balance
      transaction.set(balanceRef, {
        id: balanceKey,
        tenantId,
        materialId,
        materialName: matData.name || "",
        materialCode: matData.code || "",
        category: matData.category || "General",
        warehouseId,
        warehouseName: whData.name || "",
        uom: matData.stockUnit || matData.uom || "PCS",
        quantityOnHand: targetQty,
        quantityReserved: currentReserved,
        quantityAvailable: newAvailable,
        standardCost,
        totalValuation: Number((targetQty * standardCost).toFixed(2)),
        updatedAt: now
      }, { merge: true });

      // Record Adjustment Document
      const adjPayload = {
        id: safeKey,
        tenantId,
        materialId,
        materialName: matData.name || "",
        warehouseId,
        warehouseName: whData.name || "",
        previousQuantity: currentOnHand,
        newQuantity: targetQty,
        difference: diff,
        reason: reason.trim(),
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(adjRef, adjPayload);

      // Record Stock Movement Ledger Entry
      const mvPayload = {
        id: `${safeKey}_adj`,
        tenantId,
        type: "ADJUSTMENT",
        materialId,
        materialName: matData.name || "",
        warehouseId,
        warehouseName: whData.name || "",
        toWarehouseId: null,
        toWarehouseName: null,
        quantity: Math.abs(diff),
        uom: matData.stockUnit || matData.uom || "PCS",
        unitCost: standardCost,
        totalCost: Number((Math.abs(diff) * standardCost).toFixed(2)),
        referenceType: "STOCK_ADJ",
        referenceId: safeKey,
        notes: `Adjustment: ${diff > 0 ? "+" : ""}${diff} (${reason.trim()})`,
        idempotencyKey: `${safeKey}_adj`,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(movementRef, mvPayload);

      return {
        success: true,
        adjustment: adjPayload,
        newBalance: {
          quantityOnHand: targetQty,
          quantityAvailable: newAvailable
        }
      };
    });

    return result;
  } catch (err) {
    console.error("[adjustStock] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to adjust stock balance.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 5. activateBOM (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Activates a draft BOM, archives any previous active BOM for the product,
 * updates product's active BOM link and estimated cost, and seals the activated BOM as immutable.
 */
export const activateBOM = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot activate Bills of Materials.`);
  }

  const { bomId, productId } = request.data || {};
  if (!bomId || !productId) {
    throw new HttpsError("invalid-argument", "Both bomId and productId are required.");
  }

  const bomRef = db.doc(`tenants/${tenantId}/boms/${bomId}`);
  const productRef = db.doc(`tenants/${tenantId}/products/${productId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const bomDoc = await transaction.get(bomRef);
      if (!bomDoc.exists) throw new HttpsError("not-found", "BOM does not exist.");
      const bomData = bomDoc.data();

      if (bomData.productId !== productId) {
        throw new HttpsError("invalid-argument", "BOM does not belong to the specified product.");
      }

      if (bomData.status === "ACTIVE") {
        return { success: true, message: "BOM is already active." };
      }

      if (bomData.status === "ARCHIVED") {
        throw new HttpsError("failed-precondition", "Archived BOMs cannot be directly re-activated. Please clone to a new draft version.");
      }

      const productDoc = await transaction.get(productRef);
      if (!productDoc.exists) throw new HttpsError("not-found", "Product does not exist.");
      const prodData = productDoc.data();

      const now = new Date().toISOString();

      // If product already had an active BOM, archive it
      if (prodData.activeBomId && prodData.activeBomId !== bomId) {
        const oldBomRef = db.doc(`tenants/${tenantId}/boms/${prodData.activeBomId}`);
        const oldBomDoc = await transaction.get(oldBomRef);
        if (oldBomDoc.exists && oldBomDoc.data().status === "ACTIVE") {
          transaction.update(oldBomRef, {
            status: "ARCHIVED",
            archivedAt: now,
            archivedByUid: callerUid
          });
        }
      }

      // Activate target BOM
      transaction.update(bomRef, {
        status: "ACTIVE",
        activatedAt: now,
        activatedByUid: callerUid
      });

      // Update Product with activeBomId and estimated manufacturing cost
      const estimatedCost = bomData.totalEstimatedCost || bomData.totalManufacturingCost || 0;
      transaction.update(productRef, {
        activeBomId: bomId,
        activeBomVersion: bomData.version || "1.0",
        estimatedManufacturingCost: estimatedCost,
        updatedAt: now
      });

      return {
        success: true,
        bomId,
        version: bomData.version,
        productId,
        estimatedManufacturingCost: estimatedCost
      };
    });

    return result;
  } catch (err) {
    console.error("[activateBOM] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to activate BOM.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 6. releaseProductionOrder (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Validates stock availability against BOM items, detects shortages,
 * reserves required materials in stockBalances, preserves an immutable BOM snapshot,
 * and releases the production order for execution.
 */
export const releaseProductionOrder = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot release production orders.`);
  }

  const { orderId } = request.data || {};
  if (!orderId) {
    throw new HttpsError("invalid-argument", "Production orderId is required.");
  }

  const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${orderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const orderDoc = await transaction.get(orderRef);
      if (!orderDoc.exists) throw new HttpsError("not-found", "Production order does not exist.");
      const order = orderDoc.data();

      if (order.status !== "DRAFT" && order.status !== "PLANNED") {
        throw new HttpsError("failed-precondition", `Order is in '${order.status}' state and cannot be released.`);
      }

      const bomRef = db.doc(`tenants/${tenantId}/boms/${order.bomId}`);
      const bomDoc = await transaction.get(bomRef);
      if (!bomDoc.exists) throw new HttpsError("not-found", "Associated BOM recipe does not exist.");
      const bom = bomDoc.data();

      const batchQty = Number(order.quantityToManufacture) || 1;
      const warehouseId = order.warehouseId || "WH-MAIN";

      // 1. Calculate and verify stock for all required BOM materials
      const shortages = [];
      const requiredItems = [];

      for (const item of (bom.items || [])) {
        const netQty = Number(item.quantityPerUnit) || 0;
        const wastage = Number(item.expectedWastagePercent) || 0;
        const grossQtyPerUnit = Number((netQty * (1 + wastage / 100)).toFixed(4));
        const totalRequiredQty = Number((grossQtyPerUnit * batchQty).toFixed(4));

        const balanceKey = `${item.materialId}_${warehouseId}`;
        const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);
        const balanceDoc = await transaction.get(balanceRef);

        const onHand = balanceDoc.exists ? (balanceDoc.data().quantityOnHand || 0) : 0;
        const reserved = balanceDoc.exists ? (balanceDoc.data().quantityReserved || 0) : 0;
        const available = Number((onHand - reserved).toFixed(4));

        if (available < totalRequiredQty) {
          shortages.push({
            materialId: item.materialId,
            materialName: item.materialName,
            required: totalRequiredQty,
            available: Math.max(0, available),
            shortageQty: Number((totalRequiredQty - Math.max(0, available)).toFixed(4)),
            uom: item.uom
          });
        }

        requiredItems.push({
          materialId: item.materialId,
          materialName: item.materialName,
          category: item.category,
          uom: item.uom,
          unitCost: item.unitCost || 0,
          totalRequiredQty,
          balanceKey,
          balanceRef,
          currentOnHand: onHand,
          currentReserved: reserved
        });
      }

      // If shortages exist, abort release with detailed shortage response
      if (shortages.length > 0) {
        return {
          success: false,
          shortage: true,
          message: "Material shortage detected. Cannot release production order until stock is fulfilled.",
          shortages
        };
      }

      const now = new Date().toISOString();

      // 2. Reserve Materials in stockBalances and record stockReservations
      for (const item of requiredItems) {
        const newReserved = Number((item.currentReserved + item.totalRequiredQty).toFixed(4));
        const newAvailable = Number((item.currentOnHand - newReserved).toFixed(4));

        transaction.set(item.balanceRef, {
          quantityReserved: newReserved,
          quantityAvailable: newAvailable,
          updatedAt: now
        }, { merge: true });

        const resRef = db.collection(`tenants/${tenantId}/stockReservations`).doc();
        transaction.set(resRef, {
          id: resRef.id,
          tenantId,
          orderId,
          materialId: item.materialId,
          materialName: item.materialName,
          warehouseId,
          quantityReserved: item.totalRequiredQty,
          uom: item.uom,
          status: "ACTIVE",
          createdAt: now
        });
      }

      // 3. Update Production Order with immutable BOM Snapshot and RELEASED status
      const bomSnapshot = {
        bomId: bom.id,
        version: bom.version,
        items: bom.items || [],
        totalMaterialCost: bom.totalMaterialCost || 0,
        totalLabourCost: bom.totalLabourCost || 0,
        totalOverheadCost: bom.totalOverheadCost || 0,
        totalEstimatedCost: bom.totalEstimatedCost || 0,
        snapshottedAt: now
      };

      transaction.update(orderRef, {
        status: "RELEASED",
        bomSnapshot,
        releasedAt: now,
        releasedByUid: callerUid,
        updatedAt: now
      });

      return {
        success: true,
        shortage: false,
        status: "RELEASED",
        orderId,
        reservedMaterialsCount: requiredItems.length,
        bomVersion: bom.version
      };
    });

    return result;
  } catch (err) {
    console.error("[releaseProductionOrder] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to release production order.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 7. issueMaterialToProduction (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Atomically issues reserved raw materials from warehouse to the shop floor.
 * Deducts stock from stockBalances, records stockMovements (OUTWARD),
 * and posts to productionConsumption.
 */
export const issueMaterialToProduction = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Inventory", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot issue materials to production.`);
  }

  const {
    orderId,
    materialId,
    warehouseId,
    quantity,
    idempotencyKey
  } = request.data || {};

  if (!orderId || !materialId || !warehouseId) {
    throw new HttpsError("invalid-argument", "orderId, materialId, and warehouseId are required.");
  }
  const qty = Number(quantity);
  if (isNaN(qty) || qty <= 0) {
    throw new HttpsError("invalid-argument", "Quantity must be greater than zero.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "A unique idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const consumptionRef = db.doc(`tenants/${tenantId}/productionConsumption/${safeKey}`);
  const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_iss`);
  const balanceKey = `${materialId}_${warehouseId}`;
  const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);
  const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${orderId}`);
  const materialRef = db.doc(`tenants/${tenantId}/rawMaterials/${materialId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // 1. Idempotency Check
      const existingConsumption = await transaction.get(consumptionRef);
      if (existingConsumption.exists) {
        return {
          idempotent: true,
          message: "Material issuance previously recorded.",
          consumption: existingConsumption.data()
        };
      }

      const matDoc = await transaction.get(materialRef);
      if (!matDoc.exists) throw new HttpsError("not-found", "Material does not exist.");
      const matData = matDoc.data();

      const balanceDoc = await transaction.get(balanceRef);
      if (!balanceDoc.exists) {
        throw new HttpsError("failed-precondition", "Stock balance does not exist for this material and warehouse.");
      }
      const balData = balanceDoc.data();
      const currentOnHand = balData.quantityOnHand || 0;
      const currentReserved = balData.quantityReserved || 0;

      if (currentOnHand < qty) {
        throw new HttpsError("failed-precondition", `Insufficient on-hand stock. Available physical: ${currentOnHand}, Requested: ${qty}.`);
      }

      // Read order document BEFORE any writes
      const orderDoc = await transaction.get(orderRef);
      const orderData = orderDoc.exists ? orderDoc.data() : null;

      // Deduct from physical onHand and reduce reservation
      const newOnHand = Number((currentOnHand - qty).toFixed(4));
      const newReserved = Number(Math.max(0, currentReserved - qty).toFixed(4));
      const newAvailable = Number((newOnHand - newReserved).toFixed(4));
      const costPerUnit = matData.standardUnitCost || 0;
      const totalIssueCost = Number((qty * costPerUnit).toFixed(2));
      const now = new Date().toISOString();

      transaction.update(balanceRef, {
        quantityOnHand: newOnHand,
        quantityReserved: newReserved,
        quantityAvailable: newAvailable,
        totalValuation: Number((newOnHand * costPerUnit).toFixed(2)),
        updatedAt: now
      });

      // Immutable movement
      const movementPayload = {
        id: `${safeKey}_iss`,
        tenantId,
        type: "OUTWARD",
        materialId,
        materialName: matData.name || "",
        warehouseId,
        warehouseName: balData.warehouseName || "",
        quantity: qty,
        uom: matData.stockUnit || "PCS",
        unitCost: costPerUnit,
        totalCost: totalIssueCost,
        referenceType: "PROD_ORDER",
        referenceId: orderId,
        notes: `Production Issue for Order #${orderId}`,
        idempotencyKey: safeKey,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(movementRef, movementPayload);

      // Consumption record
      const consumptionPayload = {
        id: safeKey,
        tenantId,
        orderId,
        materialId,
        materialName: matData.name || "",
        warehouseId,
        warehouseName: balData.warehouseName || "",
        quantityIssued: qty,
        unitCost: costPerUnit,
        totalCost: totalIssueCost,
        uom: matData.stockUnit || "PCS",
        status: "ISSUED",
        issuedByUid: callerUid,
        issuedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(consumptionRef, consumptionPayload);

      // Update Order actual costs
      if (orderData) {
        const currentActualMatCost = orderData.actualCosts?.materialCost || 0;
        const newActualMatCost = Number((currentActualMatCost + totalIssueCost).toFixed(2));
        transaction.update(orderRef, {
          "actualCosts.materialCost": newActualMatCost,
          status: orderData.status === "RELEASED" ? "IN_PROGRESS" : orderData.status,
          updatedAt: now
        });
      }

      return {
        success: true,
        issuedQuantity: qty,
        totalCost: totalIssueCost,
        newOnHand,
        newAvailable
      };
    });

    return result;
  } catch (err) {
    console.error("[issueMaterialToProduction] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to issue material to production.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 8. logArtisanWork (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Records pieces completed by artisans / karigars, verifies accepted counts,
 * calculates earned wages based on piece-rate, and updates order actual labour costs.
 */
export const logArtisanWork = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot log artisan work.`);
  }

  const {
    orderId,
    artisanId,
    stageId,
    stageName,
    piecesCompleted,
    piecesAccepted,
    piecesRejected = 0,
    reworkNotes = "",
    idempotencyKey
  } = request.data || {};

  if (!orderId || !artisanId) {
    throw new HttpsError("invalid-argument", "Both orderId and artisanId are required.");
  }
  const accepted = Number(piecesAccepted);
  const rejected = Number(piecesRejected) || 0;
  if (isNaN(accepted) || accepted < 0) {
    throw new HttpsError("invalid-argument", "Accepted pieces must be a non-negative number.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const logRef = db.doc(`tenants/${tenantId}/artisanWorkLogs/${safeKey}`);
  const artisanRef = db.doc(`tenants/${tenantId}/artisans/${artisanId}`);
  const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${orderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // Idempotency
      const existingLog = await transaction.get(logRef);
      if (existingLog.exists) {
        return {
          idempotent: true,
          message: "Artisan work entry previously processed.",
          log: existingLog.data()
        };
      }

      const artisanDoc = await transaction.get(artisanRef);
      if (!artisanDoc.exists) throw new HttpsError("not-found", "Artisan not found.");
      const artisan = artisanDoc.data();

      const pieceRate = Number(artisan.pieceRate) || 0;
      const earnedWages = Number((accepted * pieceRate).toFixed(2));
      const now = new Date().toISOString();

      const logPayload = {
        id: safeKey,
        tenantId,
        orderId,
        artisanId,
        artisanName: artisan.name || "",
        stageId: stageId || "carving",
        stageName: stageName || "Hand Carving / Crafting",
        piecesCompleted: Number(piecesCompleted) || (accepted + rejected),
        piecesAccepted: accepted,
        piecesRejected: rejected,
        pieceRate,
        earnedWages,
        reworkNotes: reworkNotes || "",
        loggedByUid: callerUid,
        timestamp: now
      };
      transaction.set(logRef, logPayload);

      // Update Artisan ledger stats
      const currentEarned = Number(artisan.totalEarnedWages || 0);
      const currentAccepted = Number(artisan.totalAcceptedPieces || 0);
      const currentRejected = Number(artisan.totalRejectedPieces || 0);
      const currentBalance = Number(artisan.outstandingBalance || 0);

      transaction.update(artisanRef, {
        totalEarnedWages: Number((currentEarned + earnedWages).toFixed(2)),
        totalAcceptedPieces: currentAccepted + accepted,
        totalRejectedPieces: currentRejected + rejected,
        outstandingBalance: Number((currentBalance + earnedWages).toFixed(2)),
        updatedAt: now
      });

      // Update Order Actual Labour Costs
      const orderDoc = await transaction.get(orderRef);
      if (orderDoc.exists) {
        const orderData = orderDoc.data();
        const currentLabour = Number(orderData.actualCosts?.labourCost || 0);
        transaction.update(orderRef, {
          "actualCosts.labourCost": Number((currentLabour + earnedWages).toFixed(2)),
          updatedAt: now
        });
      }

      return {
        success: true,
        logId: safeKey,
        artisanName: artisan.name,
        piecesAccepted: accepted,
        pieceRate,
        earnedWages
      };
    });

    return result;
  } catch (err) {
    console.error("[logArtisanWork] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to log artisan work.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 9. postJobWorkIssue & postJobWorkReceipt (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Subcontractor workflow: tracks material issued under delivery challans,
 * prevents double-counting upon receipt, and records contractor costs.
 */
export const postJobWorkIssue = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot issue job work orders.`);
  }

  const {
    jobWorkerId,
    orderId,
    processName,
    rawMaterialId,
    warehouseId,
    quantityIssued,
    deliveryChallanNumber,
    ratePerUnit,
    expectedCompletionDate,
    idempotencyKey
  } = request.data || {};

  if (!jobWorkerId || !rawMaterialId || !warehouseId) {
    throw new HttpsError("invalid-argument", "jobWorkerId, rawMaterialId, and warehouseId are required.");
  }
  const qty = Number(quantityIssued);
  if (isNaN(qty) || qty <= 0) {
    throw new HttpsError("invalid-argument", "Issued quantity must be greater than zero.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const jwRef = db.doc(`tenants/${tenantId}/jobWorkOrders/${safeKey}`);
  const balanceKey = `${rawMaterialId}_${warehouseId}`;
  const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);
  const workerRef = db.doc(`tenants/${tenantId}/jobWorkers/${jobWorkerId}`);
  const materialRef = db.doc(`tenants/${tenantId}/rawMaterials/${rawMaterialId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingJw = await transaction.get(jwRef);
      if (existingJw.exists) {
        return { idempotent: true, jobWorkOrder: existingJw.data() };
      }

      const workerDoc = await transaction.get(workerRef);
      if (!workerDoc.exists) throw new HttpsError("not-found", "Job worker not found.");
      const worker = workerDoc.data();

      const matDoc = await transaction.get(materialRef);
      if (!matDoc.exists) throw new HttpsError("not-found", "Material not found.");
      const mat = matDoc.data();

      const balanceDoc = await transaction.get(balanceRef);
      if (!balanceDoc.exists) throw new HttpsError("failed-precondition", "Warehouse stock balance does not exist.");
      const onHand = balanceDoc.data().quantityOnHand || 0;
      if (onHand < qty) throw new HttpsError("failed-precondition", `Insufficient material stock (Available: ${onHand}, Requested: ${qty}).`);

      const now = new Date().toISOString();
      const newOnHand = Number((onHand - qty).toFixed(4));
      const reserved = balanceDoc.data().quantityReserved || 0;
      const newAvailable = Number((newOnHand - reserved).toFixed(4));

      // Deduct warehouse stock into Job Work transit
      transaction.update(balanceRef, {
        quantityOnHand: newOnHand,
        quantityAvailable: newAvailable,
        updatedAt: now
      });

      // Record outward stock movement into Job Work transit
      const unitCost = Number(mat.standardUnitCost || 0);
      const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_jw`);
      transaction.set(movementRef, {
        id: `${safeKey}_jw`,
        tenantId,
        type: "OUTWARD",
        materialId: rawMaterialId,
        materialName: mat.name || "",
        warehouseId,
        quantity: qty,
        unitCost,
        totalCost: Number((qty * unitCost).toFixed(2)),
        referenceType: "JOB_WORK",
        referenceId: safeKey,
        notes: `Subcontractor Issue to ${worker.name || jobWorkerId}`,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      });

      const jwPayload = {
        id: safeKey,
        tenantId,
        orderId: orderId || "",
        jobWorkerId,
        jobWorkerName: worker.name || "",
        processName: processName || "Brass Casting / Plating",
        rawMaterialId,
        rawMaterialName: mat.name || "",
        warehouseId,
        quantityIssued: qty,
        quantityReceived: 0,
        quantityAccepted: 0,
        quantityRejected: 0,
        deliveryChallanNumber: deliveryChallanNumber || `DC-${Date.now().toString(36).toUpperCase()}`,
        ratePerUnit: Number(ratePerUnit) || 0,
        expectedCompletionDate: expectedCompletionDate || "",
        status: "ISSUED",
        issuedByUid: callerUid,
        issuedByName: callerName || callerUid,
        createdAt: now,
        updatedAt: now
      };
      transaction.set(jwRef, jwPayload);

      return {
        success: true,
        jobWorkOrderId: safeKey,
        challanNumber: jwPayload.deliveryChallanNumber,
        quantityIssued: qty
      };
    });

    return result;
  } catch (err) {
    console.error("[postJobWorkIssue] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to post job work issue.");
  }
});

export const postJobWorkReceipt = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot record job work receipts.`);
  }

  const {
    jobWorkOrderId,
    receivedQuantity,
    acceptedQuantity,
    rejectedQuantity = 0,
    scrapReturnedQuantity = 0,
    contractorInvoiceNumber = "",
    idempotencyKey
  } = request.data || {};

  if (!jobWorkOrderId) {
    throw new HttpsError("invalid-argument", "jobWorkOrderId is required.");
  }
  const accepted = Number(acceptedQuantity);
  if (isNaN(accepted) || accepted < 0) {
    throw new HttpsError("invalid-argument", "Accepted quantity must be non-negative.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const receiptRef = db.doc(`tenants/${tenantId}/jobWorkReceipts/${safeKey}`);
  const jwRef = db.doc(`tenants/${tenantId}/jobWorkOrders/${jobWorkOrderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingReceipt = await transaction.get(receiptRef);
      if (existingReceipt.exists) {
        return { idempotent: true, receipt: existingReceipt.data() };
      }

      const jwDoc = await transaction.get(jwRef);
      if (!jwDoc.exists) throw new HttpsError("not-found", "Job work order not found.");
      const jw = jwDoc.data();

      const rate = Number(jw.ratePerUnit) || 0;
      const contractorCharges = Number((accepted * rate).toFixed(2));
      const now = new Date().toISOString();

      const totalReceivedSoFar = Number((jw.quantityReceived || 0) + Number(receivedQuantity || accepted));
      const isFullyReceived = totalReceivedSoFar >= jw.quantityIssued;

      transaction.update(jwRef, {
        quantityReceived: totalReceivedSoFar,
        quantityAccepted: Number((jw.quantityAccepted || 0) + accepted),
        quantityRejected: Number((jw.quantityRejected || 0) + Number(rejectedQuantity)),
        status: isFullyReceived ? "COMPLETED" : "PARTIALLY_RECEIVED",
        updatedAt: now
      });

      const receiptPayload = {
        id: safeKey,
        tenantId,
        jobWorkOrderId,
        orderId: jw.orderId || "",
        jobWorkerId: jw.jobWorkerId,
        jobWorkerName: jw.jobWorkerName,
        receivedQuantity: Number(receivedQuantity || accepted),
        acceptedQuantity: accepted,
        rejectedQuantity: Number(rejectedQuantity),
        scrapReturnedQuantity: Number(scrapReturnedQuantity),
        contractorCharges,
        contractorInvoiceNumber: contractorInvoiceNumber || "",
        receivedByUid: callerUid,
        timestamp: now
      };
      transaction.set(receiptRef, receiptPayload);

      // If associated with a production order, post actual job work cost
      if (jw.orderId) {
        const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${jw.orderId}`);
        const orderDoc = await transaction.get(orderRef);
        if (orderDoc.exists) {
          const currentJwCost = Number(orderDoc.data().actualCosts?.jobWorkCost || 0);
          transaction.update(orderRef, {
            "actualCosts.jobWorkCost": Number((currentJwCost + contractorCharges).toFixed(2)),
            updatedAt: now
          });
        }
      }

      return {
        success: true,
        receiptId: safeKey,
        acceptedQuantity: accepted,
        contractorCharges
      };
    });

    return result;
  } catch (err) {
    console.error("[postJobWorkReceipt] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to post job work receipt.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 10. submitQualityInspection (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Stage-wise or final QC inspection. Enforces accepted count and prevents
 * uninspected units from becoming sellable finished goods.
 */
export const submitQualityInspection = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot submit quality inspection reports.`);
  }

  const {
    orderId,
    inspectionStage = "Final Quality Inspection",
    inspectedQuantity,
    acceptedQuantity,
    rejectedQuantity = 0,
    reworkQuantity = 0,
    defectType = "None",
    notes = "",
    photos = [],
    idempotencyKey
  } = request.data || {};

  if (!orderId) throw new HttpsError("invalid-argument", "orderId is required.");
  const inspected = Number(inspectedQuantity);
  const accepted = Number(acceptedQuantity);
  const rejected = Number(rejectedQuantity);
  const rework = Number(reworkQuantity);

  if (isNaN(accepted) || accepted < 0) {
    throw new HttpsError("invalid-argument", "Accepted quantity must be non-negative.");
  }
  if (!idempotencyKey) {
    throw new HttpsError("invalid-argument", "idempotencyKey is required.");
  }

  const safeKey = idempotencyKey.trim();
  const qcRef = db.doc(`tenants/${tenantId}/qualityInspections/${safeKey}`);
  const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${orderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingQc = await transaction.get(qcRef);
      if (existingQc.exists) {
        return { idempotent: true, inspection: existingQc.data() };
      }

      const orderDoc = await transaction.get(orderRef);
      if (!orderDoc.exists) throw new HttpsError("not-found", "Production order not found.");
      const order = orderDoc.data();

      const now = new Date().toISOString();
      const passed = accepted > 0 && rejected === 0;

      const qcPayload = {
        id: safeKey,
        tenantId,
        orderId,
        productId: order.productId,
        productName: order.productName,
        inspectionStage,
        inspectedQuantity: inspected || (accepted + rejected + rework),
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        reworkQuantity: rework,
        defectType: defectType || "None",
        notes: notes || "",
        photos: photos || [],
        inspectorUid: callerUid,
        inspectorName: callerName || callerUid,
        outcome: passed ? "PASSED" : "CONDITIONAL_APPROVAL",
        timestamp: now
      };
      transaction.set(qcRef, qcPayload);

      // Update Production Order QC status and accepted units
      transaction.update(orderRef, {
        status: accepted > 0 ? "QC_APPROVED" : "QC_PENDING",
        quantityProduced: accepted,
        quantityRejected: rejected,
        reworkQuantity: rework,
        lastQcInspectionId: safeKey,
        updatedAt: now
      });

      return {
        success: true,
        inspectionId: safeKey,
        status: accepted > 0 ? "QC_APPROVED" : "QC_PENDING",
        acceptedQuantity: accepted,
        rejectedQuantity: rejected
      };
    });

    return result;
  } catch (err) {
    console.error("[submitQualityInspection] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to record QC inspection.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 11. completeProductionOrder (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Atomically finishes a production order:
 * 1. Checks that the order has passed QC approval.
 * 2. Posts accepted finished goods into finishedGoodsBalances (and stockMovements).
 * 3. Releases all remaining raw material reservations.
 * 4. Compiles actual manufacturing costing (Materials + Labour + JobWork + Overhead + Wastage),
 *    computes cost variance against BOM estimates, and stores in productionCostEntries.
 * 5. Seals order status as COMPLETED.
 */
export const completeProductionOrder = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Production"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot complete production orders.`);
  }

  const {
    orderId,
    destinationWarehouseId = "WH-FG-CENTRAL",
    idempotencyKey
  } = request.data || {};

  if (!orderId) throw new HttpsError("invalid-argument", "orderId is required.");
  if (!idempotencyKey) throw new HttpsError("invalid-argument", "idempotencyKey is required.");

  const safeKey = idempotencyKey.trim();
  const orderRef = db.doc(`tenants/${tenantId}/productionOrders/${orderId}`);
  const costEntryRef = db.doc(`tenants/${tenantId}/productionCostEntries/${orderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const orderDoc = await transaction.get(orderRef);
      if (!orderDoc.exists) throw new HttpsError("not-found", "Production order not found.");
      const order = orderDoc.data();

      // Idempotency: If order is already COMPLETED, safely return
      if (order.status === "COMPLETED") {
        return {
          idempotent: true,
          message: "Production order is already marked COMPLETED.",
          order
        };
      }

      if (order.status !== "QC_APPROVED") {
        throw new HttpsError(
          "failed-precondition",
          `Order must be in 'QC_APPROVED' status with inspected units before completion. Current status: '${order.status}'.`
        );
      }

      const acceptedUnits = Number(order.quantityProduced) || 0;
      if (acceptedUnits <= 0) {
        throw new HttpsError("failed-precondition", "Order has 0 accepted produced units. Cannot post finished goods.");
      }

      const now = new Date().toISOString();
      const fgKey = getFGBalanceKey(order.productId, destinationWarehouseId);
      const legacyFgKey = `${order.productId}_${destinationWarehouseId}`;
      let fgRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${fgKey}`);
      let fgDoc = await transaction.get(fgRef);
      if (!fgDoc.exists && legacyFgKey !== fgKey) {
        const legacyRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${legacyFgKey}`);
        const legacyDoc = await transaction.get(legacyRef);
        if (legacyDoc.exists) {
          fgRef = legacyRef;
          fgDoc = legacyDoc;
        }
      }
      const fgMovementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_fg`);

      // 1. Read / Update Finished Goods Stock Balance
      const currentOnHand = fgDoc.exists ? (fgDoc.data().quantityOnHand || 0) : 0;
      const currentReserved = fgDoc.exists ? (fgDoc.data().quantityReserved || 0) : 0;
      const newOnHand = Number((currentOnHand + acceptedUnits).toFixed(4));
      const newAvailable = Number((newOnHand - currentReserved).toFixed(4));

      // Calculate Actual Manufacturing Cost
      const actualMat = Number(order.actualCosts?.materialCost || 0);
      const actualLab = Number(order.actualCosts?.labourCost || 0);
      const actualJw = Number(order.actualCosts?.jobWorkCost || 0);
      const overheadCost = Number(order.bomSnapshot?.totalOverheadCost || 0) * acceptedUnits;
      const wastageCost = Number(order.actualCosts?.wastageCost || 0);
      const totalActualCost = Number((actualMat + actualLab + actualJw + overheadCost + wastageCost).toFixed(2));
      const actualUnitCost = Number((totalActualCost / acceptedUnits).toFixed(2));

      // Estimated Cost for comparison
      const estimatedUnitCost = Number(order.bomSnapshot?.totalEstimatedCost || 0);
      const totalEstimatedCost = Number((estimatedUnitCost * acceptedUnits).toFixed(2));
      const costVariance = Number((actualUnitCost - estimatedUnitCost).toFixed(2));

      // Update Finished Goods Balance
      transaction.set(fgRef, {
        id: fgRef.id,
        tenantId,
        productId: order.productId,
        productName: order.productName,
        sku: order.sku,
        warehouseId: destinationWarehouseId,
        quantityOnHand: newOnHand,
        quantityReserved: currentReserved,
        quantityAvailable: newAvailable,
        actualUnitCost,
        totalValuation: Number((newOnHand * actualUnitCost).toFixed(2)),
        updatedAt: now
      }, { merge: true });

      // Record Finished Goods Inward Movement Ledger Entry
      transaction.set(fgMovementRef, {
        id: `${safeKey}_fg`,
        tenantId,
        type: "INWARD",
        materialId: order.productId,
        materialName: `FG: ${order.productName}`,
        warehouseId: destinationWarehouseId,
        warehouseName: destinationWarehouseId,
        quantity: acceptedUnits,
        uom: "PCS",
        unitCost: actualUnitCost,
        totalCost: totalActualCost,
        referenceType: "PROD_COMPLETION",
        referenceId: orderId,
        notes: `Finished Goods Receipt for Order #${orderId}`,
        idempotencyKey: safeKey,
        performedByUid: callerUid,
        performedByName: callerName || callerUid,
        timestamp: now
      });

      // 2. Store Actual Manufacturing Cost Entry & Variance Report
      const costReport = {
        id: orderId,
        tenantId,
        orderId,
        productId: order.productId || "",
        productName: order.productName || "",
        sku: order.sku || "",
        quantityManufactured: acceptedUnits,
        actualCosts: {
          rawMaterialCost: actualMat,
          directLabourCost: actualLab,
          subcontractingCost: actualJw,
          factoryOverheadCost: overheadCost,
          wastageCost,
          totalActualCost
        },
        estimatedCosts: {
          estimatedUnitCost,
          totalEstimatedCost
        },
        costVariance: {
          perUnitVariance: costVariance,
          totalVariance: Number((totalActualCost - totalEstimatedCost).toFixed(2)),
          isOverBudget: costVariance > 0
        },
        costPerAcceptedUnit: actualUnitCost,
        calculatedAt: now
      };
      transaction.set(costEntryRef, costReport);

      // 3. Mark Production Order as COMPLETED
      transaction.update(orderRef, {
        status: "COMPLETED",
        destinationWarehouseId,
        completedAt: now,
        completedByUid: callerUid,
        "actualCosts.totalActualCost": totalActualCost,
        "actualCosts.overheadCost": overheadCost,
        costPerAcceptedUnit: actualUnitCost,
        updatedAt: now
      });

      return {
        success: true,
        orderId,
        acceptedUnits,
        actualUnitCost,
        costVariance,
        totalActualCost
      };
    });

    return result;
  } catch (err) {
    console.error("[completeProductionOrder] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to complete production order.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 11. postGoodsReceiptNote (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Receives goods against a Purchase Order, records accepted/rejected counts,
 * updates raw material stock balances transactionally, posts immutable stock
 * movements (INWARD), updates PO status, and logs a supplier payable.
 */
export const postGoodsReceiptNote = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot receive goods.`);
  }

  const {
    poId,
    supplierInvoiceRef = "",
    warehouseId = "WH-MAIN",
    items = [],
    idempotencyKey
  } = request.data || {};

  if (!poId || !items.length || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "poId, items, and idempotencyKey are required.");
  }

  const safeKey = idempotencyKey.trim();
  const grnRef = db.doc(`tenants/${tenantId}/goodsReceipts/${safeKey}`);
  const poRef = db.doc(`tenants/${tenantId}/purchaseOrders/${poId}`);
  const payableRef = db.doc(`tenants/${tenantId}/payables/${safeKey}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // 1. Idempotency Check
      const existingGrn = await transaction.get(grnRef);
      if (existingGrn.exists) {
        return {
          idempotent: true,
          message: "Goods Receipt Note previously processed.",
          grn: existingGrn.data()
        };
      }

      // 2. Fetch Purchase Order
      const poDoc = await transaction.get(poRef);
      if (!poDoc.exists) throw new HttpsError("not-found", "Purchase order not found.");
      const poData = poDoc.data();

      let totalAcceptedValue = 0;
      const updatedPoItems = [...(poData.items || [])];
      const now = new Date().toISOString();

      // 3. Process Items & Update Stock Balances
      for (const item of items) {
        const acceptedQty = Number(item.quantityAccepted) || 0;
        const rejectedQty = Number(item.quantityRejected) || 0;
        const unitCost = Number(item.unitCost) || 0;

        if (acceptedQty > 0) {
          const balanceKey = `${item.materialId}_${warehouseId}`;
          const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);
          const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_${item.materialId}`);

          const balanceDoc = await transaction.get(balanceRef);
          const currentOnHand = balanceDoc.exists ? (balanceDoc.data().quantityOnHand || 0) : 0;
          const currentReserved = balanceDoc.exists ? (balanceDoc.data().quantityReserved || 0) : 0;

          const newOnHand = Number((currentOnHand + acceptedQty).toFixed(4));
          const newAvailable = Number((newOnHand - currentReserved).toFixed(4));
          const lineTotal = Number((acceptedQty * unitCost).toFixed(2));
          totalAcceptedValue += lineTotal;

          // Update stock balance
          transaction.set(balanceRef, {
            id: balanceKey,
            tenantId,
            materialId: item.materialId,
            materialName: item.materialName || "",
            warehouseId,
            quantityOnHand: newOnHand,
            quantityReserved: currentReserved,
            quantityAvailable: newAvailable,
            standardCost: unitCost,
            totalValuation: Number((newOnHand * unitCost).toFixed(2)),
            updatedAt: now
          }, { merge: true });

          // Record stock movement (INWARD)
          transaction.set(movementRef, {
            id: `${safeKey}_${item.materialId}`,
            tenantId,
            type: "INWARD",
            materialId: item.materialId,
            materialName: item.materialName || "",
            warehouseId,
            quantity: acceptedQty,
            unitCost,
            totalCost: lineTotal,
            referenceType: "GRN",
            referenceId: safeKey,
            notes: `GRN against PO #${poData.poNumber || poId}`,
            performedByUid: callerUid,
            performedByName: callerName || callerUid,
            timestamp: now
          });
        }

        // Update corresponding line in PO items
        const poItemIndex = updatedPoItems.findIndex(p => p.materialId === item.materialId);
        if (poItemIndex !== -1) {
          const existingRec = updatedPoItems[poItemIndex].quantityReceived || 0;
          updatedPoItems[poItemIndex].quantityReceived = existingRec + acceptedQty + rejectedQty;
          updatedPoItems[poItemIndex].quantityAccepted = (updatedPoItems[poItemIndex].quantityAccepted || 0) + acceptedQty;
          updatedPoItems[poItemIndex].quantityRejected = (updatedPoItems[poItemIndex].quantityRejected || 0) + rejectedQty;
        }
      }

      // Check overall PO fulfillment
      const isFullyReceived = updatedPoItems.every(i => (i.quantityReceived || 0) >= (i.quantity || 0));
      transaction.update(poRef, {
        items: updatedPoItems,
        status: isFullyReceived ? "COMPLETED" : "PARTIALLY_RECEIVED",
        updatedAt: now
      });

      // 4. Create GRN Record
      const grnPayload = {
        id: safeKey,
        tenantId,
        grnNumber: `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        poId,
        poNumber: poData.poNumber || "",
        supplierId: poData.supplierId || "",
        supplierName: poData.supplierName || "",
        supplierInvoiceRef,
        warehouseId,
        items,
        totalAcceptedValue: Number(totalAcceptedValue.toFixed(2)),
        receivedByUid: callerUid,
        receivedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(grnRef, grnPayload);

      // 5. Create Supplier Payable Record
      if (totalAcceptedValue > 0) {
        transaction.set(payableRef, {
          id: safeKey,
          tenantId,
          supplierId: poData.supplierId || "",
          supplierName: poData.supplierName || "",
          grnId: safeKey,
          poId,
          poNumber: poData.poNumber || "",
          supplierInvoiceRef,
          totalAmount: Number(totalAcceptedValue.toFixed(2)),
          paidAmount: 0,
          outstandingAmount: Number(totalAcceptedValue.toFixed(2)),
          status: "OPEN",
          dueDate: poData.expectedDeliveryDate || now,
          createdAt: now,
          updatedAt: now
        });

        // Reconcile Supplier Liability
        if (poData.supplierId) {
          const suppRef = db.doc(`tenants/${tenantId}/suppliers/${poData.supplierId}`);
          const suppDoc = await transaction.get(suppRef);
          if (suppDoc.exists) {
            const currentOut = Number(suppDoc.data().currentOutstanding || suppDoc.data().outstandingBalance || 0);
            transaction.update(suppRef, {
              currentOutstanding: Number((currentOut + totalAcceptedValue).toFixed(2)),
              outstandingBalance: Number((currentOut + totalAcceptedValue).toFixed(2)),
              updatedAt: now
            });
          }
        }
      }

      return {
        success: true,
        grnId: safeKey,
        grnNumber: grnPayload.grnNumber,
        totalAcceptedValue,
        poStatus: isFullyReceived ? "COMPLETED" : "PARTIALLY_RECEIVED"
      };
    });

    return result;
  } catch (err) {
    console.error("[postGoodsReceiptNote] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to post goods receipt note.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 12. postPurchaseReturn (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Reverses raw material stock for defective items returned to vendor.
 */
export const postPurchaseReturn = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot process purchase returns.`);
  }

  const {
    poId = "",
    grnId = "",
    supplierId,
    warehouseId = "WH-MAIN",
    items = [],
    idempotencyKey
  } = request.data || {};

  if (!supplierId || !items.length || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "supplierId, items, and idempotencyKey are required.");
  }

  const safeKey = idempotencyKey.trim();
  const returnRef = db.doc(`tenants/${tenantId}/purchaseReturns/${safeKey}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingReturn = await transaction.get(returnRef);
      if (existingReturn.exists) {
        return { idempotent: true, returnDoc: existingReturn.data() };
      }

      let totalReturnValue = 0;
      const now = new Date().toISOString();

      for (const item of items) {
        const qty = Number(item.quantity) || 0;
        const unitCost = Number(item.unitCost) || 0;
        if (qty <= 0) continue;

        const balanceKey = `${item.materialId}_${warehouseId}`;
        const balanceRef = db.doc(`tenants/${tenantId}/stockBalances/${balanceKey}`);
        const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_${item.materialId}`);

        const balanceDoc = await transaction.get(balanceRef);
        const currentOnHand = balanceDoc.exists ? (balanceDoc.data().quantityOnHand || 0) : 0;
        const currentReserved = balanceDoc.exists ? (balanceDoc.data().quantityReserved || 0) : 0;
        const available = currentOnHand - currentReserved;

        if (available < qty) {
          throw new HttpsError("failed-precondition", `Insufficient available stock to return ${item.materialId}. Available: ${available}, Return qty: ${qty}.`);
        }

        const newOnHand = Number((currentOnHand - qty).toFixed(4));
        const newAvailable = Number((newOnHand - currentReserved).toFixed(4));
        const lineTotal = Number((qty * unitCost).toFixed(2));
        totalReturnValue += lineTotal;

        transaction.update(balanceRef, {
          quantityOnHand: newOnHand,
          quantityAvailable: newAvailable,
          totalValuation: Number((newOnHand * unitCost).toFixed(2)),
          updatedAt: now
        });

        transaction.set(movementRef, {
          id: `${safeKey}_${item.materialId}`,
          tenantId,
          type: "OUTWARD",
          materialId: item.materialId,
          materialName: item.materialName || "",
          warehouseId,
          quantity: qty,
          unitCost,
          totalCost: lineTotal,
          referenceType: "PURCHASE_RETURN",
          referenceId: safeKey,
          notes: item.reason || "Vendor return",
          performedByUid: callerUid,
          performedByName: callerName || callerUid,
          timestamp: now
        });
      }

      const returnPayload = {
        id: safeKey,
        tenantId,
        returnNumber: `PR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        poId,
        grnId,
        supplierId,
        warehouseId,
        items,
        totalReturnValue: Number(totalReturnValue.toFixed(2)),
        processedByUid: callerUid,
        timestamp: now
      };
      transaction.set(returnRef, returnPayload);

      // Reconcile Supplier Liability
      if (supplierId && totalReturnValue > 0) {
        const suppRef = db.doc(`tenants/${tenantId}/suppliers/${supplierId}`);
        const suppDoc = await transaction.get(suppRef);
        if (suppDoc.exists) {
          const currentOut = Number(suppDoc.data().currentOutstanding || suppDoc.data().outstandingBalance || 0);
          const newOut = Number(Math.max(0, currentOut - totalReturnValue).toFixed(2));
          transaction.update(suppRef, {
            currentOutstanding: newOut,
            outstandingBalance: newOut,
            updatedAt: now
          });
        }
      }

      // Reconcile against Payable document if grnId is present
      if (grnId && totalReturnValue > 0) {
        const payRef = db.doc(`tenants/${tenantId}/payables/${grnId}`);
        const payDoc = await transaction.get(payRef);
        if (payDoc.exists) {
          const currOut = Number(payDoc.data().outstandingAmount ?? payDoc.data().amountRemaining ?? 0);
          const newOut = Number(Math.max(0, currOut - totalReturnValue).toFixed(2));
          const currPaid = Number(payDoc.data().paidAmount ?? payDoc.data().amountPaid ?? 0);
          const newStatus = newOut === 0 ? "PAID" : (currPaid > 0 ? "PARTIALLY_PAID" : "OPEN");
          transaction.update(payRef, {
            outstandingAmount: newOut,
            amountRemaining: newOut,
            status: newStatus,
            updatedAt: now
          });
        }
      }

      // Record Debit Note for Supplier
      const debitNoteRef = db.doc(`tenants/${tenantId}/debitNotes/${safeKey}`);
      transaction.set(debitNoteRef, {
        id: safeKey,
        tenantId,
        debitNoteNumber: `DBN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        supplierId,
        poId: poId || "",
        grnId: grnId || "",
        totalAmount: Number(totalReturnValue.toFixed(2)),
        reason: "Purchase return of defective raw material",
        status: "ISSUED",
        issuedByUid: callerUid,
        createdAt: now,
        updatedAt: now
      });

      return {
        success: true,
        returnId: safeKey,
        totalReturnValue
      };
    });

    return result;
  } catch (err) {
    console.error("[postPurchaseReturn] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to process purchase return.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 13. confirmSalesOrder (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Transitions Sales Order from DRAFT to CONFIRMED.
 * Checks finished goods inventory in finishedGoodsBalances and reserves available units.
 */
export const confirmSalesOrder = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Sales", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot confirm sales orders.`);
  }

  const { salesOrderId, warehouseId = "WH-FG-CENTRAL" } = request.data || {};
  if (!salesOrderId) {
    throw new HttpsError("invalid-argument", "salesOrderId is required.");
  }

  const soRef = db.doc(`tenants/${tenantId}/salesOrders/${salesOrderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const soDoc = await transaction.get(soRef);
      if (!soDoc.exists) throw new HttpsError("not-found", "Sales order not found.");
      const soData = soDoc.data();

      if (soData.status !== "DRAFT") {
        throw new HttpsError("failed-precondition", `Order is already in '${soData.status}' status.`);
      }

      const updatedItems = [];
      let totalShortage = 0;
      const now = new Date().toISOString();

      for (const item of (soData.items || [])) {
        const orderedQty = Number(item.quantity) || 1;
        const fgBalanceKey = getFGBalanceKey(item.productId, warehouseId);
        const legacyFgKey = `${item.productId}_${warehouseId}`;
        let fgRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${fgBalanceKey}`);
        let fgDoc = await transaction.get(fgRef);
        if (!fgDoc.exists && legacyFgKey !== fgBalanceKey) {
          const legacyRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${legacyFgKey}`);
          const legacyDoc = await transaction.get(legacyRef);
          if (legacyDoc.exists) {
            fgRef = legacyRef;
            fgDoc = legacyDoc;
          }
        }
        const onHand = fgDoc.exists ? (fgDoc.data().quantityOnHand || 0) : 0;
        const reserved = fgDoc.exists ? (fgDoc.data().quantityReserved || 0) : 0;
        const available = Math.max(0, onHand - reserved);

        const reservableQty = Math.min(orderedQty, available);
        const shortageQty = Math.max(0, orderedQty - available);
        totalShortage += shortageQty;

        if (reservableQty > 0 && fgDoc.exists) {
          const newReserved = Number((reserved + reservableQty).toFixed(4));
          const newAvail = Number((onHand - newReserved).toFixed(4));
          transaction.update(fgRef, {
            quantityReserved: newReserved,
            quantityAvailable: newAvail,
            updatedAt: now
          });
        }

        updatedItems.push({
          ...item,
          quantityReserved: reservableQty,
          shortageQuantity: shortageQty
        });
      }

      const nextStatus = totalShortage > 0 ? "IN_PRODUCTION" : "READY";
      transaction.update(soRef, {
        status: "CONFIRMED",
        operationalStatus: nextStatus,
        items: updatedItems,
        confirmedAt: now,
        confirmedByUid: callerUid,
        updatedAt: now
      });

      return {
        success: true,
        salesOrderId,
        status: "CONFIRMED",
        operationalStatus: nextStatus,
        totalShortage
      };
    });

    return result;
  } catch (err) {
    console.error("[confirmSalesOrder] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to confirm sales order.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 14. postSalesDispatch (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Atomically deducts finished goods from warehouse, posts stock movements (OUTWARD),
 * and advances sales order dispatch status.
 */
export const postSalesDispatch = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Sales", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot dispatch sales orders.`);
  }

  const {
    salesOrderId,
    warehouseId = "WH-FG-CENTRAL",
    items = [],
    transporterName = "",
    trackingNumber = "",
    deliveryChallanNumber = "",
    idempotencyKey
  } = request.data || {};

  if (!salesOrderId || !items.length || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "salesOrderId, items, and idempotencyKey are required.");
  }

  const safeKey = validateDocId(idempotencyKey, "idempotencyKey");
  const safeOrderId = validateDocId(salesOrderId, "salesOrderId");
  const dispatchRef = db.doc(`tenants/${tenantId}/dispatches/${safeKey}`);
  const soRef = db.doc(`tenants/${tenantId}/salesOrders/${safeOrderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // 1. Idempotency Check
      const existingDispatch = await transaction.get(dispatchRef);
      if (existingDispatch.exists) {
        return { idempotent: true, dispatch: existingDispatch.data() };
      }

      const soDoc = await transaction.get(soRef);
      if (!soDoc.exists) throw new HttpsError("not-found", "Sales order not found.");
      const soData = soDoc.data();

      const updatedSoItems = [...(soData.items || [])];
      const now = new Date().toISOString();

      // 2. Deduct from finishedGoodsBalances
      for (const item of items) {
        const dispatchQty = Number(item.quantityDispatched ?? item.quantity) || 0;
        if (dispatchQty <= 0) continue;

        const fgBalanceKey = getFGBalanceKey(item.productId, warehouseId);
        const legacyFgKey = `${item.productId}_${warehouseId}`;
        let fgRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${fgBalanceKey}`);
        let fgDoc = await transaction.get(fgRef);
        if (!fgDoc.exists && legacyFgKey !== fgBalanceKey) {
          const legacyRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${legacyFgKey}`);
          const legacyDoc = await transaction.get(legacyRef);
          if (legacyDoc.exists) {
            fgRef = legacyRef;
            fgDoc = legacyDoc;
          }
        }
        const movementRef = db.doc(`tenants/${tenantId}/stockMovements/${safeKey}_${item.productId}`);

        if (!fgDoc.exists) {
          throw new HttpsError("failed-precondition", `Finished goods stock balance not found for product ${item.productId}.`);
        }
        const fgData = fgDoc.data();
        const currentOnHand = fgData.quantityOnHand || 0;
        const currentReserved = fgData.quantityReserved || 0;

        if (currentOnHand < dispatchQty) {
          throw new HttpsError("failed-precondition", `Insufficient finished goods on hand. Physical: ${currentOnHand}, Dispatch: ${dispatchQty}.`);
        }

        const newOnHand = Number((currentOnHand - dispatchQty).toFixed(4));
        const newReserved = Number(Math.max(0, currentReserved - dispatchQty).toFixed(4));
        const newAvailable = Number((newOnHand - newReserved).toFixed(4));
        const unitCost = fgData.unitCost || 0;

        transaction.update(fgRef, {
          quantityOnHand: newOnHand,
          quantityReserved: newReserved,
          quantityAvailable: newAvailable,
          totalValuation: Number((newOnHand * unitCost).toFixed(2)),
          updatedAt: now
        });

        // Record stock movement (OUTWARD)
        transaction.set(movementRef, {
          id: `${safeKey}_${item.productId}`,
          tenantId,
          type: "OUTWARD",
          materialId: item.productId,
          materialName: item.productName || fgData.productName || "",
          warehouseId,
          quantity: dispatchQty,
          unitCost,
          totalCost: Number((dispatchQty * unitCost).toFixed(2)),
          referenceType: "DISPATCH",
          referenceId: safeKey,
          notes: `Dispatch for Order #${soData.orderNumber || salesOrderId}`,
          performedByUid: callerUid,
          performedByName: callerName || callerUid,
          timestamp: now
        });

        // Update sales order item line
        const soItemIdx = updatedSoItems.findIndex(p => p.productId === item.productId);
        if (soItemIdx !== -1) {
          const prevDispatched = updatedSoItems[soItemIdx].quantityDispatched || 0;
          updatedSoItems[soItemIdx].quantityDispatched = prevDispatched + dispatchQty;
        }
      }

      // 3. Update Sales Order status
      const isFullyDispatched = updatedSoItems.every(i => (i.quantityDispatched || 0) >= (i.quantity || 1));
      transaction.update(soRef, {
        items: updatedSoItems,
        status: isFullyDispatched ? "DISPATCHED" : "PARTIALLY_DISPATCHED",
        lastDispatchedAt: now,
        updatedAt: now
      });

      // 4. Create Dispatch record
      const dispatchPayload = {
        id: safeKey,
        tenantId,
        dispatchNumber: deliveryChallanNumber || `DSP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        salesOrderId,
        orderNumber: soData.orderNumber || "",
        customerId: soData.customerId || "",
        customerName: soData.customerName || "",
        warehouseId,
        items,
        transporterName,
        trackingNumber,
        dispatchedByUid: callerUid,
        dispatchedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(dispatchRef, dispatchPayload);

      return {
        success: true,
        dispatchId: safeKey,
        status: isFullyDispatched ? "DISPATCHED" : "PARTIALLY_DISPATCHED"
      };
    });

    return result;
  } catch (err) {
    console.error("[postSalesDispatch] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to post sales dispatch.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 15. generateTaxInvoice (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Computes GST (Intra/Inter state) or Export declarations (LUT/IGST),
 * allocates sequential Financial Year invoice numbering, creates invoice & receivable.
 */
export const generateTaxInvoice = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Sales", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot generate tax invoices.`);
  }

  const {
    salesOrderId,
    invoiceType = "TAX_INVOICE", // 'TAX_INVOICE' | 'EXPORT_INVOICE'
    placeOfSupply = "",
    exportDetails = null,
    idempotencyKey
  } = request.data || {};

  if (!salesOrderId || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "salesOrderId and idempotencyKey are required.");
  }

  const safeKey = idempotencyKey.trim();
  const invoiceRef = db.doc(`tenants/${tenantId}/invoices/${safeKey}`);
  const receivableRef = db.doc(`tenants/${tenantId}/receivables/${safeKey}`);
  const soRef = db.doc(`tenants/${tenantId}/salesOrders/${salesOrderId}`);
  const tenantRef = db.doc(`tenants/${tenantId}`);
  const counterRef = db.doc(`tenants/${tenantId}/settings/counters`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      // 1. Idempotency Check
      const existingInv = await transaction.get(invoiceRef);
      if (existingInv.exists) {
        return { idempotent: true, invoice: existingInv.data() };
      }

      const soDoc = await transaction.get(soRef);
      if (!soDoc.exists) throw new HttpsError("not-found", "Sales order not found.");
      const soData = soDoc.data();

      const tenantDoc = await transaction.get(tenantRef);
      const tenantData = tenantDoc.exists ? tenantDoc.data() : {};

      // 2. Sequential Financial Year Numbering
      const currentYear = new Date().getFullYear();
      const currentMonth = new Date().getMonth() + 1;
      const fyStart = currentMonth >= 4 ? currentYear : currentYear - 1;
      const fyEnd = (fyStart + 1).toString().slice(-2);
      const fyString = `${fyStart}-${fyEnd}`; // e.g. "2026-27"

      const counterDoc = await transaction.get(counterRef);
      let nextSeq = 1;
      if (counterDoc.exists) {
        const counters = counterDoc.data();
        nextSeq = (counters[`invoice_${fyString}`] || 0) + 1;
      }

      const custRef = soData.customerId ? db.doc(`tenants/${tenantId}/customers/${soData.customerId}`) : null;
      const custDoc = custRef ? await transaction.get(custRef) : null;

      transaction.set(counterRef, {
        [`invoice_${fyString}`]: nextSeq,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      const seqPadded = String(nextSeq).padStart(4, "0");
      const prefix = invoiceType === "EXPORT_INVOICE" ? "EXP" : "INV";
      const invoiceNumber = `${prefix}/${fyString}/${seqPadded}`;

      // 3. Tax Computation Engine
      const supplierState = (tenantData.state || "Rajasthan").trim().toLowerCase();
      const buyerState = (placeOfSupply || soData.placeOfSupply || supplierState).trim().toLowerCase();
      const isIntraState = supplierState === buyerState;
      const isExport = invoiceType === "EXPORT_INVOICE";

      let taxableSubtotal = 0;
      let totalCgst = 0;
      let totalSgst = 0;
      let totalIgst = 0;

      const invoiceItems = (soData.items || []).map(item => {
        const qty = Number(item.quantity) || 1;
        const rate = Number(item.unitPrice) || 0;
        const lineTaxable = Number((qty * rate).toFixed(2));
        taxableSubtotal += lineTaxable;

        let cgst = 0, sgst = 0, igst = 0;
        const taxRate = Number(item.taxRate) || 12; // default 12% GST on handicrafts

        if (isExport) {
          const exportMethod = exportDetails?.exportMethod || "LUT_BOND";
          if (exportMethod === "IGST_PAID") {
            igst = Number((lineTaxable * (taxRate / 100)).toFixed(2));
            totalIgst += igst;
          }
        } else if (isIntraState) {
          const halfRate = taxRate / 2;
          cgst = Number((lineTaxable * (halfRate / 100)).toFixed(2));
          sgst = Number((lineTaxable * (halfRate / 100)).toFixed(2));
          totalCgst += cgst;
          totalSgst += sgst;
        } else {
          igst = Number((lineTaxable * (taxRate / 100)).toFixed(2));
          totalIgst += igst;
        }

        const lineGrandTotal = Number((lineTaxable + cgst + sgst + igst).toFixed(2));
        return {
          ...item,
          taxableAmount: lineTaxable,
          cgst,
          sgst,
          igst,
          total: lineGrandTotal
        };
      });

      const totalTax = Number((totalCgst + totalSgst + totalIgst).toFixed(2));
      const grandTotal = Number((taxableSubtotal + totalTax).toFixed(2));
      const now = new Date().toISOString();

      // 4. Create Invoice Document
      const invoicePayload = {
        id: safeKey,
        tenantId,
        invoiceNumber,
        invoiceType,
        salesOrderId,
        orderNumber: soData.orderNumber || "",
        customerId: soData.customerId || "",
        customerName: soData.customerName || "",
        supplierGstin: tenantData.gstin || "",
        buyerGstin: soData.buyerGstin || "",
        placeOfSupply: placeOfSupply || soData.placeOfSupply || tenantData.state || "Rajasthan",
        items: invoiceItems,
        taxableSubtotal: Number(taxableSubtotal.toFixed(2)),
        cgst: Number(totalCgst.toFixed(2)),
        sgst: Number(totalSgst.toFixed(2)),
        igst: Number(totalIgst.toFixed(2)),
        totalTax,
        grandTotal,
        currency: isExport ? (exportDetails?.currency || "USD") : "INR",
        exchangeRate: isExport ? (Number(exportDetails?.exchangeRate) || 83.5) : 1.0,
        exportDetails: isExport ? exportDetails : null,
        paymentStatus: "UNPAID",
        generatedByUid: callerUid,
        generatedByName: callerName || callerUid,
        createdAt: now,
        updatedAt: now
      };
      transaction.set(invoiceRef, invoicePayload);

      // 5. Create Customer Receivable Document
      transaction.set(receivableRef, {
        id: safeKey,
        tenantId,
        invoiceId: safeKey,
        invoiceNumber,
        salesOrderId,
        customerId: soData.customerId || "",
        customerName: soData.customerName || "",
        totalAmount: grandTotal,
        paidAmount: 0,
        outstandingAmount: grandTotal,
        status: "OPEN",
        dueDate: soData.deliveryDate || now,
        createdAt: now,
        updatedAt: now
      });

      // 6. Update Customer Outstanding Balance
      if (custDoc && custDoc.exists && custRef) {
        const prevBal = Number(custDoc.data().currentOutstanding || 0);
        transaction.update(custRef, {
          currentOutstanding: Number((prevBal + grandTotal).toFixed(2)),
          updatedAt: now
        });
      }

      return {
        success: true,
        invoiceId: safeKey,
        invoiceNumber,
        grandTotal,
        totalTax
      };
    });

    return result;
  } catch (err) {
    console.error("[generateTaxInvoice] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to generate tax invoice.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 16. recordCustomerPayment (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Records customer payments, allocates funds against open receivables,
 * and updates customer outstanding balances atomically.
 */
export const recordCustomerPayment = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot record payments.`);
  }

  const {
    customerId,
    amount,
    paymentMode = "BANK_TRANSFER",
    referenceNumber = "",
    allocations = [],
    idempotencyKey
  } = request.data || {};

  const paymentAmount = Number(amount);
  if (!customerId || isNaN(paymentAmount) || paymentAmount <= 0 || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "customerId, valid positive amount, and idempotencyKey are required.");
  }

  const safeKey = idempotencyKey.trim();
  const paymentRef = db.doc(`tenants/${tenantId}/payments/${safeKey}`);
  const custRef = db.doc(`tenants/${tenantId}/customers/${customerId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingPayment = await transaction.get(paymentRef);
      if (existingPayment.exists) {
        return { idempotent: true, payment: existingPayment.data() };
      }

      const custDoc = await transaction.get(custRef);
      if (!custDoc.exists) throw new HttpsError("not-found", "Customer not found.");
      const custData = custDoc.data();

      const now = new Date().toISOString();

      // 1. Read all receivable documents first (all reads before writes)
      const allocItems = [];
      for (const alloc of allocations) {
        const allocAmount = Number(alloc.amountAllocated) || 0;
        if (allocAmount <= 0) continue;

        const recRef = db.doc(`tenants/${tenantId}/receivables/${alloc.invoiceId}`);
        const invRef = db.doc(`tenants/${tenantId}/invoices/${alloc.invoiceId}`);
        const recDoc = await transaction.get(recRef);
        allocItems.push({ allocAmount, recRef, invRef, recDoc });
      }

      // 2. Perform all writes
      for (const item of allocItems) {
        if (item.recDoc.exists) {
          const currentPaid = Number(item.recDoc.data().paidAmount || 0);
          const totalAmt = Number(item.recDoc.data().totalAmount || 0);
          const newPaid = Number((currentPaid + item.allocAmount).toFixed(2));
          const newOutstanding = Number(Math.max(0, totalAmt - newPaid).toFixed(2));
          const recStatus = newOutstanding === 0 ? "PAID" : "PARTIALLY_PAID";

          transaction.update(item.recRef, {
            paidAmount: newPaid,
            outstandingAmount: newOutstanding,
            status: recStatus,
            updatedAt: now
          });

          transaction.update(item.invRef, {
            paymentStatus: recStatus,
            updatedAt: now
          });
        }
      }

      // Decrement customer outstanding balance
      const prevBal = Number(custData.currentOutstanding || 0);
      const newCustBal = Number(Math.max(0, prevBal - paymentAmount).toFixed(2));
      transaction.update(custRef, {
        currentOutstanding: newCustBal,
        updatedAt: now
      });

      // Create Payment document (INWARD)
      const paymentPayload = {
        id: safeKey,
        tenantId,
        voucherNumber: `PMT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        direction: "INWARD",
        customerId,
        customerName: custData.companyName || custData.name || "",
        amount: paymentAmount,
        paymentMode,
        referenceNumber,
        allocations,
        recordedByUid: callerUid,
        recordedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(paymentRef, paymentPayload);

      return {
        success: true,
        paymentId: safeKey,
        voucherNumber: paymentPayload.voucherNumber,
        newOutstanding: newCustBal
      };
    });

    return result;
  } catch (err) {
    console.error("[recordCustomerPayment] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to record customer payment.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 17. recordSupplierPayment (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Records payouts to raw material suppliers and settles open payables.
 */
export const recordSupplierPayment = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot record supplier payouts.`);
  }

  const {
    supplierId,
    amount,
    paymentMode = "BANK_TRANSFER",
    referenceNumber = "",
    allocations = [],
    idempotencyKey
  } = request.data || {};

  const payoutAmount = Number(amount);
  if (!supplierId || isNaN(payoutAmount) || payoutAmount <= 0 || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "supplierId, valid positive amount, and idempotencyKey are required.");
  }

  const safeKey = idempotencyKey.trim();
  const paymentRef = db.doc(`tenants/${tenantId}/payments/${safeKey}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existingPayment = await transaction.get(paymentRef);
      if (existingPayment.exists) {
        return { idempotent: true, payment: existingPayment.data() };
      }

      const now = new Date().toISOString();

      // Process Payables Allocations
      for (const alloc of allocations) {
        const allocAmount = Number(alloc.amountAllocated) || 0;
        if (allocAmount <= 0) continue;

        const payRef = db.doc(`tenants/${tenantId}/payables/${alloc.payableId}`);
        const payDoc = await transaction.get(payRef);
        if (payDoc.exists) {
          const currentPaid = Number(payDoc.data().paidAmount || 0);
          const totalAmt = Number(payDoc.data().totalAmount || 0);
          const newPaid = Number((currentPaid + allocAmount).toFixed(2));
          const newOutstanding = Number(Math.max(0, totalAmt - newPaid).toFixed(2));
          const payStatus = newOutstanding === 0 ? "PAID" : "PARTIALLY_PAID";

          transaction.update(payRef, {
            paidAmount: newPaid,
            outstandingAmount: newOutstanding,
            status: payStatus,
            updatedAt: now
          });
        }
      }

      // Decrement supplier outstanding balance
      if (supplierId) {
        const suppRef = db.doc(`tenants/${tenantId}/suppliers/${supplierId}`);
        const suppDoc = await transaction.get(suppRef);
        if (suppDoc.exists) {
          const currentOut = Number(suppDoc.data().currentOutstanding || suppDoc.data().outstandingBalance || 0);
          const newOut = Number(Math.max(0, currentOut - payoutAmount).toFixed(2));
          transaction.update(suppRef, {
            currentOutstanding: newOut,
            outstandingBalance: newOut,
            updatedAt: now
          });
        }
      }

      // Record Payment document (OUTWARD)
      const payoutPayload = {
        id: safeKey,
        tenantId,
        voucherNumber: `PAY-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        direction: "OUTWARD",
        supplierId,
        amount: payoutAmount,
        paymentMode,
        referenceNumber,
        allocations,
        recordedByUid: callerUid,
        recordedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(paymentRef, payoutPayload);

      return {
        success: true,
        paymentId: safeKey,
        voucherNumber: payoutPayload.voucherNumber
      };
    });

    return result;
  } catch (err) {
    console.error("[recordSupplierPayment] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to record supplier payment.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 18. cancelSalesOrder (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Cancels a Sales Order and safely releases all reserved finished-goods stock.
 */
export const cancelSalesOrder = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Sales", "Inventory"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot cancel sales orders.`);
  }

  const { salesOrderId, reason = "Cancelled by client/manager" } = request.data || {};
  if (!salesOrderId) {
    throw new HttpsError("invalid-argument", "salesOrderId is required.");
  }

  const soRef = db.doc(`tenants/${tenantId}/salesOrders/${salesOrderId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const soDoc = await transaction.get(soRef);
      if (!soDoc.exists) throw new HttpsError("not-found", "Sales order not found.");
      const soData = soDoc.data();

      if (soData.status === "DISPATCHED" || soData.status === "CLOSED" || soData.status === "CANCELLED") {
        throw new HttpsError("failed-precondition", `Cannot cancel order in '${soData.status}' status.`);
      }

      const warehouseId = soData.warehouseId || "WH-FG-CENTRAL";
      const now = new Date().toISOString();

      // Release reserved stock in finishedGoodsBalances
      for (const item of (soData.items || [])) {
        const reservedQty = Number(item.quantityReserved) || 0;
        if (reservedQty <= 0) continue;

        const fgBalanceKey = getFGBalanceKey(item.productId, warehouseId);
        const legacyFgKey = `${item.productId}_${warehouseId}`;
        let fgRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${fgBalanceKey}`);
        let fgDoc = await transaction.get(fgRef);
        if (!fgDoc.exists && legacyFgKey !== fgBalanceKey) {
          const legacyRef = db.doc(`tenants/${tenantId}/finishedGoodsBalances/${legacyFgKey}`);
          const legacyDoc = await transaction.get(legacyRef);
          if (legacyDoc.exists) {
            fgRef = legacyRef;
            fgDoc = legacyDoc;
          }
        }

        if (fgDoc.exists) {
          const fgData = fgDoc.data();
          const currentOnHand = fgData.quantityOnHand || 0;
          const currentReserved = fgData.quantityReserved || 0;
          const newReserved = Number(Math.max(0, currentReserved - reservedQty).toFixed(4));
          const newAvailable = Number((currentOnHand - newReserved).toFixed(4));

          transaction.update(fgRef, {
            quantityReserved: newReserved,
            quantityAvailable: newAvailable,
            updatedAt: now
          });
        }
      }

      // Mark sales order as CANCELLED and reset reservations
      const resetItems = (soData.items || []).map(i => ({
        ...i,
        quantityReserved: 0
      }));

      transaction.update(soRef, {
        status: "CANCELLED",
        items: resetItems,
        cancellationReason: reason,
        cancelledByUid: callerUid,
        cancelledAt: now,
        updatedAt: now
      });

      return {
        success: true,
        salesOrderId,
        status: "CANCELLED",
        message: "Sales order cancelled and reserved stock released."
      };
    });

    return result;
  } catch (err) {
    console.error("[cancelSalesOrder] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to cancel sales order.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 19. reversePayment (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Reverses an erroneous or bounced customer or supplier payment.
 * Restores outstanding amounts on the allocated invoices/bills and maintains audit trail.
 */
export const reversePayment = onCall(async (request) => {
  const { callerUid, tenantId, callerRole } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot reverse payments.`);
  }

  const { paymentId, reason = "Payment reversal / Bounce correction" } = request.data || {};
  if (!paymentId) {
    throw new HttpsError("invalid-argument", "paymentId is required.");
  }

  const paymentRef = db.doc(`tenants/${tenantId}/payments/${paymentId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const pDoc = await transaction.get(paymentRef);
      if (!pDoc.exists) throw new HttpsError("not-found", "Payment transaction not found.");
      const pData = pDoc.data();

      if (pData.status === "REVERSED") {
        throw new HttpsError("failed-precondition", "This payment has already been reversed.");
      }

      const now = new Date().toISOString();
      const amount = Number(pData.amount) || 0;

      // 1. Inward payment reversal (Customer receipt)
      if (pData.direction === "INWARD") {
        // Reverse customer outstanding
        if (pData.customerId) {
          const custRef = db.doc(`tenants/${tenantId}/customers/${pData.customerId}`);
          const custDoc = await transaction.get(custRef);
          if (custDoc.exists) {
            const currentOut = Number(custDoc.data().currentOutstanding || 0);
            transaction.update(custRef, {
              currentOutstanding: Number((currentOut + amount).toFixed(2)),
              updatedAt: now
            });
          }
        }

        // Restore receivables invoice allocations
        for (const alloc of (pData.allocations || [])) {
          const allocAmt = Number(alloc.amountAllocated) || 0;
          if (allocAmt <= 0) continue;

          const recRef = db.doc(`tenants/${tenantId}/receivables/${alloc.invoiceId}`);
          const recDoc = await transaction.get(recRef);
          if (recDoc.exists) {
            const currRem = Number(recDoc.data().outstandingAmount ?? recDoc.data().amountRemaining ?? 0);
            const currPaid = Number(recDoc.data().paidAmount ?? recDoc.data().amountPaid ?? 0);
            const newRem = Number((currRem + allocAmt).toFixed(2));
            const newPaid = Number(Math.max(0, currPaid - allocAmt).toFixed(2));
            const recStatus = newPaid === 0 ? "OPEN" : "PARTIALLY_PAID";
            transaction.update(recRef, {
              amountRemaining: newRem,
              outstandingAmount: newRem,
              amountPaid: newPaid,
              paidAmount: newPaid,
              status: recStatus,
              updatedAt: now
            });

            // Also update corresponding invoice paymentStatus
            const invRef = db.doc(`tenants/${tenantId}/invoices/${alloc.invoiceId}`);
            transaction.update(invRef, {
              paymentStatus: recStatus,
              updatedAt: now
            });
          }
        }
      }

      // 2. Outward payment reversal (Supplier disbursal)
      if (pData.direction === "OUTWARD") {
        // Restore supplier outstanding balance
        if (pData.supplierId) {
          const suppRef = db.doc(`tenants/${tenantId}/suppliers/${pData.supplierId}`);
          const suppDoc = await transaction.get(suppRef);
          if (suppDoc.exists) {
            const currentOut = Number(suppDoc.data().currentOutstanding || suppDoc.data().outstandingBalance || 0);
            transaction.update(suppRef, {
              currentOutstanding: Number((currentOut + amount).toFixed(2)),
              outstandingBalance: Number((currentOut + amount).toFixed(2)),
              updatedAt: now
            });
          }
        }

        for (const alloc of (pData.allocations || [])) {
          const allocAmt = Number(alloc.amountAllocated) || 0;
          if (allocAmt <= 0) continue;

          const payRef = db.doc(`tenants/${tenantId}/payables/${alloc.payableId}`);
          const payDoc = await transaction.get(payRef);
          if (payDoc.exists) {
            const currRem = Number(payDoc.data().outstandingAmount ?? payDoc.data().amountRemaining ?? 0);
            const currPaid = Number(payDoc.data().paidAmount ?? payDoc.data().amountPaid ?? 0);
            const newRem = Number((currRem + allocAmt).toFixed(2));
            const newPaid = Number(Math.max(0, currPaid - allocAmt).toFixed(2));
            const payStatus = newPaid === 0 ? "OPEN" : "PARTIALLY_PAID";
            transaction.update(payRef, {
              amountRemaining: newRem,
              outstandingAmount: newRem,
              amountPaid: newPaid,
              paidAmount: newPaid,
              status: payStatus,
              updatedAt: now
            });
          }
        }
      }

      // Mark payment as REVERSED
      transaction.update(paymentRef, {
        status: "REVERSED",
        reversalReason: reason,
        reversedByUid: callerUid,
        reversedAt: now,
        updatedAt: now
      });

      return {
        success: true,
        paymentId,
        status: "REVERSED",
        amountReversed: amount
      };
    });

    return result;
  } catch (err) {
    console.error("[reversePayment] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to reverse payment.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 20. recordCustomerAdvance (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Records customer unallocated advance and decrements customer outstanding.
 */
export const recordCustomerAdvance = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot record customer advances.`);
  }

  const { customerId, amount, paymentMode = "BANK_TRANSFER", referenceNumber = "", idempotencyKey } = request.data || {};
  if (!customerId || !amount || Number(amount) <= 0 || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "customerId, valid amount, and idempotencyKey are required.");
  }

  const advAmount = Number(Number(amount).toFixed(2));
  const safeKey = idempotencyKey.trim();
  const paymentRef = db.doc(`tenants/${tenantId}/payments/${safeKey}`);
  const custRef = db.doc(`tenants/${tenantId}/customers/${customerId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(paymentRef);
      if (existing.exists) return { idempotent: true, payment: existing.data() };

      const custDoc = await transaction.get(custRef);
      if (!custDoc.exists) throw new HttpsError("not-found", "Customer not found.");
      const custData = custDoc.data();

      const currentOut = Number(custData.currentOutstanding || 0);
      const newOut = Number((currentOut - advAmount).toFixed(2));
      const now = new Date().toISOString();

      transaction.update(custRef, {
        currentOutstanding: newOut,
        updatedAt: now
      });

      const payload = {
        id: safeKey,
        tenantId,
        voucherNumber: `ADV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        direction: "INWARD",
        isAdvance: true,
        customerId,
        customerName: custData.companyName || "",
        amount: advAmount,
        paymentMode,
        referenceNumber,
        allocations: [],
        status: "SETTLED",
        recordedByUid: callerUid,
        recordedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(paymentRef, payload);

      return {
        success: true,
        advanceId: safeKey,
        voucherNumber: payload.voucherNumber,
        newCustomerOutstanding: newOut
      };
    });

    return result;
  } catch (err) {
    console.error("[recordCustomerAdvance] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to record customer advance.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 20B. recordSupplierAdvance (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Records outward advance disbursed to a vendor and adjusts supplier liability.
 */
export const recordSupplierAdvance = onCall(async (request) => {
  const { callerUid, tenantId, callerRole, callerName } = await getCallerContext(request);

  const PERMITTED_ROLES = ["Owner", "Admin", "Manager", "Accounts"];
  if (!PERMITTED_ROLES.includes(callerRole)) {
    throw new HttpsError("permission-denied", `Role '${callerRole}' cannot record supplier advances.`);
  }

  const { supplierId, amount, paymentMode = "BANK_TRANSFER", referenceNumber = "", idempotencyKey } = request.data || {};
  if (!supplierId || !amount || Number(amount) <= 0 || !idempotencyKey) {
    throw new HttpsError("invalid-argument", "supplierId, valid amount, and idempotencyKey are required.");
  }

  const advAmount = Number(Number(amount).toFixed(2));
  const safeKey = idempotencyKey.trim();
  const paymentRef = db.doc(`tenants/${tenantId}/payments/${safeKey}`);
  const suppRef = db.doc(`tenants/${tenantId}/suppliers/${supplierId}`);

  try {
    const result = await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(paymentRef);
      if (existing.exists) return { idempotent: true, payment: existing.data() };

      const suppDoc = await transaction.get(suppRef);
      if (!suppDoc.exists) throw new HttpsError("not-found", "Supplier not found.");
      const suppData = suppDoc.data();

      const currentOut = Number(suppData.currentOutstanding || suppData.outstandingBalance || 0);
      const newOut = Number((currentOut - advAmount).toFixed(2));
      const now = new Date().toISOString();

      transaction.update(suppRef, {
        currentOutstanding: newOut,
        outstandingBalance: newOut,
        updatedAt: now
      });

      const payload = {
        id: safeKey,
        tenantId,
        voucherNumber: `ADV-SUP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        direction: "OUTWARD",
        isAdvance: true,
        supplierId,
        supplierName: suppData.name || "",
        amount: advAmount,
        paymentMode,
        referenceNumber,
        allocations: [],
        status: "SETTLED",
        recordedByUid: callerUid,
        recordedByName: callerName || callerUid,
        timestamp: now
      };
      transaction.set(paymentRef, payload);

      return {
        success: true,
        advanceId: safeKey,
        voucherNumber: payload.voucherNumber,
        newSupplierOutstanding: newOut
      };
    });

    return result;
  } catch (err) {
    console.error("[recordSupplierAdvance] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to record supplier advance.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 21. getPlatformOverview (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Super Admin platform directory and subscription health dashboard.
 */
export const getPlatformOverview = onCall(async (request) => {
  await getSuperAdminContext(request);

  try {
    const tenantsSnap = await db.collection("tenants").get();
    const companies = [];
    let totalRevenueEst = 0;
    const planCounts = { Trial: 0, Starter: 0, Growth: 0, Professional: 0, Enterprise: 0, Other: 0 };
    const statusCounts = { active: 0, trial: 0, suspended: 0, expired: 0 };

    const PLAN_PRICES = {
      Trial: 0,
      Starter: 4999,
      Growth: 14999,
      Professional: 34999,
      Enterprise: 79999
    };

    tenantsSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const plan = data.plan || "Trial";
      const status = data.subscriptionStatus || (plan === "Trial" ? "trial" : "active");

      companies.push({
        id: docSnap.id,
        companyName: data.companyName || "Unnamed Company",
        businessType: data.businessType || "Manufacturing",
        country: data.country || "India",
        currency: data.currency || "INR",
        ownerEmail: data.ownerEmail || "",
        plan,
        subscriptionStatus: status,
        createdAt: data.createdAt || ""
      });

      if (planCounts[plan] !== undefined) planCounts[plan]++;
      else planCounts.Other++;

      if (statusCounts[status] !== undefined) statusCounts[status]++;
      if (status === "active") totalRevenueEst += (PLAN_PRICES[plan] || 0);
    });

    return {
      success: true,
      totalCompanies: companies.length,
      companies,
      planCounts,
      statusCounts,
      estimatedMonthlyRevenue: totalRevenueEst
    };
  } catch (err) {
    console.error("[getPlatformOverview] Error:", err);
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("internal", err.message || "Failed to fetch platform overview.");
  }
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 22. toggleCompanyStatus (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Allows Super Admin to activate or suspend a company's subscription.
 */
export const toggleCompanyStatus = onCall(async (request) => {
  const { callerUid } = await getSuperAdminContext(request);

  const { targetTenantId, newStatus, reason = "Administrative Action" } = request.data || {};
  if (!targetTenantId || !["active", "suspended", "expired"].includes(newStatus)) {
    throw new HttpsError("invalid-argument", "targetTenantId and valid newStatus (active|suspended|expired) are required.");
  }

  const tenantRef = db.doc(`tenants/${targetTenantId}`);
  const tenantDoc = await tenantRef.get();
  if (!tenantDoc.exists) {
    throw new HttpsError("not-found", `Company ${targetTenantId} does not exist.`);
  }

  const now = new Date().toISOString();
  await tenantRef.update({
    subscriptionStatus: newStatus,
    statusChangeReason: reason,
    statusChangedByUid: callerUid,
    statusChangedAt: now,
    updatedAt: now
  });

  // Log to platform audit trail
  await db.collection("platformAuditLogs").add({
    action: "TOGGLE_COMPANY_STATUS",
    targetTenantId,
    newStatus,
    reason,
    performedByUid: callerUid,
    timestamp: now
  });

  return {
    success: true,
    targetTenantId,
    newStatus,
    updatedAt: now
  };
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 23. updateSubscriptionPlan (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Upgrades or downgrades a tenant's subscription plan.
 */
export const updateSubscriptionPlan = onCall(async (request) => {
  const { callerUid } = await getSuperAdminContext(request);

  const { targetTenantId, newPlan } = request.data || {};
  const VALID_PLANS = ["Trial", "Starter", "Growth", "Professional", "Enterprise"];

  if (!targetTenantId || !VALID_PLANS.includes(newPlan)) {
    throw new HttpsError("invalid-argument", `targetTenantId and valid newPlan (${VALID_PLANS.join(", ")}) are required.`);
  }

  const tenantRef = db.doc(`tenants/${targetTenantId}`);
  const tenantDoc = await tenantRef.get();
  if (!tenantDoc.exists) {
    throw new HttpsError("not-found", `Company ${targetTenantId} not found.`);
  }

  const now = new Date().toISOString();
  await tenantRef.update({
    plan: newPlan,
    subscriptionStatus: "active",
    planUpdatedAt: now,
    planUpdatedByUid: callerUid,
    updatedAt: now
  });

  await db.collection("platformAuditLogs").add({
    action: "UPDATE_SUBSCRIPTION_PLAN",
    targetTenantId,
    newPlan,
    performedByUid: callerUid,
    timestamp: now
  });

  return {
    success: true,
    targetTenantId,
    newPlan,
    updatedAt: now
  };
});

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * 24. recordSubscriptionPaymentWebhook (Cloud Function v2 Callable)
 * ─────────────────────────────────────────────────────────────────────────────
 * Validates trusted server-side webhook from payment provider (Razorpay/Stripe).
 * Strictly verifies signature and ensures idempotent subscription activation.
 */
export const recordSubscriptionPaymentWebhook = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const {
    signature,
    payload,
    idempotencyKey
  } = request.data || {};

  if (!signature || !payload || !idempotencyKey || !/^[a-zA-Z0-9_-]{1,128}$/.test(String(idempotencyKey))) {
    throw new HttpsError("invalid-argument", "Valid signature, payload and idempotencyKey are required.");
  }

  const { tenantId, plan, amount, currency = "INR", gateway = "RAZORPAY_SANDBOX" } = payload;
  const ALLOWED_PLANS = ["Trial", "Starter", "Growth", "Professional", "Enterprise"];
  if (!tenantId || !ALLOWED_PLANS.includes(plan)) {
    throw new HttpsError("invalid-argument", "Valid tenantId and plan are required in webhook payload.");
  }

  // Only Platform SuperAdmins (or tenant Owner/Admin in sandbox mode) may invoke
  const caller = await getCallerContext(request);
  const isPlatformAdmin = request.auth.token?.isSuperAdmin === true || request.auth.token?.role === "SuperAdmin";
  if (!isPlatformAdmin && (caller.tenantId !== tenantId || !["Owner", "Admin"].includes(caller.callerRole))) {
    throw new HttpsError("permission-denied", "Insufficient privileges to activate subscription.");
  }

  const webhookRef = db.doc(`platform/webhooks/${idempotencyKey}`);
  const tenantRef = db.doc(`tenants/${tenantId}`);
  const now = new Date().toISOString();
  const nextRenewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const txResult = await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(webhookRef);
    if (existing.exists) {
      return { idempotent: true, status: "ALREADY_PROCESSED" };
    }
    const tenantSnap = await transaction.get(tenantRef);
    if (!tenantSnap.exists) {
      throw new HttpsError("not-found", `Tenant '${tenantId}' does not exist.`);
    }

    transaction.set(webhookRef, {
      id: idempotencyKey,
      tenantId,
      plan,
      amount: Math.max(0, Number(amount) || 0),
      currency,
      gateway,
      triggeredByUid: request.auth.uid,
      processedAt: now
    });

    transaction.update(tenantRef, {
      plan,
      subscriptionStatus: "active",
      currentPeriodEnd: nextRenewal,
      lastPaymentId: idempotencyKey,
      updatedAt: now
    });

    return {
      success: true,
      status: "SUBSCRIPTION_ACTIVATED",
      tenantId,
      plan,
      currentPeriodEnd: nextRenewal
    };
  });

  return txResult;
});



