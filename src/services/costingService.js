import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy
} from "firebase/firestore";
import { db } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Actual Manufacturing Costing & Finished Goods Inventory Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * Fetch finished goods balances across company warehouses
 */
export async function getFinishedGoodsBalances(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "finishedGoodsBalances");
    const snap = await getDocs(ref);
    let balances = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (filters.warehouseId && filters.warehouseId !== "All") {
      balances = balances.filter(b => b.warehouseId === filters.warehouseId);
    }
    if (filters.productId && filters.productId !== "All") {
      balances = balances.filter(b => b.productId === filters.productId);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      balances = balances.filter(b =>
        (b.productName && b.productName.toLowerCase().includes(term)) ||
        (b.sku && b.sku.toLowerCase().includes(term)) ||
        (b.warehouseId && b.warehouseId.toLowerCase().includes(term))
      );
    }

    return balances;
  } catch (error) {
    console.error("Error fetching finished goods balances:", error);
    throw error;
  }
}

/**
 * Fetch Actual Manufacturing Costing Reports
 */
export async function getProductionCostReports(tenantId, orderId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "productionCostEntries");
    let q = query(ref, orderBy("calculatedAt", "desc"));
    if (orderId) {
      q = query(ref, where("orderId", "==", orderId));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching production cost reports:", error);
    return [];
  }
}
