import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Product Master Service for Multi-Tenant Handicraft SaaS
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const PRODUCT_TYPES = ["Finished Goods", "Semi-Finished / Sub-Assembly"];
export const MATERIAL_TYPES = [
  "Wood / Timber",
  "Brass / Metal",
  "Iron / Cast Metal",
  "Textile / Fabric",
  "Marble / Stone",
  "Ceramic / Clay",
  "Glass",
  "Composite / Mixed Medium"
];
export const FINISHES = [
  "Natural Raw",
  "Wax Polish",
  "Matte Lacquer",
  "High Gloss PU",
  "Antique Brass Patina",
  "Distressed Vintage",
  "Powder Coated",
  "Gold Leaf / Foil",
  "Hand Painted"
];
export const DIMENSION_UNITS = ["cm", "inches", "mm"];
export const WEIGHT_UNITS = ["kg", "grams", "lbs"];

/**
 * Validates SKU uniqueness within the tenant's product catalog.
 */
export async function isSkuUnique(tenantId, sku, excludeProductId = null) {
  if (!sku || !sku.trim()) return false;
  const normalizedSku = sku.trim().toUpperCase();

  const productsRef = collection(db, "tenants", tenantId, "products");
  const q = query(productsRef, where("sku", "==", normalizedSku));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return true;
  if (excludeProductId && snapshot.docs.length === 1 && snapshot.docs[0].id === excludeProductId) {
    return true;
  }
  return false;
}

/**
 * Fetch product categories for the tenant
 */
export async function getProductCategories(tenantId) {
  try {
    const catRef = collection(db, "tenants", tenantId, "productCategories");
    const snapshot = await getDocs(catRef);
    if (snapshot.empty) {
      // Default initial handicraft categories
      return [
        { id: "cat-furniture", name: "Handcrafted Furniture", subcategories: ["Dining Tables", "Accent Chairs", "Coffee Tables", "Cabinets"] },
        { id: "cat-decor", name: "Home Decor & Accents", subcategories: ["Wall Hangings", "Candle Holders", "Mirrors", "Vases"] },
        { id: "cat-brassware", name: "Artisanal Brassware", subcategories: ["Idols & Sculptures", "Planters", "Lamps & Lanterns", "Bowls"] },
        { id: "cat-textiles", name: "Block Print & Textiles", subcategories: ["Cushion Covers", "Rugs & Dhurries", "Throws", "Tapestries"] },
        { id: "cat-kitchen", name: "Wooden Kitchenware", subcategories: ["Chopping Boards", "Salad Bowls", "Cutlery", "Trays"] }
      ];
    }
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching product categories:", error);
    return [];
  }
}

/**
 * Create a new product category
 */
export async function createProductCategory(tenantId, categoryData) {
  const catRef = doc(collection(db, "tenants", tenantId, "productCategories"));
  const payload = {
    id: catRef.id,
    name: categoryData.name.trim(),
    subcategories: categoryData.subcategories || [],
    createdAt: new Date().toISOString()
  };
  await setDoc(catRef, payload);
  return payload;
}

/**
 * Fetch tenant products with filtering, search, and pagination
 */
export async function getProducts(tenantId, filters = {}) {
  try {
    const productsRef = collection(db, "tenants", tenantId, "products");
    let q = query(productsRef, orderBy("createdAt", "desc"));

    const snapshot = await getDocs(q);
    let products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Client-side filtering for flexible search and compound criteria
    if (filters.category && filters.category !== "All") {
      products = products.filter(p => p.category === filters.category);
    }
    if (filters.status && filters.status !== "All") {
      products = products.filter(p => p.status === filters.status);
    }
    if (filters.productType && filters.productType !== "All") {
      products = products.filter(p => p.productType === filters.productType);
    }
    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      products = products.filter(p =>
        (p.name && p.name.toLowerCase().includes(term)) ||
        (p.sku && p.sku.toLowerCase().includes(term)) ||
        (p.hsnCode && p.hsnCode.toLowerCase().includes(term)) ||
        (p.materialType && p.materialType.toLowerCase().includes(term))
      );
    }

    return products;
  } catch (error) {
    console.error("Error fetching products:", error);
    throw error;
  }
}

/**
 * Fetch a single product by ID
 */
export async function getProduct(tenantId, productId) {
  const docRef = doc(db, "tenants", tenantId, "products", productId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * Create a product with SKU duplicate protection
 */
export async function createProduct(tenantId, data) {
  const normalizedSku = (data.sku || "").trim().toUpperCase();
  if (!normalizedSku) {
    throw new Error("Product SKU is mandatory.");
  }

  const isUnique = await isSkuUnique(tenantId, normalizedSku);
  if (!isUnique) {
    throw new Error(`SKU '${normalizedSku}' already exists in your company catalog. Each product SKU must be unique.`);
  }

  const prodRef = doc(collection(db, "tenants", tenantId, "products"));
  const now = new Date().toISOString();

  const payload = {
    id: prodRef.id,
    tenantId,
    name: data.name.trim(),
    sku: normalizedSku,
    category: data.category || "Home Decor",
    subcategory: data.subcategory || "",
    productType: data.productType || "Finished Goods",
    materialType: data.materialType || "Wood / Timber",
    dimensions: {
      length: Number(data.dimensions?.length) || 0,
      width: Number(data.dimensions?.width) || 0,
      height: Number(data.dimensions?.height) || 0,
      unit: data.dimensions?.unit || "cm"
    },
    weight: {
      value: Number(data.weight?.value) || 0,
      unit: data.weight?.unit || "kg"
    },
    finish: data.finish || "Natural Raw",
    hsnCode: (data.hsnCode || "").trim(),
    sellingPrice: Number(data.sellingPrice) || 0,
    estimatedManufacturingCost: Number(data.estimatedManufacturingCost) || 0,
    status: data.status || "Active",
    description: data.description || "",
    photos: data.photos || [],
    variants: data.variants || [],
    activeBomId: data.activeBomId || null,
    activeBomVersion: data.activeBomVersion || null,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(prodRef, payload);
  return payload;
}

/**
 * Update an existing product
 */
export async function updateProduct(tenantId, productId, data) {
  if (data.sku) {
    const normalizedSku = data.sku.trim().toUpperCase();
    const isUnique = await isSkuUnique(tenantId, normalizedSku, productId);
    if (!isUnique) {
      throw new Error(`SKU '${normalizedSku}' is already used by another product.`);
    }
    data.sku = normalizedSku;
  }

  const prodRef = doc(db, "tenants", tenantId, "products", productId);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString()
  };

  await updateDoc(prodRef, payload);
  return { id: productId, ...payload };
}

/**
 * Archive a product (soft delete)
 */
export async function archiveProduct(tenantId, productId) {
  const prodRef = doc(db, "tenants", tenantId, "products", productId);
  await updateDoc(prodRef, {
    status: "Archived",
    updatedAt: new Date().toISOString()
  });
  return true;
}

/**
 * Upload a product image to tenant-isolated Firebase Storage
 */
export async function uploadProductImage(tenantId, file, productId = "temp") {
  if (!file) throw new Error("No file selected.");
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image size exceeds 5MB limit.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Only valid image files (JPG, PNG, WebP) are permitted.");
  }

  const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const storagePath = `tenants/${tenantId}/products/${Date.now()}_${productId}_${cleanFileName}`;
  const fileRef = ref(storage, storagePath);

  const snapshot = await uploadBytes(fileRef, file, {
    contentType: file.type,
    customMetadata: { tenantId, productId }
  });

  const downloadUrl = await getDownloadURL(snapshot.ref);
  return {
    url: downloadUrl,
    path: storagePath
  };
}
