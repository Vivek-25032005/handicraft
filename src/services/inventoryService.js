import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  where
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Inventory Ledger Service
 * All balance and ledger modifications are strictly mediated via Cloud Functions.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnPostStockMovement = httpsCallable(functions, "postStockMovement");
const fnAdjustStock = httpsCallable(functions, "adjustStock");

// Generate a cryptographic or random idempotency key
export function generateIdempotencyKey(prefix = "mv") {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).substring(2, 9);
  return `${prefix}_${ts}_${rnd}`;
}

/**
 * Fetch real-time stock balances across warehouses
 */
export async function getStockBalances(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "stockBalances");
    const snap = await getDocs(ref);
    let balances = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (filters.warehouseId && filters.warehouseId !== "All") {
      balances = balances.filter(b => b.warehouseId === filters.warehouseId);
    }
    if (filters.category && filters.category !== "All") {
      balances = balances.filter(b => b.category === filters.category);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      balances = balances.filter(b =>
        (b.materialName && b.materialName.toLowerCase().includes(term)) ||
        (b.materialCode && b.materialCode.toLowerCase().includes(term)) ||
        (b.warehouseName && b.warehouseName.toLowerCase().includes(term))
      );
    }

    return balances;
  } catch (error) {
    console.error("Error fetching stock balances:", error);
    throw error;
  }
}

/**
 * Fetch immutable historical stock movements ledger
 */
export async function getStockMovements(tenantId, maxResults = 100) {
  try {
    const ref = collection(db, "tenants", tenantId, "stockMovements");
    const q = query(ref, orderBy("timestamp", "desc"), limit(maxResults));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching stock movements ledger:", error);
    throw error;
  }
}

/**
 * Fetch audit logs of physical stock adjustments
 */
export async function getStockAdjustments(tenantId, maxResults = 50) {
  try {
    const ref = collection(db, "tenants", tenantId, "stockAdjustments");
    const q = query(ref, orderBy("timestamp", "desc"), limit(maxResults));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching stock adjustments:", error);
    throw error;
  }
}

/**
 * Post Stock Inward (Receiving raw materials from purchase or supplier)
 */
export async function postInwardStock({
  materialId,
  warehouseId,
  quantity,
  unitCost,
  referenceType = "PO",
  referenceId = "",
  notes = "",
  idempotencyKey = null
}) {
  const key = idempotencyKey || generateIdempotencyKey("inward");
  const response = await fnPostStockMovement({
    type: "INWARD",
    materialId,
    warehouseId,
    quantity: Number(quantity),
    unitCost: Number(unitCost),
    referenceType,
    referenceId,
    notes,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Post Stock Outward (Issue to production shop floor, sample, or scrap)
 */
export async function postOutwardStock({
  materialId,
  warehouseId,
  quantity,
  referenceType = "PROD_ORDER",
  referenceId = "",
  notes = "",
  idempotencyKey = null
}) {
  const key = idempotencyKey || generateIdempotencyKey("outward");
  const response = await fnPostStockMovement({
    type: "OUTWARD",
    materialId,
    warehouseId,
    quantity: Number(quantity),
    referenceType,
    referenceId,
    notes,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Post Warehouse Transfer (Atomic transfer from Source Warehouse to Target Warehouse)
 */
export async function postWarehouseTransfer({
  materialId,
  sourceWarehouseId,
  destinationWarehouseId,
  quantity,
  referenceType = "MANUAL",
  referenceId = "",
  notes = "",
  idempotencyKey = null
}) {
  const key = idempotencyKey || generateIdempotencyKey("transfer");
  const response = await fnPostStockMovement({
    type: "TRANSFER",
    materialId,
    warehouseId: sourceWarehouseId,
    toWarehouseId: destinationWarehouseId,
    quantity: Number(quantity),
    referenceType,
    referenceId,
    notes,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Post Opening Stock Balance
 */
export async function postOpeningStock({
  materialId,
  warehouseId,
  quantity,
  unitCost,
  notes = "Initial Opening Stock",
  idempotencyKey = null
}) {
  const key = idempotencyKey || generateIdempotencyKey("opening");
  const response = await fnPostStockMovement({
    type: "OPENING_STOCK",
    materialId,
    warehouseId,
    quantity: Number(quantity),
    unitCost: Number(unitCost),
    referenceType: "MANUAL",
    referenceId: "OPENING_BALANCE",
    notes,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Post Physical Stock Adjustment (Audit reconciliation)
 */
export async function postStockAdjustment({
  materialId,
  warehouseId,
  newQuantity,
  reason,
  idempotencyKey = null
}) {
  const key = idempotencyKey || generateIdempotencyKey("adj");
  const response = await fnAdjustStock({
    materialId,
    warehouseId,
    newQuantity: Number(newQuantity),
    reason,
    idempotencyKey: key
  });
  return response.data;
}
