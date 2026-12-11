import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getQualityInspections,
  submitQualityInspection,
  DEFECT_CATEGORIES,
  INSPECTION_STAGES
} from "../services/qcService";
import { getProductionOrders } from "../services/productionService";
import { PageHeader, StatCard, Button, StatusBadge, EmptyState, LoadingSkeleton } from "../components/ui";

export default function QualityControl() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canInspect = ["Owner", "Admin", "Manager", "Production"].includes(role);

  const [loading, setLoading] = useState(true);
  const [inspections, setInspections] = useState([]);
  const [orders, setOrders] = useState([]);

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Submit Inspection Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [inspectionForm, setInspectionForm] = useState({
    orderId: "",
    inspectionStage: "Artisan Hand Carving QC",
    inspectedQuantity: 10,
    acceptedQuantity: 9,
    rejectedQuantity: 0,
    reworkQuantity: 1,
    defectType: "Hand Carving Asymmetry",
    notes: ""
  });

  useEffect(() => {
    if (!tenantId) return;
    loadQCData();
  }, [tenantId]);

  const loadQCData = async () => {
    setLoading(true);
    try {
      const [qcData, ordData] = await Promise.all([
        getQualityInspections(tenantId),
        getProductionOrders(tenantId)
      ]);

      setInspections(qcData);
      setOrders(ordData);
    } catch (err) {
      console.error("Error loading QC data:", err);
      setErrorToast("Failed to load quality control records.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitInspection = async (e) => {
    e.preventDefault();
    if (!canInspect) return;
    setSubmitting(true);
    setErrorToast("");

    try {
      const inspected = Number(inspectionForm.inspectedQuantity);
      const accepted = Number(inspectionForm.acceptedQuantity);
      const rejected = Number(inspectionForm.rejectedQuantity);
      const rework = Number(inspectionForm.reworkQuantity);

      if (accepted + rejected + rework !== inspected) {
        throw new Error(
          `Reconciliation mismatch: Accepted (${accepted}) + Rejected (${rejected}) + Rework (${rework}) must equal Inspected (${inspected}).`
        );
      }

      const result = await submitQualityInspection({
        orderId: inspectionForm.orderId,
        inspectionStage: inspectionForm.inspectionStage,
        inspectedQuantity: inspected,
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        reworkQuantity: rework,
        defectType: inspectionForm.defectType,
        notes: inspectionForm.notes
      });

      setSuccessToast(
        `QC gate inspection posted. Order status updated to: ${result.status ?? result.orderStatus ?? "UPDATED"}.`
      );
      setIsModalOpen(false);
      loadQCData();
    } catch (err) {
      console.error("Error submitting inspection:", err);
      setErrorToast(err.message || "Failed to submit quality inspection.");
    } finally {
      setSubmitting(false);
    }
  };

  // Aggregated Stats
  const totalInspected = inspections.reduce((s, i) => s + (i.inspectedQuantity || 0), 0);
  const totalAccepted = inspections.reduce((s, i) => s + (i.acceptedQuantity || 0), 0);
  const totalRejected = inspections.reduce((s, i) => s + (i.rejectedQuantity || 0), 0);
  const totalRework = inspections.reduce((s, i) => s + (i.reworkQuantity || 0), 0);
  const passRate = totalInspected > 0 ? ((totalAccepted / totalInspected) * 100).toFixed(1) : 100;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Manufacturing"
        title="Quality Control (QC) Gate & Inspection"
        subtitle="Checkpoints, defect categorization, rework assignments and sellable stock gating"
        primaryAction={
          canInspect ? {
            label: "Log QC Inspection",
            variant: "primary",
            size: "sm",
            icon: <span>+</span>,
            onClick: () => setIsModalOpen(true)
          } : null
        }
      />

      {/* ── Alerts */}
      {errorToast && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex justify-between items-center">
          <span>⚠️ {errorToast}</span>
          <button onClick={() => setErrorToast("")} className="font-bold hover:text-rose-700">✕</button>
        </div>
      )}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex justify-between items-center">
          <span>✅ {successToast}</span>
          <button onClick={() => setSuccessToast("")} className="font-bold hover:text-emerald-700">✕</button>
        </div>
      )}

      {/* ── KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Inspected"
          value={totalInspected}
          subtitle="Across all manufacturing stages"
          color="blue"
          icon="🛡️"
        />

        <StatCard
          title="QC Pass Rate"
          value={`${passRate}%`}
          subtitle={`${totalAccepted} units approved`}
          color="emerald"
          icon="✓"
        />

        <StatCard
          title="Rework Units"
          value={totalRework}
          subtitle="Returned for artisanal repair"
          color="amber"
          icon="⚡"
        />

        <StatCard
          title="Scrap / Rejections"
          value={totalRejected}
          subtitle="Irrecoverable material waste"
          color="rose"
          icon="✕"
        />
      </div>

      {/* ── Inspections Table */}
      <div className="rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSkeleton type="table" rows={6} />
        ) : inspections.length === 0 ? (
          <EmptyState
            icon="🛡️"
            title="No QC inspections on file"
            description="Log checkpoint inspections to gate finished goods inventory."
            actionLabel={canInspect ? "Log First Inspection" : null}
            onAction={canInspect ? () => setIsModalOpen(true) : null}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Stage Checkpoint</th>
                  <th className="py-3 px-4">Inspected</th>
                  <th className="py-3 px-4">Accepted</th>
                  <th className="py-3 px-4">Rework / Rejected</th>
                  <th className="py-3 px-4">Defect Classification</th>
                  <th className="py-3 px-4">Inspector</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {inspections.map((qc) => (
                  <tr key={qc.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-mono font-bold text-orange-400">
                      #{qc.orderNumber || qc.orderId.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-200">
                      {qc.inspectionStage}
                    </td>
                    <td className="py-3 px-4 text-slate-200 font-bold">
                      {qc.inspectedQuantity}
                    </td>
                    <td className="py-3 px-4 text-emerald-400 font-bold">
                      {qc.acceptedQuantity}
                    </td>
                    <td className="py-3 px-4">
                      {qc.reworkQuantity > 0 && (
                        <span className="text-amber-400 font-bold block">{qc.reworkQuantity} rework</span>
                      )}
                      {qc.rejectedQuantity > 0 && (
                        <span className="text-rose-400 font-bold block">{qc.rejectedQuantity} rejected</span>
                      )}
                      {qc.reworkQuantity === 0 && qc.rejectedQuantity === 0 && (
                        <span className="text-slate-500">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        qc.defectType === "None / Fully Compliant"
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}>
                        {qc.defectType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {qc.inspectorName || "Inspector"}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[10px]">
                      {new Date(qc.timestamp).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal: Submit QC Inspection */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🛡️</span> Log Quality Control Inspection
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitInspection} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Production Run *</label>
                <select
                  required
                  value={inspectionForm.orderId}
                  onChange={(e) => setInspectionForm({ ...inspectionForm, orderId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">Select production order...</option>
                  {orders.map(o => (
                    <option key={o.id} value={o.id}>
                      #{o.orderNumber} - {o.productName} ({o.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Inspection Checkpoint Stage *</label>
                <select
                  value={inspectionForm.inspectionStage}
                  onChange={(e) => setInspectionForm({ ...inspectionForm, inspectionStage: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  {INSPECTION_STAGES.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Inspected *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={inspectionForm.inspectedQuantity}
                    onChange={(e) => setInspectionForm({ ...inspectionForm, inspectedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Accepted *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={inspectionForm.acceptedQuantity}
                    onChange={(e) => setInspectionForm({ ...inspectionForm, acceptedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-bold text-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rework</label>
                  <input
                    type="number"
                    min="0"
                    value={inspectionForm.reworkQuantity}
                    onChange={(e) => setInspectionForm({ ...inspectionForm, reworkQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-bold text-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rejected</label>
                  <input
                    type="number"
                    min="0"
                    value={inspectionForm.rejectedQuantity}
                    onChange={(e) => setInspectionForm({ ...inspectionForm, rejectedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-bold text-rose-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Defect Taxonomy Classification</label>
                <select
                  value={inspectionForm.defectType}
                  onChange={(e) => setInspectionForm({ ...inspectionForm, defectType: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  {DEFECT_CATEGORIES.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">QC Inspector Observations</label>
                <textarea
                  rows={2}
                  value={inspectionForm.notes}
                  onChange={(e) => setInspectionForm({ ...inspectionForm, notes: e.target.value })}
                  placeholder="Timber moisture reading, joinery bevel check notes..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {submitting ? "Evaluating..." : "Submit QC Gate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
