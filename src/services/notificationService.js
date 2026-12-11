import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  orderBy,
  limit
} from "firebase/firestore";
import { db } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * In-App Notification Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

export async function getNotifications(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "notifications");
    const q = query(ref, orderBy("createdAt", "desc"), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching notifications:", err);
    return [];
  }
}

export async function markNotificationRead(tenantId, notifId) {
  try {
    const ref = doc(db, "tenants", tenantId, "notifications", notifId);
    await updateDoc(ref, {
      read: true,
      readAt: new Date().toISOString()
    });
    return true;
  } catch (err) {
    console.error("Error marking notification read:", err);
    return false;
  }
}

export async function createTenantNotification(tenantId, {
  title,
  message,
  type = "INFO", // 'INFO' | 'WARNING' | 'ALERT' | 'SUCCESS'
  link = null
}) {
  try {
    const notifRef = doc(collection(db, "tenants", tenantId, "notifications"));
    const payload = {
      id: notifRef.id,
      tenantId,
      title,
      message,
      type,
      link,
      read: false,
      createdAt: new Date().toISOString()
    };
    await setDoc(notifRef, payload);
    return payload;
  } catch (err) {
    console.error("Error creating notification:", err);
    return null;
  }
}
