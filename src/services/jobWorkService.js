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
 * Subcontractor & Job Work Management Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnPostJobWorkIssue = httpsCallable(functions, "postJobWorkIssue");
const fnPostJobWorkReceipt = httpsCallable(functions, "postJobWorkReceipt");

export const JOB_WORK_PROCESSES = [
  "Kiln Seasoning & Wood Treatment",
  "High Relief Hand Carving",
  "Sand Casting & Brass Moulding",
  "Electroplating & Antique Patina",
  "Electrostatic Powder Coating",
  "Fabric Block Printing & Stitching",
  "High Gloss PU Spray Painting",
  "Artisanal Stone & Marble Inlay"
];

/**
 * Fetch all registered Job Workers / Subcontractors
 */
export async function getJobWorkers(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "jobWorkers");
    const q = query(ref, orderBy("name", "asc"));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching job workers:", error);
    throw error;
  }
}

/**
 * Create a Subcontractor profile
 */
export async function createJobWorker(tenantId, data) {
  if (!data.name || !data.name.trim()) throw new Error("Subcontractor / Workshop Name is required.");

  const workerRef = doc(collection(db, "tenants", tenantId, "jobWorkers"));
  const now = new Date().toISOString();

  const payload = {
    id: workerRef.id,
    tenantId,
    name: data.name.trim(),
    contactPerson: data.contactPerson || "",
    phone: data.phone || "",
    email: data.email || "",
    gstin: (data.gstin || "").trim().toUpperCase(),
    processes: data.processes || ["High Relief Hand Carving"],
    address: data.address || "",
    city: data.city || "",
    state: data.state || "",
    status: data.status || "ACTIVE",
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(workerRef, payload);
  return payload;
}

/**
 * Fetch all Job Work Orders
 */
export async function getJobWorkOrders(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "jobWorkOrders");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (filters.status && filters.status !== "All") {
      orders = orders.filter(o => o.status === filters.status);
    }
    if (filters.jobWorkerId && filters.jobWorkerId !== "All") {
      orders = orders.filter(o => o.jobWorkerId === filters.jobWorkerId);
    }

    return orders;
  } catch (error) {
    console.error("Error fetching job work orders:", error);
    throw error;
  }
}

/**
 * Issue Material to Subcontractor via Cloud Function
 */
export async function issueJobWork({
  jobWorkerId,
  orderId = "",
  processName,
  rawMaterialId,
  warehouseId,
  quantityIssued,
  deliveryChallanNumber = "",
  ratePerUnit = 0,
  expectedCompletionDate = ""
}) {
  const key = generateIdempotencyKey("jwi");
  const response = await fnPostJobWorkIssue({
    jobWorkerId,
    orderId,
    processName,
    rawMaterialId,
    warehouseId,
    quantityIssued,
    deliveryChallanNumber,
    ratePerUnit,
    expectedCompletionDate,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Record Job Work Material / Goods Receipt via Cloud Function
 */
export async function receiveJobWork({
  jobWorkOrderId,
  receivedQuantity,
  acceptedQuantity,
  rejectedQuantity = 0,
  scrapReturnedQuantity = 0,
  contractorInvoiceNumber = ""
}) {
  const key = generateIdempotencyKey("jwr");
  const response = await fnPostJobWorkReceipt({
    jobWorkOrderId,
    receivedQuantity,
    acceptedQuantity,
    rejectedQuantity,
    scrapReturnedQuantity,
    contractorInvoiceNumber,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Fetch receipts for a specific job work order
 */
export async function getJobWorkReceipts(tenantId, jobWorkOrderId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "jobWorkReceipts");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (jobWorkOrderId) {
      q = query(ref, where("jobWorkOrderId", "==", jobWorkOrderId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching job work receipts:", error);
    return [];
  }
}
