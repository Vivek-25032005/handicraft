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
import { generateIdempotencyKey } from "./inventoryService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Production Order & Manufacturing Stage Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnReleaseProductionOrder = httpsCallable(functions, "releaseProductionOrder");
const fnCompleteProductionOrder = httpsCallable(functions, "completeProductionOrder");
const fnIssueMaterialToProduction = httpsCallable(functions, "issueMaterialToProduction");

export const PRODUCTION_STATUSES = [
  { code: "DRAFT", label: "Draft", color: "slate" },
  { code: "PLANNED", label: "Planned", color: "blue" },
  { code: "RELEASED", label: "Released / Stock Reserved", color: "purple" },
  { code: "IN_PROGRESS", label: "In Progress / Shop Floor", color: "amber" },
  { code: "QC_PENDING", label: "Quality Inspection Pending", color: "orange" },
  { code: "QC_APPROVED", label: "QC Approved", color: "emerald" },
  { code: "COMPLETED", label: "Completed / FG Received", color: "emerald" },
  { code: "ON_HOLD", label: "On Hold", color: "rose" },
  { code: "CANCELLED", label: "Cancelled", color: "slate" }
];

export const ORDER_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

export const DEFAULT_PRODUCTION_STAGES = [
  { id: "stage-seasoning", sequence: 1, name: "Timber Seasoning & Kiln Drying", department: "Woodyard", color: "#d97706" },
  { id: "stage-cutting", sequence: 2, name: "Cutting & Precision Sizing", department: "Mill", color: "#f59e0b" },
  { id: "stage-carving", sequence: 3, name: "Hand Carving & Artisanal Turning", department: "Artisan Studio", color: "#8b5cf6" },
  { id: "stage-assembly", sequence: 4, name: "Joinery & Structural Assembly", department: "Fabrication", color: "#3b82f6" },
  { id: "stage-sanding", sequence: 5, name: "Sanding & Surface Preparation", department: "Finishing", color: "#06b6d4" },
  { id: "stage-polishing", sequence: 6, name: "Polishing & Lacquer Coating", department: "Finishing", color: "#10b981" },
  { id: "stage-hardware", sequence: 7, name: "Brass Inlay & Hardware Fitting", department: "Fitting", color: "#ec4899" },
  { id: "stage-qc", sequence: 8, name: "Quality Inspection & QC Gate", department: "Quality Assurance", color: "#f97316" },
  { id: "stage-packing", sequence: 9, name: "Export Packaging & Barcoding", department: "Logistics", color: "#64748b" }
];

/**
 * Fetch all production orders for a tenant
 */
export async function getProductionOrders(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "productionOrders");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    let orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (filters.status && filters.status !== "All") {
      orders = orders.filter(o => o.status === filters.status);
    }
    if (filters.productId && filters.productId !== "All") {
      orders = orders.filter(o => o.productId === filters.productId);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      orders = orders.filter(o =>
        (o.orderNumber && o.orderNumber.toLowerCase().includes(term)) ||
        (o.productName && o.productName.toLowerCase().includes(term)) ||
        (o.sku && o.sku.toLowerCase().includes(term))
      );
    }

    return orders;
  } catch (error) {
    console.error("Error fetching production orders:", error);
    throw error;
  }
}

/**
 * Create a new Production Order in DRAFT / PLANNED state
 */
export async function createProductionOrder(tenantId, data, user = null) {
  if (!data.productId) throw new Error("Target Finished Product is required.");
  if (!data.bomId) throw new Error("Approved Bill of Materials recipe is required.");
  const qty = Number(data.quantityToManufacture);
  if (isNaN(qty) || qty <= 0) throw new Error("Planned quantity must be greater than zero.");

  const orderRef = doc(collection(db, "tenants", tenantId, "productionOrders"));
  const now = new Date().toISOString();
  const orderNumber = data.orderNumber || `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const payload = {
    id: orderRef.id,
    tenantId,
    orderNumber,
    productId: data.productId,
    productName: data.productName || "",
    sku: data.sku || "",
    bomId: data.bomId,
    bomVersion: data.bomVersion || "v1.0",
    salesOrderId: data.salesOrderId || null,
    quantityToManufacture: qty,
    quantityProduced: 0,
    quantityRejected: 0,
    reworkQuantity: 0,
    factoryId: data.factoryId || "Unit-1",
    warehouseId: data.warehouseId || "WH-MAIN",
    plannedStartDate: data.plannedStartDate || now.split("T")[0],
    plannedCompletionDate: data.plannedCompletionDate || "",
    priority: data.priority || "MEDIUM",
    productionManagerUid: user?.uid || "",
    productionManagerName: user?.displayName || user?.email || "Manager",
    status: "PLANNED",
    estimatedCosts: {
      materialCost: Number(data.estimatedCosts?.materialCost) || 0,
      labourCost: Number(data.estimatedCosts?.labourCost) || 0,
      overheadCost: Number(data.estimatedCosts?.overheadCost) || 0,
      totalEstimatedCost: Number(data.estimatedCosts?.totalEstimatedCost) || 0
    },
    actualCosts: {
      materialCost: 0,
      labourCost: 0,
      jobWorkCost: 0,
      overheadCost: 0,
      wastageCost: 0,
      totalActualCost: 0
    },
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(orderRef, payload);
  return payload;
}

/**
 * Release Production Order via Cloud Function
 * Validates stock, detects shortages, reserves raw materials, and locks BOM snapshot.
 */
export async function releaseProductionOrder(orderId) {
  const response = await fnReleaseProductionOrder({ orderId });
  return response.data;
}

/**
 * Complete Production Order via Cloud Function
 * Posts finished goods to warehouse, compiles final actual manufacturing costing.
 */
export async function completeProductionOrder(orderId, destinationWarehouseId = "WH-FG-CENTRAL") {
  const key = generateIdempotencyKey("comp");
  const response = await fnCompleteProductionOrder({
    orderId,
    destinationWarehouseId,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Issue Raw Material to Production Order via Cloud Function
 */
export async function issueMaterialToProduction({
  orderId,
  materialId,
  warehouseId,
  quantity
}) {
  const key = generateIdempotencyKey("iss");
  const response = await fnIssueMaterialToProduction({
    orderId,
    materialId,
    warehouseId,
    quantity,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Fetch Production Consumption Records
 */
export async function getProductionConsumption(tenantId, orderId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "productionConsumption");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (orderId) {
      q = query(ref, where("orderId", "==", orderId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching production consumption:", error);
    return [];
  }
}

/**
 * Update production order metadata
 */
export async function updateProductionOrder(tenantId, orderId, data) {
  const orderRef = doc(db, "tenants", tenantId, "productionOrders", orderId);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };
  await updateDoc(orderRef, payload);
  return { id: orderId, ...payload };
}

/**
 * Delete a draft production order
 */
export async function deleteProductionOrder(tenantId, orderId) {
  const orderRef = doc(db, "tenants", tenantId, "productionOrders", orderId);
  const snap = await getDoc(orderRef);
  if (snap.exists() && snap.data().status !== "DRAFT" && snap.data().status !== "PLANNED") {
    throw new Error(`Cannot delete an order in '${snap.data().status}' status.`);
  }
  await deleteDoc(orderRef);
  return true;
}

/**
 * Fetch or initialize configurable production stages
 */
export async function getProductionStages(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "productionStages");
    const q = query(ref, orderBy("sequence", "asc"));
    const snap = await getDocs(q);

    if (snap.empty) {
      // Seed initial default stages for this tenant
      for (const stg of DEFAULT_PRODUCTION_STAGES) {
        await setDoc(doc(db, "tenants", tenantId, "productionStages", stg.id), {
          ...stg,
          tenantId,
          createdAt: new Date().toISOString()
        });
      }
      return DEFAULT_PRODUCTION_STAGES;
    }

    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching production stages:", error);
    return DEFAULT_PRODUCTION_STAGES;
  }
}

/**
 * Create a custom manufacturing stage
 */
export async function createProductionStage(tenantId, stageData) {
  const stageRef = doc(collection(db, "tenants", tenantId, "productionStages"));
  const payload = {
    id: stageRef.id,
    tenantId,
    name: stageData.name.trim(),
    sequence: Number(stageData.sequence) || 10,
    department: stageData.department || "Workshop",
    color: stageData.color || "#3b82f6",
    createdAt: new Date().toISOString()
  };
  await setDoc(stageRef, payload);
  return payload;
}

/**
 * Fetch Production Tasks for the Kanban Shop Floor Board
 */
export async function getProductionTasks(tenantId, orderId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "productionTasks");
    let q = query(ref, orderBy("createdAt", "desc"));
    if (orderId) {
      q = query(ref, where("orderId", "==", orderId), orderBy("createdAt", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching production tasks:", error);
    return [];
  }
}

/**
 * Create or assign a production task
 */
export async function createProductionTask(tenantId, taskData) {
  const taskRef = doc(collection(db, "tenants", tenantId, "productionTasks"));
  const now = new Date().toISOString();

  const payload = {
    id: taskRef.id,
    tenantId,
    orderId: taskData.orderId,
    orderNumber: taskData.orderNumber || "",
    productName: taskData.productName || "",
    stageId: taskData.stageId,
    stageName: taskData.stageName,
    artisanId: taskData.artisanId || "",
    artisanName: taskData.artisanName || "Unassigned",
    plannedQuantity: Number(taskData.plannedQuantity) || 1,
    actualQuantity: Number(taskData.actualQuantity) || 0,
    reworkQuantity: Number(taskData.reworkQuantity) || 0,
    rejectedQuantity: Number(taskData.rejectedQuantity) || 0,
    status: taskData.status || "PENDING", // 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
    wipPercent: Number(taskData.wipPercent) || 0,
    notes: taskData.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(taskRef, payload);
  return payload;
}

/**
 * Update Kanban Task status
 */
export async function updateProductionTask(tenantId, taskId, updates) {
  const taskRef = doc(db, "tenants", tenantId, "productionTasks", taskId);
  const payload = {
    ...updates,
    updatedAt: new Date().toISOString()
  };
  await updateDoc(taskRef, payload);
  return { id: taskId, ...payload };
}
