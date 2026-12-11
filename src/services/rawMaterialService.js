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
import { db } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Raw Material Master & Unit Conversion Engine
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const MATERIAL_CATEGORIES = [
  "Wood / Timber",
  "Brass",
  "Iron / Metal",
  "Fabric / Textile",
  "Paint",
  "Polish / Lacquer",
  "Hardware",
  "Packing materials",
  "Adhesives & Chemicals",
  "Abrasives & Consumables",
  "Custom / Other"
];

export const STANDARD_UOMS = [
  { code: "CFT", name: "Cubic Feet", dimension: "volume" },
  { code: "CBM", name: "Cubic Meter", dimension: "volume" },
  { code: "BF", name: "Board Feet", dimension: "volume" },
  { code: "KG", name: "Kilogram", dimension: "mass" },
  { code: "GMS", name: "Grams", dimension: "mass" },
  { code: "QNTL", name: "Quintal (100 KG)", dimension: "mass" },
  { code: "MTR", name: "Meter", dimension: "length" },
  { code: "FT", name: "Feet", dimension: "length" },
  { code: "INCH", name: "Inches", dimension: "length" },
  { code: "SQFT", name: "Square Feet", dimension: "area" },
  { code: "SQMTR", name: "Square Meter", dimension: "area" },
  { code: "LTR", name: "Liter", dimension: "liquid_volume" },
  { code: "ML", name: "Milliliter", dimension: "liquid_volume" },
  { code: "PCS", name: "Pieces", dimension: "count" },
  { code: "DOZ", name: "Dozen (12 PCS)", dimension: "count" },
  { code: "SET", name: "Set", dimension: "count" }
];

// Base unit factors within same dimension
const DIMENSION_FACTORS = {
  volume: {
    base: "CFT",
    factors: {
      CFT: 1,
      BF: 1 / 12, // 1 Board Foot = 1/12 CFT (1 ft x 1 ft x 1 inch)
      CBM: 35.3147 // 1 CBM = 35.3147 CFT
    }
  },
  mass: {
    base: "KG",
    factors: {
      KG: 1,
      GMS: 0.001,
      QNTL: 100
    }
  },
  length: {
    base: "MTR",
    factors: {
      MTR: 1,
      FT: 0.3048,
      INCH: 0.0254
    }
  },
  area: {
    base: "SQFT",
    factors: {
      SQFT: 1,
      SQMTR: 10.7639
    }
  },
  liquid_volume: {
    base: "LTR",
    factors: {
      LTR: 1,
      ML: 0.001
    }
  },
  count: {
    base: "PCS",
    factors: {
      PCS: 1,
      DOZ: 12,
      SET: 1
    }
  }
};

/**
 * Explicit unit converter enforcing dimensional integrity.
 * Strictly rejects cross-dimensional conversion (e.g. KG to CFT) without density.
 */
export function convertUnits(value, fromUOM, toUOM, customRatio = null) {
  const num = Number(value);
  if (isNaN(num)) throw new Error("Invalid quantity specified.");
  if (fromUOM === toUOM) return num;

  // If material specifies an explicit custom conversion ratio
  if (customRatio && customRatio > 0) {
    return Number((num * customRatio).toFixed(4));
  }

  const uomFrom = STANDARD_UOMS.find(u => u.code === fromUOM);
  const uomTo = STANDARD_UOMS.find(u => u.code === toUOM);

  if (!uomFrom || !uomTo) {
    throw new Error(`Unrecognized unit of measurement: ${!uomFrom ? fromUOM : toUOM}`);
  }

  if (uomFrom.dimension !== uomTo.dimension) {
    throw new Error(
      `Incompatible physical dimensions: Cannot directly convert '${fromUOM}' (${uomFrom.dimension}) to '${toUOM}' (${uomTo.dimension}) without a specific material density or thickness factor.`
    );
  }

  const dimConfig = DIMENSION_FACTORS[uomFrom.dimension];
  const factorFrom = dimConfig.factors[fromUOM];
  const factorTo = dimConfig.factors[toUOM];

  if (!factorFrom || !factorTo) {
    throw new Error(`Conversion factors not configured between ${fromUOM} and ${toUOM}`);
  }

  // Convert to base dimension unit first, then to target unit
  const baseValue = num * factorFrom;
  const result = baseValue / factorTo;
  return Number(result.toFixed(4));
}

/**
 * Fetch all raw materials for a tenant
 */
export async function getRawMaterials(tenantId, filters = {}) {
  try {
    const ref = collection(db, "tenants", tenantId, "rawMaterials");
    const q = query(ref, orderBy("name", "asc"));
    const snap = await getDocs(q);

    let materials = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (filters.category && filters.category !== "All") {
      materials = materials.filter(m => m.category === filters.category);
    }
    if (filters.status && filters.status !== "All") {
      materials = materials.filter(m => m.status === filters.status);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      materials = materials.filter(m =>
        (m.name && m.name.toLowerCase().includes(term)) ||
        (m.code && m.code.toLowerCase().includes(term)) ||
        (m.category && m.category.toLowerCase().includes(term))
      );
    }

    return materials;
  } catch (error) {
    console.error("Error fetching raw materials:", error);
    throw error;
  }
}

/**
 * Create a new raw material with code uniqueness check
 */
export async function createRawMaterial(tenantId, data) {
  const code = (data.code || "").trim().toUpperCase();
  if (!code) throw new Error("Material Code is mandatory.");

  const ref = collection(db, "tenants", tenantId, "rawMaterials");
  const existingSnap = await getDocs(query(ref, where("code", "==", code)));
  if (!existingSnap.empty) {
    throw new Error(`Material Code '${code}' is already registered in your raw materials inventory.`);
  }

  const matRef = doc(collection(db, "tenants", tenantId, "rawMaterials"));
  const now = new Date().toISOString();

  const payload = {
    id: matRef.id,
    tenantId,
    code,
    name: data.name.trim(),
    category: data.category || "Wood / Timber",
    uom: data.uom || "KG",
    purchaseUnit: data.purchaseUnit || data.uom || "KG",
    stockUnit: data.stockUnit || data.uom || "KG",
    conversionRatio: Number(data.conversionRatio) || 1,
    standardUnitCost: Number(data.standardUnitCost) || 0,
    minimumStockLevel: Number(data.minimumStockLevel) || 10,
    preferredSupplierId: data.preferredSupplierId || "",
    preferredSupplierName: data.preferredSupplierName || "",
    status: data.status || "Active",
    hsnCode: (data.hsnCode || "").trim(),
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(matRef, payload);
  return payload;
}

/**
 * Update an existing raw material
 */
export async function updateRawMaterial(tenantId, materialId, data) {
  if (data.code) {
    const code = data.code.trim().toUpperCase();
    const ref = collection(db, "tenants", tenantId, "rawMaterials");
    const existingSnap = await getDocs(query(ref, where("code", "==", code)));
    if (!existingSnap.empty && existingSnap.docs[0].id !== materialId) {
      throw new Error(`Material Code '${code}' is already taken by another material.`);
    }
    data.code = code;
  }

  const matRef = doc(db, "tenants", tenantId, "rawMaterials", materialId);
  const payload = {
    ...data,
    standardUnitCost: Number(data.standardUnitCost) || 0,
    minimumStockLevel: Number(data.minimumStockLevel) || 0,
    conversionRatio: Number(data.conversionRatio) || 1,
    updatedAt: new Date().toISOString()
  };

  await updateDoc(matRef, payload);
  return { id: materialId, ...payload };
}

/**
 * Delete a raw material
 */
export async function deleteRawMaterial(tenantId, materialId) {
  const matRef = doc(db, "tenants", tenantId, "rawMaterials", materialId);
  await deleteDoc(matRef);
  return true;
}
