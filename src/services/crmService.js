import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
} from "firebase/firestore";
import { db } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * B2B Customer / Buyer CRM Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const CUSTOMER_TYPES = ["DOMESTIC", "EXPORT"];
export const CURRENCIES = ["INR", "USD", "EUR", "GBP"];

export async function getCustomers(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "customers");
    const q = query(ref, orderBy("companyName", "asc"));
    const snap = await getDocs(q);
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (filters.customerType && filters.customerType !== "All") {
      list = list.filter(c => c.customerType === filters.customerType);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      list = list.filter(c =>
        (c.companyName && c.companyName.toLowerCase().includes(term)) ||
        (c.contactPerson && c.contactPerson.toLowerCase().includes(term)) ||
        (c.country && c.country.toLowerCase().includes(term)) ||
        (c.gstin && c.gstin.toLowerCase().includes(term))
      );
    }
    return list;
  } catch (err) {
    console.error("Error fetching customers:", err);
    return [];
  }
}

export async function createCustomer(tenantId, data) {
  if (!data.companyName || !data.companyName.trim()) {
    throw new Error("Company Name is required.");
  }

  const custRef = doc(collection(db, "tenants", tenantId, "customers"));
  const now = new Date().toISOString();

  const payload = {
    id: custRef.id,
    tenantId,
    customerType: data.customerType || "DOMESTIC", // 'DOMESTIC' | 'EXPORT'
    companyName: data.companyName.trim(),
    contactPerson: data.contactPerson || "",
    email: data.email || "",
    phone: data.phone || "",
    billingAddress: data.billingAddress || "",
    shippingAddress: data.shippingAddress || data.billingAddress || "",
    city: data.city || "",
    state: data.state || "",
    country: data.customerType === "EXPORT" ? (data.country || "United States") : "India",
    pincode: data.pincode || "",
    gstin: (data.gstin || "").trim().toUpperCase(),
    taxId: (data.taxId || "").trim().toUpperCase(), // VAT / EIN / IEC
    currency: data.customerType === "EXPORT" ? (data.currency || "USD") : "INR",
    creditLimit: Number(data.creditLimit) || 100000,
    paymentTerms: data.paymentTerms || "30_DAYS_NET",
    currentOutstanding: 0,
    status: data.status || "ACTIVE",
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(custRef, payload);
  return payload;
}

export async function updateCustomer(tenantId, customerId, data) {
  const custRef = doc(db, "tenants", tenantId, "customers", customerId);
  const payload = {
    ...data,
    creditLimit: Number(data.creditLimit) || 0,
    updatedAt: new Date().toISOString()
  };
  await updateDoc(custRef, payload);
  return { id: customerId, ...payload };
}

export async function deleteCustomer(tenantId, customerId) {
  const custRef = doc(db, "tenants", tenantId, "customers", customerId);
  await deleteDoc(custRef);
  return true;
}
