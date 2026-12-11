import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  query,
  orderBy
} from "firebase/firestore";
import { db } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Packaging & CBM Calculator Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export function calculateSingleCartonCBM(lengthCm, widthCm, heightCm) {
  const l = Number(lengthCm) || 0;
  const w = Number(widthCm) || 0;
  const h = Number(heightCm) || 0;
  if (l <= 0 || w <= 0 || h <= 0) return 0;
  // CBM = (Length cm * Width cm * Height cm) / 1,000,000
  return Number(((l * w * h) / 1000000).toFixed(4));
}

export function calculateCartonGroupTotals(cartons = []) {
  let totalPackages = 0;
  let totalPieces = 0;
  let totalNetWeightKg = 0;
  let totalGrossWeightKg = 0;
  let totalCbm = 0;

  for (const c of cartons) {
    const count = Math.max(0, Number(c.cartonCount) || 0);
    const singleCbm = calculateSingleCartonCBM(c.lengthCm, c.widthCm, c.heightCm);
    const lineCbm = Number((singleCbm * count).toFixed(4));

    const piecesPerCarton = Number(c.piecesPerCarton) || 0;
    const linePieces = piecesPerCarton * count;

    const netWt = Number(c.netWeightPerCartonKg) || 0;
    const grossWt = Number(c.grossWeightPerCartonKg) || 0;

    totalPackages += count;
    totalPieces += linePieces;
    totalNetWeightKg += netWt * count;
    totalGrossWeightKg += grossWt * count;
    totalCbm += lineCbm;
  }

  return {
    totalPackages,
    totalPieces,
    totalNetWeightKg: Number(totalNetWeightKg.toFixed(2)),
    totalGrossWeightKg: Number(totalGrossWeightKg.toFixed(2)),
    totalCbm: Number(totalCbm.toFixed(4))
  };
}

export async function getPackingLists(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "packingLists");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Firestore query failed:", err);
    throw err;
  }
}

export async function createPackingList(tenantId, data, user = null) {
  const plRef = doc(collection(db, "tenants", tenantId, "packingLists"));
  const now = new Date().toISOString();
  const packingListNumber = data.packingListNumber || `PL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const totals = calculateCartonGroupTotals(data.cartons || []);

  const payload = {
    id: plRef.id,
    tenantId,
    packingListNumber,
    salesOrderId: data.salesOrderId || "",
    orderNumber: data.orderNumber || "",
    invoiceNumber: data.invoiceNumber || "",
    customerId: data.customerId || "",
    customerName: data.customerName || "",
    cartons: data.cartons || [],
    totals,
    shippingMarks: data.shippingMarks || "MADE IN INDIA / EXPORT PACKAGING",
    portOfLoading: data.portOfLoading || "",
    portOfDischarge: data.portOfDischarge || "",
    destinationCountry: data.destinationCountry || "",
    notes: data.notes || "",
    createdByUid: user?.uid || "",
    createdByName: user?.displayName || user?.email || "Packing Supervisor",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(plRef, payload);
  return payload;
}
