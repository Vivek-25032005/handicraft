import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getProductionOrders, getProductionTasks, DEFAULT_PRODUCTION_STAGES } from "../services/productionService";
import { getArtisans } from "../services/artisanService";
import { getJobWorkOrders } from "../services/jobWorkService";
import { getQualityInspections } from "../services/qcService";
import { getProductionCostReports, getFinishedGoodsBalances } from "../services/costingService";

export default function ProductionDashboard() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [artisans, setArtisans] = useState([]);
  const [jobWorkOrders, setJobWorkOrders] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [costReports, setCostReports] = useState([]);
  const [fgBalances, setFgBalances] = useState([]);

  useEffect(() => {
    if (!tenantId) return;
    loadDashboardData();
  }, [tenantId]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [
        ordersData,
        tasksData,
        artisansData,
        jwData,
        qcData,
        costData,
        fgData
      ] = await Promise.all([
        getProductionOrders(tenantId),
        getProductionTasks(tenantId),
        getArtisans(tenantId),
        getJobWorkOrders(tenantId),
        getQualityInspections(tenantId),
        getProductionCostReports(tenantId),
        getFinishedGoodsBalances(tenantId)
      ]);

      setOrders(ordersData);
      setTasks(tasksData);
      setArtisans(artisansData);
      setJobWorkOrders(jwData);
      setInspections(qcData);
      setCostReports(costData);
      setFgBalances(fgData);
    } catch (err) {
      console.error("Error loading production dashboard metrics:", err);
    } finally {
      setLoading(false);
    }
  };

  // Aggregated KPIs
  const totalOrders = orders.length;
  const activeOrders = orders.filter(o => ["RELEASED", "IN_PROGRESS", "QC_PENDING"].includes(o.status)).length;
  const plannedOrders = orders.filter(o => ["DRAFT", "PLANNED"].includes(o.status)).length;
  const completedOrders = orders.filter(o => o.status === "COMPLETED").length;
  const totalArtisans = artisans.length;
  const activeJobWorks = jobWorkOrders.filter(j => j.status === "ISSUED" || j.status === "PARTIALLY_RECEIVED").length;
  const totalFinishedGoodsUnits = fgBalances.reduce((sum, b) => sum + (b.quantityOnHand || 0), 0);
  const totalManufacturingSpend = costReports.reduce((sum, c) => sum + (c.actualCosts?.totalActualCost || 0), 0);

  // Recent 5 Active Orders
  const recentOrders = [...orders]
    .filter(o => o.status !== "COMPLETED" && o.status !== "CANCELLED")
    .slice(0, 5);

  const getStatusBadge = (status) => {
    switch (status) {
      case "COMPLETED":
        return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "QC_APPROVED":
        return "bg-teal-500/20 text-teal-400 border-teal-500/30";
      case "QC_PENDING":
        return "bg-orange-500/20 text-orange-400 border-orange-500/30";
      case "IN_PROGRESS":
        return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "RELEASED":
        return "bg-purple-500/20 text-purple-400 border-purple-500/30";
      case "PLANNED":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "ON_HOLD":
        return "bg-rose-500/20 text-rose-400 border-rose-500/30";
      default:
        return "bg-slate-500/20 text-slate-400 border-slate-500/30";
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* ── Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-orange-500/10 text-orange-500 text-xl font-bold border border-orange-500/20">
              ⚡
            </span>
            <div>
              <h1 className="text-2xl font-black text-white tracking-tight">
                Manufacturing Command Hub
              </h1>
              <p className="text-xs text-slate-400">
                End-to-end handicraft production lifecycle, artisan throughput & shop floor metrics
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadDashboardData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-2 border border-slate-700"
          >
            <span>🔄</span> Refresh Telemetry
          </button>
          <Link
            to="/production-orders"
            className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black tracking-wide uppercase shadow-lg shadow-orange-500/20 transition flex items-center gap-1.5"
          >
            <span>+</span> New Production Order
          </Link>
        </div>
      </div>

      {/* ── Key Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider mb-2">
            <span>Active Orders</span>
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">🏭</span>
          </div>
          <div className="text-3xl font-black text-white">{loading ? "..." : activeOrders}</div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="text-blue-400 font-bold">{plannedOrders} Planned</span> •
            <span className="text-emerald-400 font-bold">{completedOrders} Completed</span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider mb-2">
            <span>Artisan Workforce</span>
            <span className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">🔨</span>
          </div>
          <div className="text-3xl font-black text-white">{loading ? "..." : totalArtisans}</div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="text-cyan-400 font-bold">{tasks.filter(t => t.status === "IN_PROGRESS").length} Active Tasks</span> on shop floor
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider mb-2">
            <span>Job Work Subcontracts</span>
            <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">🚚</span>
          </div>
          <div className="text-3xl font-black text-white">{loading ? "..." : activeJobWorks}</div>
          <div className="mt-2 text-[11px] text-slate-400">
            External processes in transit / processing
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-sm hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider mb-2">
            <span>Finished Goods In Stock</span>
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">📦</span>
          </div>
          <div className="text-3xl font-black text-white">{loading ? "..." : totalFinishedGoodsUnits}</div>
          <div className="mt-2 text-[11px] text-slate-400">
            Manufactured and QC-passed ready units
          </div>
        </div>
      </div>

      {/* ── 9 Stages of Handicraft Manufacturing Flow Visualization */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
              <span>🪵</span> Standard Handicraft Manufacturing Pipeline
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Live WIP stages across Timber Kiln, Hand Carving, Polishing & Export Packing
            </p>
          </div>
          <Link
            to="/shop-floor"
            className="text-xs text-orange-400 hover:text-orange-300 font-bold flex items-center gap-1 transition"
          >
            Open Interactive Kanban Board →
          </Link>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
          {DEFAULT_PRODUCTION_STAGES.map((stage) => {
            const count = tasks.filter(t => t.stageId === stage.id && t.status !== "COMPLETED").length;
            return (
              <div
                key={stage.id}
                className="bg-slate-950/60 border border-slate-800 rounded-xl p-2.5 flex flex-col justify-between hover:border-orange-500/40 transition group"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-black text-slate-400 group-hover:text-orange-400 transition">
                    #{stage.sequence}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md font-extrabold bg-slate-800 text-slate-300">
                    {count} WIP
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-200 line-clamp-2 leading-tight">
                  {stage.name}
                </div>
                <div className="text-[9px] text-slate-500 mt-1 font-semibold uppercase truncate">
                  {stage.department}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Two Columns: Recent Production Orders & QC / Costing Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Active Production Orders */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
              <span>📋</span> Active Production Orders
            </h3>
            <Link
              to="/production-orders"
              className="text-xs font-bold text-orange-400 hover:text-orange-300"
            >
              View All ({orders.length}) →
            </Link>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500 font-bold">
              Loading production telemetry...
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="py-12 text-center bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
              <span className="text-3xl block mb-2">🪵</span>
              <p className="text-xs font-bold text-slate-300">No active production runs right now</p>
              <p className="text-[11px] text-slate-500 mt-1 mb-4">
                Release an approved BOM recipe to spin up manufacturing on the shop floor.
              </p>
              <Link
                to="/production-orders"
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition inline-block"
              >
                Create Production Order
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Order #</th>
                    <th className="py-2.5 px-3">Target Product</th>
                    <th className="py-2.5 px-3">Planned Qty</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 px-3 font-mono font-bold text-orange-400">
                        {ord.orderNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-200">{ord.productName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">SKU: {ord.sku || "N/A"}</div>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-300">
                        {ord.quantityToManufacture} Units
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          ord.priority === "URGENT"
                            ? "bg-rose-500/20 text-rose-400"
                            : ord.priority === "HIGH"
                            ? "bg-amber-500/20 text-amber-400"
                            : "bg-slate-700 text-slate-300"
                        }`}>
                          {ord.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${getStatusBadge(ord.status)}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Link
                          to="/production-orders"
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Col: Quality Control & Costing Summary */}
        <div className="space-y-6">
          {/* QC Inspection Summary */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
                <span>🛡️</span> QC Gate Pass Rate
              </h3>
              <Link to="/quality-control" className="text-xs text-emerald-400 font-bold hover:underline">
                QC Log →
              </Link>
            </div>

            {inspections.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No inspections recorded yet.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-semibold">Total Inspected</span>
                  <span className="text-white font-bold">
                    {inspections.reduce((s, i) => s + (i.inspectedQuantity || 0), 0)} Units
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-emerald-400 font-semibold">Accepted / Pass</span>
                  <span className="text-emerald-400 font-bold">
                    {inspections.reduce((s, i) => s + (i.acceptedQuantity || 0), 0)} Units
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-rose-400 font-semibold">Rejected / Scrap</span>
                  <span className="text-rose-400 font-bold">
                    {inspections.reduce((s, i) => s + (i.rejectedQuantity || 0), 0)} Units
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-400 font-semibold">Rework Assigned</span>
                  <span className="text-amber-400 font-bold">
                    {inspections.reduce((s, i) => s + (i.reworkQuantity || 0), 0)} Units
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Shortcuts */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-3">
              ⚡ Quick ERP Workflows
            </h3>
            <div className="grid grid-cols-2 gap-2 text-center text-xs font-bold">
              <Link
                to="/artisans"
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-400 transition"
              >
                <span className="text-lg block mb-1">🔨</span>
                Log Karigar Work
              </Link>
              <Link
                to="/job-work"
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-blue-500/40 text-slate-300 hover:text-blue-400 transition"
              >
                <span className="text-lg block mb-1">🚚</span>
                Issue Job Work
              </Link>
              <Link
                to="/quality-control"
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-emerald-500/40 text-slate-300 hover:text-emerald-400 transition"
              >
                <span className="text-lg block mb-1">🛡️</span>
                Stage QC Gate
              </Link>
              <Link
                to="/production-costing"
                className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-purple-500/40 text-slate-300 hover:text-purple-400 transition"
              >
                <span className="text-lg block mb-1">📊</span>
                BOM Cost Variance
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
