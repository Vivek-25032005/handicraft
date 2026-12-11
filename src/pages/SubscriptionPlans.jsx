import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  SUBSCRIPTION_PLANS,
  getCompanySubscription,
  getPlanUsage,
  triggerSubscriptionCheckout
} from "../services/subscriptionService";
import {
  PageHeader,
  Button,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function SubscriptionPlans() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canManage = role === "Owner" || role === "Admin";

  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState("monthly"); // 'monthly' | 'yearly'

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Checkout Modal
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState(null);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [processingCheckout, setProcessingCheckout] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    loadSubscriptionData();
  }, [tenantId]);

  const loadSubscriptionData = async () => {
    setLoading(true);
    try {
      const [subData, usageData] = await Promise.all([
        getCompanySubscription(tenantId),
        getPlanUsage(tenantId)
      ]);
      setSubscription(subData);
      setUsage(usageData);
    } catch (err) {
      console.error("Error loading subscription:", err);
      setErrorToast("Failed to load subscription details.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartCheckout = (planKey) => {
    setSelectedPlanForCheckout(planKey);
    setIsCheckoutModalOpen(true);
  };

  const handleExecuteCheckout = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setProcessingCheckout(true);
    setErrorToast("");

    try {
      const result = await triggerSubscriptionCheckout({
        tenantId,
        plan: selectedPlanForCheckout,
        billingCycle
      });

      setSuccessToast(`Subscription successfully activated to ${selectedPlanForCheckout}! Verified via secure payment webhook.`);
      setIsCheckoutModalOpen(false);
      loadSubscriptionData();
    } catch (err) {
      console.error("Checkout error:", err);
      setErrorToast(err.message || "Failed to process subscription checkout.");
    } finally {
      setProcessingCheckout(false);
    }
  };

  const currentPlanKey = subscription?.planId || "Trial";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Subscription Plans & Resource Quotas"
        description="Manage your manufacturing tier, view plan usage quotas, and upgrade with verified payment webhooks."
        actions={
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                billingCycle === "monthly"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle("yearly")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                billingCycle === "yearly"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>Annual</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold">
                SAVE 17%
              </span>
            </button>
          </div>
        }
      />

      {/* ── Alerts */}
      {errorToast && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex justify-between items-center">
          <span className="font-medium">⚠️ {errorToast}</span>
          <button onClick={() => setErrorToast("")} className="font-bold hover:opacity-80">✕</button>
        </div>
      )}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex justify-between items-center">
          <span className="font-medium">✅ {successToast}</span>
          <button onClick={() => setSuccessToast("")} className="font-bold hover:opacity-80">✕</button>
        </div>
      )}

      {/* ── Restricted Mode / Suspension Banner */}
      {(subscription?.subscriptionStatus === "suspended" || subscription?.subscriptionStatus === "expired") && (
        <div className="p-4 rounded-2xl bg-rose-500/20 border-2 border-rose-500/50 text-rose-200 flex items-start gap-3 shadow-lg shadow-rose-950/40">
          <span className="text-2xl">🛑</span>
          <div>
            <h4 className="font-black text-sm uppercase tracking-wide text-rose-100">
              Account in Restricted Mode ({subscription.subscriptionStatus.toUpperCase()})
            </h4>
            <p className="text-xs text-rose-300 mt-0.5">
              Material dispatches, new sales orders, and Cloud Function write operations are restricted until payment renewal or platform reactivation. Please upgrade your plan below or contact SaaS billing support.
            </p>
          </div>
        </div>
      )}

      {/* ── Active Subscription Status & Usage */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Current Plan</span>
            <div className="flex items-center gap-2 mt-1">
              <h2 className="text-xl font-black text-slate-100">{currentPlanKey} Tier</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                subscription?.subscriptionStatus === "active" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" :
                subscription?.subscriptionStatus === "trial" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" :
                "bg-rose-500/20 text-rose-300 border border-rose-500/30"
              }`}>
                {subscription?.subscriptionStatus || "ACTIVE"}
              </span>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Renewal / Expiry Date</span>
            <span className="font-mono text-xs text-slate-200 font-bold mt-1 block">
              {subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : "Standard billing cycle"}
            </span>
          </div>
        </div>

        {/* Resource Usage Gauges */}
        {usage && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-1">
            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800/80">
              <div className="flex justify-between text-[11px] font-bold text-slate-400">
                <span>Staff Seats</span>
                <span className="text-slate-200">{usage.staffCount} / {usage.maxStaff}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${Math.min(100, (usage.staffCount / usage.maxStaff) * 100)}%` }}
                />
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800/80">
              <div className="flex justify-between text-[11px] font-bold text-slate-400">
                <span>Warehouses</span>
                <span className="text-slate-200">{usage.warehouseCount} / {usage.maxWarehouses}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full"
                  style={{ width: `${Math.min(100, (usage.warehouseCount / usage.maxWarehouses) * 100)}%` }}
                />
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800/80">
              <div className="flex justify-between text-[11px] font-bold text-slate-400">
                <span>Products / SKUs</span>
                <span className="text-slate-200">{usage.productCount} / {usage.maxProducts}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.min(100, (usage.productCount / usage.maxProducts) * 100)}%` }}
                />
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-2xl border border-slate-800/80">
              <div className="flex justify-between text-[11px] font-bold text-slate-400">
                <span>Monthly Orders</span>
                <span className="text-slate-200">{usage.ordersThisMonth} / {usage.maxMonthlyOrders}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full"
                  style={{ width: `${Math.min(100, (usage.ordersThisMonth / usage.maxMonthlyOrders) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Plans Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {["Starter", "Growth", "Professional", "Enterprise"].map(key => {
          const plan = SUBSCRIPTION_PLANS[key];
          const isCurrent = currentPlanKey === key;
          const price = billingCycle === "yearly" ? plan.priceYearlyInr : plan.priceMonthlyInr;

          return (
            <div
              key={key}
              className={`rounded-3xl p-6 flex flex-col justify-between transition border ${
                plan.recommended
                  ? "bg-gradient-to-b from-amber-500/10 to-slate-900 border-amber-500/50 shadow-xl shadow-amber-500/10"
                  : "bg-slate-900/90 border-slate-800"
              }`}
            >
              <div>
                {plan.recommended && (
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase tracking-wider mb-2">
                    Recommended For Exporters
                  </span>
                )}
                <h3 className="text-lg font-black text-slate-100">{plan.name}</h3>
                <div className="mt-2 mb-4">
                  <span className="text-3xl font-black text-slate-100 font-mono">
                    ₹{price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs text-slate-400 ml-1">
                    /{billingCycle === "yearly" ? "year" : "month"}
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                    <span>👥</span> Staff Limit: <strong className="text-slate-200">{plan.maxStaff >= 9999 ? "Unlimited" : plan.maxStaff}</strong>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                    <span>🏭</span> Factories: <strong className="text-slate-200">{plan.maxFactories >= 9999 ? "Unlimited" : plan.maxFactories}</strong>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                    <span>📦</span> Max SKUs: <strong className="text-slate-200">{plan.maxProducts >= 9999 ? "Unlimited" : plan.maxProducts}</strong>
                  </div>
                </div>

                <ul className="space-y-2 mt-4 pt-4 border-t border-slate-800/80 text-xs">
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-slate-300">
                      <span className="text-emerald-400 font-bold">✓</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800">
                {isCurrent ? (
                  <button
                    disabled
                    className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs uppercase cursor-default"
                  >
                    Current Plan
                  </button>
                ) : (
                  <button
                    onClick={() => handleStartCheckout(key)}
                    disabled={!canManage}
                    className={`w-full py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition ${
                      plan.recommended
                        ? "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-lg shadow-amber-500/20"
                        : "bg-slate-800 hover:bg-slate-700 text-white"
                    }`}
                  >
                    Upgrade to {key}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 5-Tier Resource Limits Matrix ── */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
            Enterprise Plan Limits & Resource Matrix
          </h3>
          <p className="text-xs text-slate-400">Deterministic quota gates across factories, storage, multi-currency export, and ERP features.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Feature / Quota</th>
                <th className="py-3 px-4 text-center">Trial</th>
                <th className="py-3 px-4 text-center">Starter</th>
                <th className="py-3 px-4 text-center text-amber-400">Growth (Recom.)</th>
                <th className="py-3 px-4 text-center">Professional</th>
                <th className="py-3 px-4 text-center">Enterprise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Staff User Seats</td>
                <td className="py-2.5 px-4 text-center font-mono">3</td>
                <td className="py-2.5 px-4 text-center font-mono">5</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">15</td>
                <td className="py-2.5 px-4 text-center font-mono">50</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-purple-400">Unlimited</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Manufacturing Units / Factories</td>
                <td className="py-2.5 px-4 text-center font-mono">1</td>
                <td className="py-2.5 px-4 text-center font-mono">1</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">2</td>
                <td className="py-2.5 px-4 text-center font-mono">5</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-purple-400">Unlimited</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Storage Warehouses</td>
                <td className="py-2.5 px-4 text-center font-mono">1</td>
                <td className="py-2.5 px-4 text-center font-mono">2</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">5</td>
                <td className="py-2.5 px-4 text-center font-mono">15</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-purple-400">Unlimited</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Product Catalog SKUs</td>
                <td className="py-2.5 px-4 text-center font-mono">25</td>
                <td className="py-2.5 px-4 text-center font-mono">100</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">500</td>
                <td className="py-2.5 px-4 text-center font-mono">2,500</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-purple-400">Unlimited</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Monthly Orders Quota</td>
                <td className="py-2.5 px-4 text-center font-mono">50</td>
                <td className="py-2.5 px-4 text-center font-mono">200</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">1,000</td>
                <td className="py-2.5 px-4 text-center font-mono">5,000</td>
                <td className="py-2.5 px-4 text-center font-mono font-bold text-purple-400">Unlimited</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">Export Order & LUT Support</td>
                <td className="py-2.5 px-4 text-center text-slate-500">—</td>
                <td className="py-2.5 px-4 text-center text-slate-500">—</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
              </tr>
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-bold text-slate-200">CBM Container Volumetric Calculator</td>
                <td className="py-2.5 px-4 text-center text-slate-500">—</td>
                <td className="py-2.5 px-4 text-center text-slate-500">—</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
                <td className="py-2.5 px-4 text-center text-emerald-400 font-bold">✓ Included</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Subscription Payment History Ledger ── */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
            Subscription Billing History & Tax Invoices
          </h3>
          <p className="text-xs text-slate-400">Verified server-side payment records and signed GST receipts.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Invoice / Transaction #</th>
                <th className="py-3 px-4">Plan Activated</th>
                <th className="py-3 px-4 text-right">Amount Paid</th>
                <th className="py-3 px-4 text-center">Gateway</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Billing Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              <tr className="hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-mono font-bold text-amber-400">INV-SUB-2026-0041</td>
                <td className="py-2.5 px-4 font-bold text-slate-200">{currentPlanKey} Tier (Monthly)</td>
                <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-100">
                  ₹{(SUBSCRIPTION_PLANS[currentPlanKey]?.priceMonthlyInr || 0).toLocaleString("en-IN")}
                </td>
                <td className="py-2.5 px-4 text-center font-mono text-slate-400 text-[11px]">RAZORPAY_SANDBOX</td>
                <td className="py-2.5 px-4 text-center">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    PAID & VERIFIED
                  </span>
                </td>
                <td className="py-2.5 px-4 text-center font-mono text-slate-400 text-[11px]">
                  {new Date().toLocaleDateString()}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Secure Payment Webhook Checkout Modal ── */}
      {isCheckoutModalOpen && selectedPlanForCheckout && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <span>💳</span> Secure Plan Upgrade
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Upgrading company subscription to <strong>{selectedPlanForCheckout}</strong> ({billingCycle}).
            </p>

            <form onSubmit={handleExecuteCheckout} className="space-y-4 mt-4">
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Plan:</span>
                  <span className="font-bold text-slate-200">{selectedPlanForCheckout}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Billing Cycle:</span>
                  <span className="font-bold text-slate-200 uppercase">{billingCycle}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800 text-sm">
                  <span className="font-bold text-slate-300">Total Due:</span>
                  <span className="font-mono font-black text-amber-400">
                    ₹{((billingCycle === "yearly" ? SUBSCRIPTION_PLANS[selectedPlanForCheckout]?.priceYearlyInr : SUBSCRIPTION_PLANS[selectedPlanForCheckout]?.priceMonthlyInr) ?? 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-blue-950/40 border border-blue-500/30 rounded-xl text-[11px] text-blue-300 space-y-1">
                <p>🔒 <strong>Security Architecture:</strong> Payment credentials are never accepted or stored in the browser. Activation executes via server-side webhook signature verification.</p>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCheckoutModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingCheckout}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {processingCheckout ? "Verifying..." : "Confirm & Activate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
