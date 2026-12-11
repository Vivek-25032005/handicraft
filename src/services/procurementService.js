import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { generateIdempotencyKey } from "./inventoryService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Procurement Service (Requisitions, POs, GRN, Purchase Returns)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnPostGoodsReceiptNote = httpsCallable(functions, "postGoodsReceiptNote");
const fnPostPurchaseReturn = httpsCallable(functions, "postPurchaseReturn");

// ── 1. Purchase Requisitions
export async function getPurchaseRequisitions(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "purchaseRequisitions");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let reqs = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.status && filters.status !== "All") {
      reqs = reqs.filter(r => r.status === filters.status);
    }
    return reqs;
  } catch (err) {
    console.error("Error fetching purchase requisitions:", err);
    return [];
  }
}

export async function createPurchaseRequisition(tenantId, data, user = null) {
  const reqRef = doc(collection(db, "tenants", tenantId, "purchaseRequisitions"));
  const now = new Date().toISOString();
  const reqNumber = `PRQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const payload = {
    id: reqRef.id,
    tenantId,
    reqNumber,
    items: data.items || [],
    requiredDate: data.requiredDate || now.split("T")[0],
    warehouseId: data.warehouseId || "WH-MAIN",
    priority: data.priority || "MEDIUM",
    productionOrderId: data.productionOrderId || null,
    notes: data.notes || "",
    status: "SUBMITTED", // 'SUBMITTED' | 'APPROVED' | 'CONVERTED_TO_PO' | 'REJECTED'
    requestedByUid: user?.uid || "",
    requestedByName: user?.displayName || user?.email || "Staff",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(reqRef, payload);
  return payload;
}

export async function updatePurchaseRequisitionStatus(tenantId, reqId, status) {
  const reqRef = doc(db, "tenants", tenantId, "purchaseRequisitions", reqId);
  const now = new Date().toISOString();
  await updateDoc(reqRef, { status, updatedAt: now });
  return { id: reqId, status };
}

// ── 2. Purchase Orders
export async function getPurchaseOrders(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "purchaseOrders");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let pos = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.status && filters.status !== "All") {
      pos = pos.filter(p => p.status === filters.status);
    }
    if (filters.supplierId && filters.supplierId !== "All") {
      pos = pos.filter(p => p.supplierId === filters.supplierId);
    }
    return pos;
  } catch (err) {
    console.error("Error fetching purchase orders:", err);
    return [];
  }
}

export async function createPurchaseOrder(tenantId, data, user = null) {
  if (!data.supplierId) throw new Error("Supplier is required.");
  if (!data.items?.length) throw new Error("At least one purchase item is required.");

  const poRef = doc(collection(db, "tenants", tenantId, "purchaseOrders"));
  const now = new Date().toISOString();
  const poNumber = data.poNumber || `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let subtotal = 0;
  let taxAmount = 0;

  const items = data.items.map(i => {
    const qty = Number(i.quantity) || 1;
    const rate = Number(i.unitRate) || 0;
    const lineTotal = Number((qty * rate).toFixed(2));
    const taxRate = Number(i.taxRate) || 18;
    const lineTax = Number((lineTotal * (taxRate / 100)).toFixed(2));

    subtotal += lineTotal;
    taxAmount += lineTax;

    return {
      materialId: i.materialId,
      materialName: i.materialName || "",
      quantity: qty,
      quantityReceived: 0,
      quantityAccepted: 0,
      quantityRejected: 0,
      uom: i.uom || "PCS",
      unitRate: rate,
      taxRate,
      lineTotal
    };
  });

  const totalAmount = Number((subtotal + taxAmount).toFixed(2));

  const payload = {
    id: poRef.id,
    tenantId,
    poNumber,
    supplierId: data.supplierId,
    supplierName: data.supplierName || "",
    items,
    subtotal: Number(subtotal.toFixed(2)),
    taxAmount: Number(taxAmount.toFixed(2)),
    totalAmount,
    paymentTerms: data.paymentTerms || "30_DAYS_NET",
    expectedDeliveryDate: data.expectedDeliveryDate || "",
    warehouseId: data.warehouseId || "WH-MAIN",
    status: "APPROVED", // Direct to APPROVED or DRAFT
    notes: data.notes || "",
    createdByUid: user?.uid || "",
    createdByName: user?.displayName || user?.email || "Manager",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(poRef, payload);
  return payload;
}

// ── 3. Goods Receipt Note (GRN) via Cloud Function
export async function postGoodsReceiptNote({
  poId,
  supplierInvoiceRef = "",
  warehouseId = "WH-MAIN",
  items = []
}) {
  const key = generateIdempotencyKey("grn");
  const response = await fnPostGoodsReceiptNote({
    poId,
    supplierInvoiceRef,
    warehouseId,
    items,
    idempotencyKey: key
  });
  return response.data;
}

export async function getGoodsReceiptNotes(tenantId, poId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "goodsReceipts");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (poId) {
      q = query(ref, where("poId", "==", poId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching GRNs:", err);
    return [];
  }
}

// ── 4. Purchase Returns via Cloud Function
export async function postPurchaseReturn({
  poId = "",
  grnId = "",
  supplierId,
  warehouseId = "WH-MAIN",
  items = []
}) {
  const key = generateIdempotencyKey("prt");
  const response = await fnPostPurchaseReturn({
    poId,
    grnId,
    supplierId,
    warehouseId,
    items,
    idempotencyKey: key
  });
  return response.data;
}

export async function getPurchaseReturns(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "purchaseReturns");
    const q = query(ref, orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching purchase returns:", err);
    return [];
  }
}
