import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  orderBy
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { generateIdempotencyKey } from "./inventoryService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Dispatch & Logistics Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnPostSalesDispatch = httpsCallable(functions, "postSalesDispatch");

export async function getDispatches(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "dispatches");
    const q = query(ref, orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching dispatches:", err);
    return [];
  }
}

export async function postSalesDispatch({
  salesOrderId,
  warehouseId = "WH-FG-CENTRAL",
  items = [],
  transporterName = "",
  trackingNumber = "",
  deliveryChallanNumber = ""
}) {
  const key = generateIdempotencyKey("dsp");
  const response = await fnPostSalesDispatch({
    salesOrderId,
    warehouseId,
    items,
    transporterName,
    trackingNumber,
    deliveryChallanNumber,
    idempotencyKey: key
  });
  return response.data;
}
