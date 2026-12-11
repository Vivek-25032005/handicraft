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
import { db } from "./firebase.js";
import { createSalesOrder } from "./salesOrderService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Quotation & Proforma Invoice Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const INCOTERMS = [
  "FOB (Free On Board)",
  "CIF (Cost, Insurance and Freight)",
  "EXW (Ex Works)",
  "CFR (Cost and Freight)",
  "DDP (Delivered Duty Paid)",
  "FCA (Free Carrier)"
];

export async function getQuotations(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "quotations");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.status && filters.status !== "All") {
      list = list.filter(q => q.status === filters.status);
    }
    if (filters.customerId && filters.customerId !== "All") {
      list = list.filter(q => q.customerId === filters.customerId);
    }
    return list;
  } catch (err) {
    console.error("Error fetching quotations:", err);
    return [];
  }
}

export async function createQuotation(tenantId, data, user = null) {
  if (!data.customerId) throw new Error("Customer is required.");
  if (!data.items?.length) throw new Error("At least one quotation item is required.");

  const quoteRef = doc(collection(db, "tenants", tenantId, "quotations"));
  const now = new Date().toISOString();
  const quoteNumber = data.quoteNumber || `QT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let subtotal = 0;
  let taxAmount = 0;

  const items = data.items.map(item => {
    const qty = Number(item.quantity) || 1;
    const price = Number(item.unitPrice) || 0;
    const discount = Number(item.discountPercent) || 0;
    const lineDiscounted = Number((qty * price * (1 - discount / 100)).toFixed(2));
    const taxRate = Number(item.taxRate) || 0;
    const lineTax = Number((lineDiscounted * (taxRate / 100)).toFixed(2));

    subtotal += lineDiscounted;
    taxAmount += lineTax;

    return {
      productId: item.productId,
      productName: item.productName || "",
      sku: item.sku || "",
      quantity: qty,
      unitPrice: price,
      discountPercent: discount,
      taxRate,
      lineTotal: Number((lineDiscounted + lineTax).toFixed(2))
    };
  });

  const totalAmount = Number((subtotal + taxAmount).toFixed(2));

  const payload = {
    id: quoteRef.id,
    tenantId,
    quoteNumber,
    customerId: data.customerId,
    customerName: data.customerName || "",
    customerType: data.customerType || "DOMESTIC",
    currency: data.currency || "INR",
    exchangeRate: Number(data.exchangeRate) || 1.0,
    incoterm: data.incoterm || "FOB (Free On Board)",
    portOfLoading: data.portOfLoading || "INIXY1 - Mundra Port",
    portOfDischarge: data.portOfDischarge || "",
    validUntil: data.validUntil || "",
    deliveryTerms: data.deliveryTerms || "Ex-factory 45 days lead time",
    paymentTerms: data.paymentTerms || "30% advance, 70% against BL scan",
    items,
    subtotal: Number(subtotal.toFixed(2)),
    taxAmount: Number(taxAmount.toFixed(2)),
    totalAmount,
    status: "SENT", // 'DRAFT' | 'SENT' | 'ACCEPTED' | 'CONVERTED_TO_SO' | 'EXPIRED'
    notes: data.notes || "",
    createdByUid: user?.uid || "",
    createdByName: user?.displayName || user?.email || "Sales Exec",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(quoteRef, payload);
  return payload;
}

export async function convertQuotationToSalesOrder(tenantId, quoteId, user = null) {
  const quoteRef = doc(db, "tenants", tenantId, "quotations", quoteId);
  const snap = await getDoc(quoteRef);
  if (!snap.exists()) throw new Error("Quotation not found.");
  const quote = snap.data();

  if (quote.status === "CONVERTED_TO_SO") {
    throw new Error(`Quotation #${quote.quoteNumber} has already been converted to a Sales Order.`);
  }

  // Create Sales Order from Quotation snapshot
  const soPayload = {
    orderType: quote.customerType || "DOMESTIC",
    customerId: quote.customerId,
    customerName: quote.customerName,
    quotationId: quote.id,
    quotationNumber: quote.quoteNumber,
    currency: quote.currency,
    exchangeRate: quote.exchangeRate,
    deliveryDate: quote.validUntil || "",
    paymentTerms: quote.paymentTerms,
    incoterm: quote.incoterm,
    portOfLoading: quote.portOfLoading,
    portOfDischarge: quote.portOfDischarge,
    items: (quote.items || []).map(i => ({
      productId: i.productId,
      productName: i.productName,
      sku: i.sku,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      discountPercent: i.discountPercent || 0,
      taxRate: i.taxRate,
      lineTotal: i.lineTotal
    })),
    notes: `Generated from Quotation #${quote.quoteNumber}`
  };

  const newSo = await createSalesOrder(tenantId, soPayload, user);

  // Update Quotation Status
  await updateDoc(quoteRef, {
    status: "CONVERTED_TO_SO",
    salesOrderId: newSo.id,
    salesOrderNumber: newSo.orderNumber,
    updatedAt: new Date().toISOString()
  });

  return newSo;
}
