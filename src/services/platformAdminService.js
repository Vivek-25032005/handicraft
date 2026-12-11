import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Platform Super Admin Management Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Provides platform oversight, subscription lifecycle controls, and company
 * activation/suspension toggles for SaaS platform operators.
 */

const fnGetPlatformOverview = httpsCallable(functions, "getPlatformOverview");
const fnToggleCompanyStatus = httpsCallable(functions, "toggleCompanyStatus");
const fnUpdateSubscriptionPlan = httpsCallable(functions, "updateSubscriptionPlan");

export async function fetchPlatformOverview() {
  const res = await fnGetPlatformOverview({});
  return res.data;
}

export async function setCompanyStatus({ targetTenantId, newStatus, reason = "Administrative review" }) {
  const res = await fnToggleCompanyStatus({
    targetTenantId,
    newStatus,
    reason
  });
  return res.data;
}

export async function changeTenantSubscriptionPlan({ targetTenantId, newPlan }) {
  const res = await fnUpdateSubscriptionPlan({
    targetTenantId,
    newPlan
  });
  return res.data;
}
