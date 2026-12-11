import {
  collection,
  getDocs,
  query,
  where,
  orderBy
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { generateIdempotencyKey } from "./inventoryService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Quality Control (QC) & Inspection Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnSubmitQualityInspection = httpsCallable(functions, "submitQualityInspection");

export const DEFECT_CATEGORIES = [
  "None / Fully Compliant",
  "Timber Warping & Moisture Variance",
  "Wood Cracks / Surface Splits",
  "Hand Carving Asymmetry",
  "Rough Sanding Scratches",
  "Lacquer Runs / Bubble / Uneven Finish",
  "Loose Joint / Structural Play",
  "Brass Inlay Lifting / Oxidation",
  "Dimensional Deviation > Tolerated Spec",
  "Packaging Scuffs / Hardware Missing"
];

export const INSPECTION_STAGES = [
  "Incoming Raw Wood Moisture Inspection",
  "Rough Cutting & Joinery Inspection",
  "Artisan Hand Carving QC",
  "Pre-Finish Sanding Inspection",
  "Final Lacquer & Surface Polish QC",
  "Pre-Dispatch Export Packaging QC"
];

/**
 * Fetch Quality Inspection records
 */
export async function getQualityInspections(tenantId, orderId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "qualityInspections");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (orderId) {
      q = query(ref, where("orderId", "==", orderId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching quality inspections:", error);
    return [];
  }
}

/**
 * Submit Quality Inspection via Cloud Function
 */
export async function submitQualityInspection({
  orderId,
  inspectionStage,
  inspectedQuantity,
  acceptedQuantity,
  rejectedQuantity = 0,
  reworkQuantity = 0,
  defectType = "None / Fully Compliant",
  notes = "",
  photos = []
}) {
  const key = generateIdempotencyKey("qc");
  const response = await fnSubmitQualityInspection({
    orderId,
    inspectionStage,
    inspectedQuantity,
    acceptedQuantity,
    rejectedQuantity,
    reworkQuantity,
    defectType,
    notes,
    photos,
    idempotencyKey: key
  });
  return response.data;
}
