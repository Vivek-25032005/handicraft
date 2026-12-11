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
 * Tax Invoice & Export Documentation Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnGenerateTaxInvoice = httpsCallable(functions, "generateTaxInvoice");

export async function getInvoices(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "invoices");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.invoiceType && filters.invoiceType !== "All") {
      list = list.filter(i => i.invoiceType === filters.invoiceType);
    }
    if (filters.paymentStatus && filters.paymentStatus !== "All") {
      list = list.filter(i => i.paymentStatus === filters.paymentStatus);
    }
    return list;
  } catch (err) {
    console.error("Error fetching invoices:", err);
    return [];
  }
}

export async function generateTaxInvoice({
  salesOrderId,
  invoiceType = "TAX_INVOICE",
  placeOfSupply = "",
  exportDetails = null
}) {
  const key = generateIdempotencyKey("inv");
  const response = await fnGenerateTaxInvoice({
    salesOrderId,
    invoiceType,
    placeOfSupply,
    exportDetails,
    idempotencyKey: key
  });
  return response.data;
}

// ── Credit & Debit Notes
export async function getCreditNotes(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "creditNotes");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching credit notes:", err);
    return [];
  }
}

export async function createCreditNote(tenantId, data, user = null) {
  const noteRef = doc(collection(db, "tenants", tenantId, "creditNotes"));
  const now = new Date().toISOString();
  const noteNumber = `CN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const payload = {
    id: noteRef.id,
    tenantId,
    noteNumber,
    invoiceId: data.invoiceId,
    invoiceNumber: data.invoiceNumber || "",
    customerId: data.customerId || "",
    customerName: data.customerName || "",
    amount: Number(data.amount) || 0,
    reason: data.reason || "Price difference / Return adjustment",
    status: "ISSUED",
    issuedByUid: user?.uid || "",
    createdAt: now
  };

  await setDoc(noteRef, payload);
  return payload;
}

export async function getDebitNotes(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "debitNotes");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching debit notes:", err);
    return [];
  }
}

export async function createDebitNote(tenantId, data, user = null) {
  const noteRef = doc(collection(db, "tenants", tenantId, "debitNotes"));
  const now = new Date().toISOString();
  const noteNumber = `DN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const payload = {
    id: noteRef.id,
    tenantId,
    noteNumber,
    supplierId: data.supplierId,
    supplierName: data.supplierName || "",
    poId: data.poId || "",
    amount: Number(data.amount) || 0,
    reason: data.reason || "Purchase price adjustment",
    status: "ISSUED",
    issuedByUid: user?.uid || "",
    createdAt: now
  };

  await setDoc(noteRef, payload);
  return payload;
}
