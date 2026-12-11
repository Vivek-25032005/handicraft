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
 * Supplier Master Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const PAYMENT_TERMS = [
  "100% Advance",
  "50% Advance / 50% on Dispatch",
  "Net 15 Days",
  "Net 30 Days",
  "Net 45 Days",
  "Net 60 Days",
  "Cash on Delivery (COD)"
];

/**
 * Fetch all suppliers for a tenant
 */
export async function getSuppliers(tenantId) {
  try {
    const suppliersRef = collection(db, "tenants", tenantId, "suppliers");
    const q = query(suppliersRef, orderBy("name", "asc"));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching suppliers:", error);
    throw error;
  }
}

/**
 * Create a new supplier
 */
export async function createSupplier(tenantId, data) {
  if (!data.name || !data.name.trim()) {
    throw new Error("Supplier Name is required.");
  }

  const suppRef = doc(collection(db, "tenants", tenantId, "suppliers"));
  const now = new Date().toISOString();

  const payload = {
    id: suppRef.id,
    tenantId,
    name: data.name.trim(),
    contactPerson: data.contactPerson || "",
    phone: data.phone || "",
    email: (data.email || "").trim().toLowerCase(),
    gstin: (data.gstin || "").trim().toUpperCase(),
    pan: (data.pan || "").trim().toUpperCase(),
    materialCategories: data.materialCategories || [],
    paymentTerms: data.paymentTerms || "Net 30 Days",
    address: {
      street: data.address?.street || "",
      city: data.address?.city || "",
      state: data.address?.state || "",
      pincode: data.address?.pincode || "",
      country: data.address?.country || "India"
    },
    status: data.status || "Active",
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(suppRef, payload);
  return payload;
}

/**
 * Update an existing supplier
 */
export async function updateSupplier(tenantId, supplierId, data) {
  const suppRef = doc(db, "tenants", tenantId, "suppliers", supplierId);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };

  await updateDoc(suppRef, payload);
  return { id: supplierId, ...payload };
}

/**
 * Delete a supplier
 */
export async function deleteSupplier(tenantId, supplierId) {
  const suppRef = doc(db, "tenants", tenantId, "suppliers", supplierId);
  await deleteDoc(suppRef);
  return true;
}
