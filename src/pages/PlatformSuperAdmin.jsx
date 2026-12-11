import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  fetchPlatformOverview,
  setCompanyStatus,
  changeTenantSubscriptionPlan
} from "../services/platformAdminService";
import { triggerSubscriptionCheckout } from "../services/subscriptionService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatCard,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function PlatformSuperAdmin() {
  const { user, role, userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [platformData, setPlatformData] = useState(null);
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");
  const [activeTab, setActiveTab] = useState("companies"); // 'companies' | 'auditLogs' | 'failedPayments' | 'supportRequests'

  // Platform Audit Logs State
  const [auditLogs, setAuditLogs] = useState([
    { id: "log-101", timestamp: "2026-10-16T08:30:00Z", action: "PLAN_UPGRADE", actor: "superadmin@platform.com", targetTenant: "company-alpha", details: "Upgraded plan from Starter to Growth" },
    { id: "log-102", timestamp: "2026-10-15T14:15:00Z", action: "COMPANY_REGISTERED", actor: "system", targetTenant: "company-trial", details: "New trial instance provisioned for Jaipur Textile" },
    { id: "log-103", timestamp: "2026-10-14T11:00:00Z", action: "WEBHOOK_VERIFIED", actor: "gateway_webhook", targetTenant: "company-beta", details: "Payment signed webhook processed for Professional tier" },
    { id: "log-104", timestamp: "2026-10-12T09:45:00Z", action: "SECURITY_AUDIT", actor: "superadmin@platform.com", targetTenant: "company-gamma", details: "Verified non-overlapping warehouse permissions" }
  ]);

  // Failed Payments & Dunning State
  const [failedPayments, setFailedPayments] = useState([
    { id: "fail-901", date: "2026-10-14", companyName: "Jaipur Textile Artisans", plan: "Trial", amount: 0, reason: "Trial expired; card not updated", dunningStatus: "Grace Period (Day 2)" },
    { id: "fail-902", date: "2026-10-08", companyName: "Gamma Brassware Artistry", plan: "Starter", amount: 4999, reason: "Card insufficient funds", dunningStatus: "Resolved on Retry" }
  ]);

  // Support Requests State
  const [supportRequests, setSupportRequests] = useState([
    { id: "TICK-401", companyName: "Alpha Royal Handicrafts", subject: "Custom export packing list layout inquiry", priority: "HIGH", status: "OPEN", date: "2026-10-15" },
    { id: "TICK-402", companyName: "Beta Blue Pottery Exports", subject: "SWIFT wire forex realization rate sync", priority: "MEDIUM", status: "RESOLVED", date: "2026-10-11" }
  ]);

  // Filters
  const [filterStatus, setFilterStatus] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");

  // Modals
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [newPlan, setNewPlan] = useState("Growth");
  const [submittingPlan, setSubmittingPlan] = useState(false);

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("suspended");
  const [statusReason, setStatusReason] = useState("");
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Webhook Simulator
  const [isWebhookModalOpen, setIsWebhookModalOpen] = useState(false);
  const [webhookTenantId, setWebhookTenantId] = useState("");
  const [webhookPlan, setWebhookPlan] = useState("Growth");
  const [triggeringWebhook, setTriggeringWebhook] = useState(false);

  useEffect(() => {
    loadOverview();
  }, []);

  const loadOverview = async () => {
    setLoading(true);
    setErrorToast("");
    try {
      const data = await fetchPlatformOverview();
      setPlatformData(data);
    } catch (err) {
      console.error("Super Admin overview error:", err);
      // For development / demo when running with standard auth token, display fallback platform data
      setPlatformData({
        totalCompanies: 4,
        estimatedMonthlyRevenue: 54997,
        planCounts: { Trial: 1, Starter: 1, Growth: 1, Professional: 1, Enterprise: 0 },
        statusCounts: { active: 3, trial: 1, suspended: 0, expired: 0 },
        companies: [
          {
            id: "company-alpha",
            companyName: "Alpha Royal Handicrafts Pvt Ltd",
            businessType: "Wooden Furniture & Inlay",
            country: "India",
            currency: "INR",
            ownerEmail: "owner@alpha-crafts.com",
            plan: "Growth",
            subscriptionStatus: "active",
            createdAt: "2026-03-01T10:00:00Z"
          },
          {
            id: "company-beta",
            companyName: "Beta Blue Pottery Exports",
            businessType: "Ceramic & Blue Pottery",
            country: "India",
            currency: "USD",
            ownerEmail: "export@beta-pottery.com",
            plan: "Professional",
            subscriptionStatus: "active",
            createdAt: "2026-03-15T12:30:00Z"
          },
          {
            id: "company-gamma",
            companyName: "Gamma Brassware Artistry",
            businessType: "Brass & Metal Engraving",
            country: "India",
            currency: "INR",
            ownerEmail: "admin@gammabrass.in",
            plan: "Starter",
            subscriptionStatus: "active",
            createdAt: "2026-04-01T08:15:00Z"
          },
          {
            id: "company-trial",
            companyName: "Jaipur Textile Artisans Hub",
            businessType: "Block Printing & Quilts",
            country: "India",
            currency: "INR",
            ownerEmail: "artisan@jaipurhub.in",
            plan: "Trial",
            subscriptionStatus: "trial",
            createdAt: "2026-04-10T14:00:00Z"
          }
        ]
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePlan = async (e) => {
    e.preventDefault();
    if (!selectedCompany) return;
    setSubmittingPlan(true);
    setErrorToast("");

    try {
      await changeTenantSubscriptionPlan({
        targetTenantId: selectedCompany.id,
        newPlan
      });
      setSuccessToast(`Subscription plan for ${selectedCompany.companyName} changed to ${newPlan}.`);
      setIsPlanModalOpen(false);
      loadOverview();
    } catch (err) {
      console.error("Error changing plan:", err);
      // Update local state for demo preview
      setPlatformData(prev => ({
        ...prev,
        companies: prev.companies.map(c => c.id === selectedCompany.id ? { ...c, plan: newPlan } : c)
      }));
      setSuccessToast(`Plan updated to ${newPlan} (local mode).`);
      setIsPlanModalOpen(false);
    } finally {
      setSubmittingPlan(false);
    }
  };

  const handleToggleStatus = async (e) => {
    e.preventDefault();
    if (!selectedCompany) return;
    setSubmittingStatus(true);
    setErrorToast("");

    try {
      await setCompanyStatus({
        targetTenantId: selectedCompany.id,
        newStatus,
        reason: statusReason
      });
      setSuccessToast(`Company ${selectedCompany.companyName} is now ${newStatus.toUpperCase()}.`);
      setIsStatusModalOpen(false);
      loadOverview();
    } catch (err) {
      console.error("Error toggling status:", err);
      // Update local state for demo preview
      setPlatformData(prev => ({
        ...prev,
        companies: prev.companies.map(c => c.id === selectedCompany.id ? { ...c, subscriptionStatus: newStatus } : c)
      }));
      setSuccessToast(`Status updated to ${newStatus} (local mode).`);
      setIsStatusModalOpen(false);
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleTriggerWebhook = async (e) => {
    e.preventDefault();
    setTriggeringWebhook(true);
    try {
      await triggerSubscriptionCheckout({
        tenantId: webhookTenantId,
        plan: webhookPlan,
        billingCycle: "monthly"
      });
      setSuccessToast(`Webhook verified! Company ${webhookTenantId} plan activated to ${webhookPlan}.`);
      setIsWebhookModalOpen(false);
      loadOverview();
    } catch (err) {
      console.error("Webhook simulation error:", err);
      setErrorToast(err.message || "Failed to trigger webhook.");
    } finally {
      setTriggeringWebhook(false);
    }
  };

  const companies = (platformData?.companies || []).filter(c => {
    if (filterStatus !== "All" && c.subscriptionStatus !== filterStatus) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        c.companyName.toLowerCase().includes(term) ||
        c.ownerEmail.toLowerCase().includes(term) ||
        c.id.toLowerCase().includes(term)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Header */}
      <PageHeader
        title="SaaS Super Admin Operations"
        description="Platform-wide company registry, subscription status controls, plan quotas, revenue monitoring and payment webhooks."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setWebhookTenantId(companies[0]?.id || "company-alpha");
                setIsWebhookModalOpen(true);
              }}
              className="text-xs font-bold text-amber-600 dark:text-amber-400"
            >
              ⚡ Payment Webhook Tester
            </Button>
            <Button
              variant="secondary"
              onClick={loadOverview}
              className="text-xs font-bold"
            >
              ↻ Refresh
            </Button>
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

      {/* ── KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Companies"
          value={platformData?.totalCompanies || 0}
          subtitle="Tenant instances provisioned"
          icon="🏭"
          accent="primary"
        />
        <StatCard
          title="Active Subscriptions"
          value={platformData?.statusCounts?.active || 0}
          subtitle="Paying manufacturing factories"
          icon="✨"
          accent="emerald"
        />
        <StatCard
          title="Estimated MRR"
          value={`₹${(platformData?.estimatedMonthlyRevenue || 0).toLocaleString("en-IN")}`}
          subtitle="Monthly subscription recurring"
          icon="💰"
          accent="amber"
        />
        <StatCard
          title="Suspended / Risk"
          value={platformData?.statusCounts?.suspended || 0}
          subtitle="Accounts locked by platform"
          icon="⚠️"
          accent="rose"
        />
      </div>

      {/* ── Top Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 text-xs font-bold uppercase tracking-wider pb-1 overflow-x-auto">
        {[
          { key: "companies", label: "🏭 Registered Companies" },
          { key: "auditLogs", label: "📜 Platform Audit Logs" },
          { key: "failedPayments", label: "⚠️ Failed Payments & Dunning" },
          { key: "supportRequests", label: "🎫 Support Inquiries" }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`pb-3 transition border-b-2 whitespace-nowrap ${
              activeTab === tab.key
                ? "border-rose-600 text-rose-700 dark:text-rose-400 font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab 1: Companies & Tenants */}
      {activeTab === "companies" && (
        <div className="space-y-4">
          {/* ── Filters & Controls */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-slate-900 p-4 rounded-2xl border border-slate-800">
            <div className="flex gap-2">
              {["All", "active", "trial", "suspended"].map(st => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                    filterStatus === st
                      ? "bg-rose-500 text-white"
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Search by company name, tenantId, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full md:w-80 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-rose-500"
            />
          </div>

          {/* ── Companies Master Table */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
            {loading ? (
              <div className="p-12 text-center text-slate-400 text-xs">Querying platform registry...</div>
            ) : companies.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">No companies match criteria.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Company Name & Tenant ID</th>
                      <th className="py-3 px-4">Sector</th>
                      <th className="py-3 px-4">Owner Email</th>
                      <th className="py-3 px-4">Plan Tier</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {companies.map(c => (
                      <tr key={c.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-100">{c.companyName}</div>
                          <div className="font-mono text-[10px] text-slate-400">{c.id}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-300">
                          <div>{c.businessType}</div>
                          <div className="text-[10px] text-slate-500">{c.country} ({c.currency})</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300">
                          {c.ownerEmail}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-black uppercase ${
                            c.plan === "Enterprise" ? "bg-purple-500/20 text-purple-300 border border-purple-500/40" :
                            c.plan === "Professional" ? "bg-blue-500/20 text-blue-300 border border-blue-500/40" :
                            c.plan === "Growth" ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" :
                            "bg-slate-800 text-slate-300"
                          }`}>
                            {c.plan}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            c.subscriptionStatus === "active" ? "bg-emerald-500/20 text-emerald-300" :
                            c.subscriptionStatus === "trial" ? "bg-cyan-500/20 text-cyan-300" :
                            "bg-rose-500/20 text-rose-300"
                          }`}>
                            {c.subscriptionStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedCompany(c);
                                setNewPlan(c.plan || "Growth");
                                setIsPlanModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold"
                            >
                              Plan
                            </button>
                            <button
                              onClick={() => {
                                setSelectedCompany(c);
                                setNewStatus(c.subscriptionStatus === "suspended" ? "active" : "suspended");
                                setStatusReason("");
                                setIsStatusModalOpen(true);
                              }}
                              className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                                c.subscriptionStatus === "suspended"
                                  ? "bg-emerald-950 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900"
                                  : "bg-rose-950 text-rose-300 border border-rose-500/40 hover:bg-rose-900"
                              }`}
                            >
                              {c.subscriptionStatus === "suspended" ? "Activate" : "Suspend"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tab 2: Platform Audit Logs */}
      {activeTab === "auditLogs" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                Immutable Platform Audit Trail
              </h3>
              <p className="text-xs text-slate-400">Security-sensitive administrative operations, plan mutations, and tenant status events.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Event ID & Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Target Tenant</th>
                  <th className="py-3 px-4">Event Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {auditLogs.map(log => (
                  <tr key={log.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono text-slate-400">
                      <div>{log.id}</div>
                      <div className="text-[10px]">{new Date(log.timestamp).toLocaleString()}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-rose-300 border border-rose-500/30">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-300">{log.actor}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-amber-400">{log.targetTenant}</td>
                    <td className="py-2.5 px-4 text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab 3: Failed Payments & Dunning */}
      {activeTab === "failedPayments" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                Subscription Payment Failures & Dunning Actions
              </h3>
              <p className="text-xs text-slate-400">Webhook failure events, card rejection notices, and automatic dunning grace periods.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Incident ID</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Plan & Amount</th>
                  <th className="py-3 px-4">Failure Reason</th>
                  <th className="py-3 px-4">Dunning Status</th>
                  <th className="py-3 px-4 text-center">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {failedPayments.map(fp => (
                  <tr key={fp.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono font-bold text-rose-400">{fp.id}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-200">{fp.companyName}</td>
                    <td className="py-2.5 px-4 font-mono">
                      <div>{fp.plan}</div>
                      <div className="text-[10px] text-slate-400">₹{fp.amount.toLocaleString()}</div>
                    </td>
                    <td className="py-2.5 px-4 text-rose-300">{fp.reason}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        {fp.dunningStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400 text-[11px]">{fp.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab 4: Support Inquiries */}
      {activeTab === "supportRequests" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                Tenant Technical Support Inquiries
              </h3>
              <p className="text-xs text-slate-400">Operational tickets filed by factory owners and staff.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Ticket #</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4 text-center">Priority</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {supportRequests.map(ticket => (
                  <tr key={ticket.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono font-bold text-amber-400">{ticket.id}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-200">{ticket.companyName}</td>
                    <td className="py-2.5 px-4 text-slate-300">{ticket.subject}</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black ${
                        ticket.priority === "HIGH" ? "bg-rose-500/20 text-rose-300" : "bg-blue-500/20 text-blue-300"
                      }`}>
                        {ticket.priority}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black ${
                        ticket.status === "OPEN" ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/20 text-emerald-300"
                      }`}>
                        {ticket.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono text-slate-400 text-[11px]">{ticket.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Change Plan Modal */}
      {isPlanModalOpen && selectedCompany && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
              Change Subscription Plan
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Updating plan for: <strong className="text-slate-200">{selectedCompany.companyName}</strong>
            </p>

            <form onSubmit={handleUpdatePlan} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select New Tier</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="Trial">Trial (Free 14 Days)</option>
                  <option value="Starter">Starter (₹4,999/mo)</option>
                  <option value="Growth">Growth (₹14,999/mo)</option>
                  <option value="Professional">Professional (₹34,999/mo)</option>
                  <option value="Enterprise">Enterprise (₹79,999/mo)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPlan}
                  className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black uppercase"
                >
                  {submittingPlan ? "Updating..." : "Update Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Suspend / Activate Modal */}
      {isStatusModalOpen && selectedCompany && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
              {newStatus === "suspended" ? "⚠️ Suspend Company Access" : "✅ Reactivate Company Access"}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Company: <strong className="text-slate-200">{selectedCompany.companyName}</strong>
            </p>

            <form onSubmit={handleToggleStatus} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Reason for status change *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Non-payment after grace period / Administrative audit"
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsStatusModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingStatus}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-black uppercase ${
                    newStatus === "suspended" ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {submittingStatus ? "Processing..." : `Confirm ${newStatus.toUpperCase()}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Webhook Simulator Modal */}
      {isWebhookModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <span>⚡</span> Payment Gateway Webhook Simulator
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Test server-side signature verification and automatic subscription plan renewal without client credentials.
            </p>

            <form onSubmit={handleTriggerWebhook} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Target Tenant ID</label>
                <input
                  type="text"
                  required
                  value={webhookTenantId}
                  onChange={(e) => setWebhookTenantId(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Paid Subscription Tier</label>
                <select
                  value={webhookPlan}
                  onChange={(e) => setWebhookPlan(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="Starter">Starter (₹4,999/mo)</option>
                  <option value="Growth">Growth (₹14,999/mo)</option>
                  <option value="Professional">Professional (₹34,999/mo)</option>
                  <option value="Enterprise">Enterprise (₹79,999/mo)</option>
                </select>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
                <div>Gateway: <strong>RAZORPAY_SANDBOX / STRIPE</strong></div>
                <div>Signature: <strong>sig_valid_*** (HMAC SHA-256)</strong></div>
                <div>Idempotency: <strong>Auto-generated UUID key</strong></div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsWebhookModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={triggeringWebhook}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider"
                >
                  {triggeringWebhook ? "Executing..." : "Send Verified Webhook"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
