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
 * Warehouse & Storage Location Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const WAREHOUSE_TYPES = [
  "Raw Material Yard / Sawmill",
  "Main Factory / Shop Floor",
  "Finishing & Lacquer Unit",
  "Assembly & Packing Hub",
  "Central Finished Goods Depot",
  "Export Dispatch Warehouse"
];

/**
 * Fetch all warehouses for a tenant
 */
export async function getWarehouses(tenantId) {
  try {
    const whRef = collection(db, "tenants", tenantId, "warehouses");
    const q = query(whRef, orderBy("name", "asc"));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching warehouses:", error);
    throw error;
  }
}

/**
 * Create a new warehouse
 */
export async function createWarehouse(tenantId, data) {
  if (!data.name || !data.name.trim()) {
    throw new Error("Warehouse Name is required.");
  }
  const code = (data.code || "").trim().toUpperCase();
  if (!code) {
    throw new Error("Warehouse Code is required.");
  }

  const whRef = doc(collection(db, "tenants", tenantId, "warehouses"));
  const now = new Date().toISOString();

  const payload = {
    id: whRef.id,
    tenantId,
    code,
    name: data.name.trim(),
    type: data.type || "Main Factory / Shop Floor",
    factoryAssociation: data.factoryAssociation || "Unit 1",
    address: data.address || "",
    city: data.city || "",
    state: data.state || "",
    capacityNote: data.capacityNote || "",
    storageLocations: data.storageLocations || ["Rack A", "Rack B", "Bay 1", "Bay 2"],
    status: data.status || "Active",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(whRef, payload);
  return payload;
}

/**
 * Update an existing warehouse
 */
export async function updateWarehouse(tenantId, warehouseId, data) {
  const whRef = doc(db, "tenants", tenantId, "warehouses", warehouseId);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };

  await updateDoc(whRef, payload);
  return { id: warehouseId, ...payload };
}

/**
 * Delete a warehouse
 */
export async function deleteWarehouse(tenantId, warehouseId) {
  const whRef = doc(db, "tenants", tenantId, "warehouses", warehouseId);
  await deleteDoc(whRef);
  return true;
}
