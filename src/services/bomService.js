import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Bill of Materials (BOM) & MRP Engine
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnActivateBOM = httpsCallable(functions, "activateBOM");

/**
 * Calculate BOM cost summation
 */
export function calculateBOMCostTotals(items = [], labourCost = 0, overheadCost = 0) {
  const calculatedItems = items.map(item => {
    const qty = Number(item.quantityPerUnit) || 0;
    const wastage = Number(item.expectedWastagePercent) || 0;
    const effectiveQty = Number((qty * (1 + wastage / 100)).toFixed(4));
    const unitCost = Number(item.unitCost) || 0;
    const itemCost = Number((effectiveQty * unitCost).toFixed(2));
    return {
      ...item,
      quantityPerUnit: qty,
      expectedWastagePercent: wastage,
      effectiveQuantityPerUnit: effectiveQty,
      unitCost,
      itemCost
    };
  });

  const totalMaterialCost = Number(
    calculatedItems.reduce((acc, curr) => acc + (curr.itemCost || 0), 0).toFixed(2)
  );
  const totalLabour = Number(Number(labourCost || 0).toFixed(2));
  const totalOverhead = Number(Number(overheadCost || 0).toFixed(2));
  const totalEstimatedCost = Number(
    (totalMaterialCost + totalLabour + totalOverhead).toFixed(2)
  );

  return {
    items: calculatedItems,
    totalMaterialCost,
    totalLabourCost: totalLabour,
    totalOverheadCost: totalOverhead,
    totalEstimatedCost
  };
}

/**
 * MRP Batch Requirement Calculator
 * Calculates aggregate raw material requirements, wastage buffers, and total batch costs.
 */
export function calculateProductionBatchRequirements(bom, batchQuantity = 1) {
  const batchQty = Number(batchQuantity) || 1;
  if (!bom || !bom.items) {
    return { items: [], batchTotals: { materialCost: 0, labourCost: 0, overheadCost: 0, grandTotal: 0 } };
  }

  const batchItems = bom.items.map(item => {
    const unitGrossQty = Number(item.effectiveQuantityPerUnit) || Number(item.quantityPerUnit) || 0;
    const totalRequiredQty = Number((unitGrossQty * batchQty).toFixed(4));
    const totalItemCost = Number((totalRequiredQty * (item.unitCost || 0)).toFixed(2));
    const netMaterialWithoutWastage = Number(((item.quantityPerUnit || 0) * batchQty).toFixed(4));
    const expectedWastageQty = Number((totalRequiredQty - netMaterialWithoutWastage).toFixed(4));

    return {
      materialId: item.materialId,
      materialName: item.materialName,
      category: item.category || "General",
      uom: item.uom,
      unitCost: item.unitCost || 0,
      netMaterialWithoutWastage,
      expectedWastagePercent: item.expectedWastagePercent || 0,
      expectedWastageQty,
      totalRequiredQty,
      totalItemCost
    };
  });

  const batchMaterialCost = Number(
    batchItems.reduce((acc, curr) => acc + curr.totalItemCost, 0).toFixed(2)
  );
  const batchLabourCost = Number(((bom.totalLabourCost || 0) * batchQty).toFixed(2));
  const batchOverheadCost = Number(((bom.totalOverheadCost || 0) * batchQty).toFixed(2));
  const batchGrandTotal = Number(
    (batchMaterialCost + batchLabourCost + batchOverheadCost).toFixed(2)
  );
  const unitCost = Number((batchGrandTotal / batchQty).toFixed(2));

  return {
    batchQuantity: batchQty,
    items: batchItems,
    batchTotals: {
      batchMaterialCost,
      batchLabourCost,
      batchOverheadCost,
      batchGrandTotal,
      unitCost
    }
  };
}

/**
 * Fetch all BOMs for a tenant (optionally filtered by productId)
 */
export async function getBOMs(tenantId, productId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "boms");
    let q = query(ref, orderBy("createdAt", "desc"));

    if (productId) {
      q = query(ref, where("productId", "==", productId), orderBy("createdAt", "desc"));
    }

    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching BOMs:", error);
    throw error;
  }
}

/**
 * Fetch a single BOM by ID
 */
export async function getBOM(tenantId, bomId) {
  const docRef = doc(db, "tenants", tenantId, "boms", bomId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * Create a new DRAFT BOM
 */
export async function createBOM(tenantId, data, userUid = "") {
  if (!data.productId) throw new Error("Target product is mandatory for a BOM.");

  const { items, totalMaterialCost, totalLabourCost, totalOverheadCost, totalEstimatedCost } =
    calculateBOMCostTotals(data.items, data.labourCost, data.overheadCost);

  const bomRef = doc(collection(db, "tenants", tenantId, "boms"));
  const now = new Date().toISOString();

  const payload = {
    id: bomRef.id,
    tenantId,
    productId: data.productId,
    productName: data.productName || "",
    sku: data.sku || "",
    version: data.version || "v1.0",
    status: "DRAFT", // Always begins in DRAFT state
    items,
    totalMaterialCost,
    totalLabourCost,
    totalOverheadCost,
    totalEstimatedCost,
    notes: data.notes || "",
    createdByUid: userUid,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(bomRef, payload);
  return payload;
}

/**
 * Update an existing DRAFT BOM
 * Note: Firestore security rules prevent modifying ACTIVE BOMs.
 */
export async function updateDraftBOM(tenantId, bomId, data) {
  const current = await getBOM(tenantId, bomId);
  if (!current) throw new Error("BOM not found.");
  if (current.status !== "DRAFT") {
    throw new Error(`Cannot modify BOM '${current.version}'. Active/Archived BOMs are immutable for historical costing.`);
  }

  const { items, totalMaterialCost, totalLabourCost, totalOverheadCost, totalEstimatedCost } =
    calculateBOMCostTotals(data.items || current.items, data.labourCost, data.overheadCost);

  const bomRef = doc(db, "tenants", tenantId, "boms", bomId);
  const payload = {
    ...data,
    items,
    totalMaterialCost,
    totalLabourCost,
    totalOverheadCost,
    totalEstimatedCost,
    updatedAt: new Date().toISOString()
  };

  await updateDoc(bomRef, payload);
  return { id: bomId, ...payload };
}

/**
 * Activate a BOM version via Cloud Function
 */
export async function activateBOM(bomId, productId) {
  const response = await fnActivateBOM({ bomId, productId });
  return response.data;
}

/**
 * Clone an existing BOM to create a new draft version
 */
export async function cloneBOM(tenantId, sourceBomId, newVersion = null, userUid = "") {
  const source = await getBOM(tenantId, sourceBomId);
  if (!source) throw new Error("Source BOM not found.");

  // Determine incremented version
  let nextVersion = newVersion;
  if (!nextVersion) {
    const currentVerNum = parseFloat(source.version.replace(/[^0-9.]/g, "")) || 1.0;
    nextVersion = `v${(currentVerNum + 1.0).toFixed(1)}`;
  }

  const cloneData = {
    productId: source.productId,
    productName: source.productName,
    sku: source.sku,
    version: nextVersion,
    items: source.items || [],
    labourCost: source.totalLabourCost || 0,
    overheadCost: source.totalOverheadCost || 0,
    notes: `Cloned from ${source.version} on ${new Date().toLocaleDateString()}`
  };

  return await createBOM(tenantId, cloneData, userUid);
}

/**
 * Delete a draft BOM (Admins only)
 */
export async function deleteBOM(tenantId, bomId) {
  const current = await getBOM(tenantId, bomId);
  if (current && current.status !== "DRAFT") {
    throw new Error("Active or Archived BOMs cannot be deleted to preserve manufacturing cost history.");
  }
  const bomRef = doc(db, "tenants", tenantId, "boms", bomId);
  await deleteDoc(bomRef);
  return true;
}
