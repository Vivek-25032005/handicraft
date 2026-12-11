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

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Sales Order Service (Domestic & Export)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnConfirmSalesOrder = httpsCallable(functions, "confirmSalesOrder");

export const SALES_ORDER_STATUSES = [
  { code: "DRAFT", label: "Draft Order", color: "slate" },
  { code: "CONFIRMED", label: "Confirmed / Reserved", color: "blue" },
  { code: "IN_PRODUCTION", label: "Production Triggered", color: "amber" },
  { code: "READY", label: "Ready for Dispatch", color: "purple" },
  { code: "PARTIALLY_DISPATCHED", label: "Partially Dispatched", color: "orange" },
  { code: "DISPATCHED", label: "Fully Dispatched", color: "emerald" },
  { code: "CLOSED", label: "Closed & Paid", color: "emerald" },
  { code: "ON_HOLD", label: "On Hold", color: "rose" },
  { code: "CANCELLED", label: "Cancelled", color: "slate" }
];

export async function getSalesOrders(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "salesOrders");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.status && filters.status !== "All") {
      list = list.filter(o => o.status === filters.status);
    }
    if (filters.orderType && filters.orderType !== "All") {
      list = list.filter(o => o.orderType === filters.orderType);
    }
    if (filters.customerId && filters.customerId !== "All") {
      list = list.filter(o => o.customerId === filters.customerId);
    }
    return list;
  } catch (err) {
    console.error("Error fetching sales orders:", err);
    return [];
  }
}

export async function createSalesOrder(tenantId, data, user = null) {
  if (!data.customerId) throw new Error("Customer is required.");
  if (!data.items?.length) throw new Error("At least one product item is required.");

  const soRef = doc(collection(db, "tenants", tenantId, "salesOrders"));
  const now = new Date().toISOString();
  const orderNumber = data.orderNumber || `SO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let totalAmount = 0;
  const items = data.items.map(i => {
    const qty = Number(i.quantity) || 1;
    const rate = Number(i.unitPrice) || 0;
    const lineTotal = Number((qty * rate).toFixed(2));
    totalAmount += lineTotal;

    return {
      productId: i.productId,
      productName: i.productName || "",
      sku: i.sku || "",
      quantity: qty,
      quantityReserved: 0,
      quantityDispatched: 0,
      unitPrice: rate,
      taxRate: Number(i.taxRate) || 12,
      lineTotal
    };
  });

  const payload = {
    id: soRef.id,
    tenantId,
    orderNumber,
    orderType: data.orderType || "DOMESTIC", // 'DOMESTIC' | 'EXPORT'
    customerId: data.customerId,
    customerName: data.customerName || "",
    buyerGstin: data.buyerGstin || "",
    placeOfSupply: data.placeOfSupply || "",
    currency: data.currency || "INR",
    exchangeRate: Number(data.exchangeRate) || 1.0,
    items,
    totalAmount: Number(totalAmount.toFixed(2)),
    deliveryDate: data.deliveryDate || "",
    paymentTerms: data.paymentTerms || "30_DAYS_NET",
    incoterm: data.incoterm || "",
    portOfLoading: data.portOfLoading || "",
    portOfDischarge: data.portOfDischarge || "",
    warehouseId: data.warehouseId || "WH-FG-CENTRAL",
    quotationId: data.quotationId || null,
    quotationNumber: data.quotationNumber || null,
    status: "DRAFT", // Starts in DRAFT, must be confirmed
    notes: data.notes || "",
    createdByUid: user?.uid || "",
    createdByName: user?.displayName || user?.email || "Sales Exec",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(soRef, payload);
  return payload;
}

export async function confirmSalesOrder(salesOrderId, warehouseId = "WH-FG-CENTRAL") {
  const response = await fnConfirmSalesOrder({ salesOrderId, warehouseId });
  return response.data;
}

export async function cancelSalesOrder(salesOrderId, reason = "Cancelled by sales team") {
  const fnCancel = httpsCallable(functions, "cancelSalesOrder");
  const response = await fnCancel({ salesOrderId, reason });
  return response.data;
}

export async function updateSalesOrder(tenantId, soId, data) {
  const soRef = doc(db, "tenants", tenantId, "salesOrders", soId);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };
  await updateDoc(soRef, payload);
  return { id: soId, ...payload };
}
