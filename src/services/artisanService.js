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
 * Artisan / Karigar & Wage Ledger Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnLogArtisanWork = httpsCallable(functions, "logArtisanWork");

export const ARTISAN_SKILLS = [
  "Master Wood Carving",
  "Lathe Turning & Shaping",
  "Brass Inlay (Tarkashi)",
  "Structural Joinery & Assembly",
  "Fine Sanding & Smoothing",
  "French Polish & Lacquering",
  "Metal Casting & Chiseling",
  "Natural Dyeing & Textile Printing",
  "Export Grade Packaging"
];

export const EMPLOYMENT_TYPES = ["PIECE_RATE", "DAILY_RATE", "MONTHLY_SALARY"];

/**
 * Fetch all artisans for a tenant
 */
export async function getArtisans(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "artisans");
    const q = query(ref, orderBy("name", "asc"));
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching artisans:", error);
    throw error;
  }
}

/**
 * Register a new Artisan / Karigar
 */
export async function createArtisan(tenantId, data) {
  if (!data.name || !data.name.trim()) throw new Error("Artisan Name is required.");

  const artRef = doc(collection(db, "tenants", tenantId, "artisans"));
  const now = new Date().toISOString();

  const payload = {
    id: artRef.id,
    tenantId,
    name: data.name.trim(),
    phone: data.phone || "",
    aadhaarOrId: data.aadhaarOrId || "",
    skills: data.skills || ["Master Wood Carving"],
    employmentType: data.employmentType || "PIECE_RATE",
    pieceRate: Number(data.pieceRate) || 0,
    dailyRate: Number(data.dailyRate) || 0,
    assignedFactory: data.assignedFactory || "Unit 1",
    status: data.status || "ACTIVE",
    totalEarnedWages: 0,
    totalAcceptedPieces: 0,
    totalRejectedPieces: 0,
    totalAdvances: 0,
    outstandingBalance: 0,
    notes: data.notes || "",
    createdAt: now,
    updatedAt: now
  };

  await setDoc(artRef, payload);
  return payload;
}

/**
 * Update artisan profile
 */
export async function updateArtisan(tenantId, artisanId, data) {
  const artRef = doc(db, "tenants", tenantId, "artisans", artisanId);
  const payload = {
    ...data,
    pieceRate: Number(data.pieceRate) || 0,
    dailyRate: Number(data.dailyRate) || 0,
    updatedAt: new Date().toISOString()
  };
  await updateDoc(artRef, payload);
  return { id: artisanId, ...payload };
}

/**
 * Log work completed by artisan via Cloud Function
 */
export async function logArtisanWork({
  orderId,
  artisanId,
  stageId,
  stageName,
  piecesCompleted,
  piecesAccepted,
  piecesRejected = 0,
  reworkNotes = ""
}) {
  const key = generateIdempotencyKey("art");
  const response = await fnLogArtisanWork({
    orderId,
    artisanId,
    stageId,
    stageName,
    piecesCompleted,
    piecesAccepted,
    piecesRejected,
    reworkNotes,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Fetch work logs for an artisan
 */
export async function getArtisanWorkLogs(tenantId, artisanId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "artisanWorkLogs");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (artisanId) {
      q = query(ref, where("artisanId", "==", artisanId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching artisan work logs:", error);
    return [];
  }
}

/**
 * Record Advance or Payment Settlement for Artisan
 */
export async function recordArtisanSettlement(tenantId, artisanId, data, callerUid = "") {
  const amount = Number(data.amount);
  if (isNaN(amount) || amount <= 0) throw new Error("Amount must be greater than zero.");

  const artRef = doc(db, "tenants", tenantId, "artisans", artisanId);
  const artDoc = await getDoc(artRef);
  if (!artDoc.exists()) throw new Error("Artisan not found.");
  const artisan = artDoc.data();

  const setRef = doc(collection(db, "tenants", tenantId, "artisanSettlements"));
  const now = new Date().toISOString();
  const type = data.type || "SETTLEMENT"; // 'ADVANCE' | 'SETTLEMENT'

  const settlementPayload = {
    id: setRef.id,
    tenantId,
    artisanId,
    artisanName: artisan.name,
    type,
    amount,
    paymentMode: data.paymentMode || "CASH",
    referenceNotes: data.referenceNotes || "",
    recordedByUid: callerUid,
    timestamp: now
  };
  await setDoc(setRef, settlementPayload);

  // Update Artisan Balance
  let newBalance = Number(artisan.outstandingBalance || 0);
  let totalAdvances = Number(artisan.totalAdvances || 0);

  if (type === "ADVANCE") {
    totalAdvances += amount;
    newBalance -= amount; // Advance reduces what is owed
  } else if (type === "SETTLEMENT") {
    newBalance -= amount; // Payment settles outstanding balance
  }

  await updateDoc(artRef, {
    totalAdvances,
    outstandingBalance: Number(newBalance.toFixed(2)),
    updatedAt: now
  });

  return settlementPayload;
}

/**
 * Fetch settlements and advance ledger for an artisan
 */
export async function getArtisanSettlements(tenantId, artisanId = null) {
  try {
    const ref = collection(db, "tenants", tenantId, "artisanSettlements");
    let q = query(ref, orderBy("timestamp", "desc"));
    if (artisanId) {
      q = query(ref, where("artisanId", "==", artisanId), orderBy("timestamp", "desc"));
    }
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching artisan settlements:", error);
    return [];
  }
}
