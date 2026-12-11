import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { getProductionCostReports } from "../services/costingService";
import { getProductionOrders } from "../services/productionService";

export default function ProductionCosting() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const [loading, setLoading] = useState(true);
  const [costReports, setCostReports] = useState([]);
  const [orders, setOrders] = useState([]);

  // Selected for detailed cost card
  const [selectedReport, setSelectedReport] = useState(null);

  useEffect(() => {
    if (!tenantId) return;
    loadCostingData();
  }, [tenantId]);

  const loadCostingData = async () => {
    setLoading(true);
    try {
      const [reportsData, ordersData] = await Promise.all([
        getProductionCostReports(tenantId),
        getProductionOrders(tenantId)
      ]);

      setCostReports(reportsData);
      setOrders(ordersData);
      if (reportsData.length > 0) {
        setSelectedReport(reportsData[0]);
      }
    } catch (err) {
      console.error("Error loading costing reports:", err);
    } finally {
      setLoading(false);
    }
  };

  // Aggregated Spend
  const totalActualSpend = costReports.reduce((s, r) => s + (r.actualCosts?.totalActualCost || 0), 0);
  const totalEstSpend = costReports.reduce((s, r) => s + (r.estimatedCosts?.totalEstimatedCost || 0), 0);
  const netVariance = totalActualSpend - totalEstSpend;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* ── Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-500 text-xl font-bold border border-purple-500/20">
              📊
            </span>
            <div>
              <h1 className="text-2xl font-black text-white tracking-tight">
                Actual Manufacturing Costing & Variance
              </h1>
              <p className="text-xs text-slate-400">
                Detailed absorption costing: Raw Material, Artisan Labour, Subcontracting & Factory Overheads
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={loadCostingData}
          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black tracking-wide uppercase transition shadow-lg shadow-purple-600/20"
        >
          Refresh Reports
        </button>
      </div>

      {/* ── High-Level Cost Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            Total Actual Manufacturing Spend
          </div>
          <div className="text-3xl font-black text-white font-mono">
            ₹{totalActualSpend.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Across all completed production runs</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            Budgeted BOM Estimate
          </div>
          <div className="text-3xl font-black text-blue-400 font-mono">
            ₹{totalEstSpend.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Expected based on BOM versions</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            Net Cost Variance
          </div>
          <div className={`text-3xl font-black font-mono ${netVariance > 0 ? "text-rose-400" : "text-emerald-400"}`}>
            {netVariance > 0 ? `+₹${netVariance.toFixed(2)}` : `-₹${Math.abs(netVariance).toFixed(2)}`}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {netVariance > 0 ? "⚠️ Overall Over Budget" : "✅ Within Planned BOM Budget"}
          </div>
        </div>
      </div>

      {/* ── Two Columns: Reports Table & Selected Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Completed Orders Cost Table */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <span>📋</span> Production Run Cost Summary
          </h3>

          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500 font-bold">
              Loading cost reports...
            </div>
          ) : costReports.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-4xl block mb-2">📊</span>
              <p className="text-xs font-bold text-slate-300">No completed production batches yet</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Completing an order after QC verification calculates its final manufacturing cost ledger.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Order #</th>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3">Mfg Units</th>
                    <th className="py-2.5 px-3">Total Actual</th>
                    <th className="py-2.5 px-3">Cost / Unit</th>
                    <th className="py-2.5 px-3">Variance</th>
                    <th className="py-2.5 px-3 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {costReports.map((cr) => (
                    <tr
                      key={cr.id}
                      onClick={() => setSelectedReport(cr)}
                      className={`cursor-pointer transition hover:bg-slate-800/40 ${
                        selectedReport?.id === cr.id ? "bg-slate-800/60" : ""
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-bold text-orange-400">
                        #{cr.orderNumber}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-200">
                        {cr.productName}
                      </td>
                      <td className="py-3 px-3 text-slate-300 font-bold">
                        {cr.quantityManufactured}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-white">
                        ₹{cr.actualCosts?.totalActualCost?.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 font-mono text-emerald-400 font-bold">
                        ₹{cr.costPerAcceptedUnit?.toFixed(2)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          cr.costVariance?.isOverBudget
                            ? "bg-rose-500/20 text-rose-400"
                            : "bg-emerald-500/20 text-emerald-400"
                        }`}>
                          {cr.costVariance?.isOverBudget ? `+₹${cr.costVariance?.totalVariance}` : "UNDER"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setSelectedReport(cr)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold"
                        >
                          Analyze
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Col: Cost Component Breakdown for Selected Report */}
        <div className="space-y-6">
          {selectedReport ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div>
                <span className="text-[10px] font-mono font-bold text-orange-400 block">
                  ORDER #{selectedReport.orderNumber}
                </span>
                <h3 className="text-base font-extrabold text-white">
                  {selectedReport.productName}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Batch: {selectedReport.quantityManufactured} units accepted
                </p>
              </div>

              {/* Cost Category Line Items */}
              <div className="space-y-2 text-xs border-t border-slate-800 pt-3">
                <div className="flex justify-between items-center text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span>🪵</span> Raw Material Cost
                  </span>
                  <span className="font-mono font-bold text-white">
                    ₹{selectedReport.actualCosts?.rawMaterialCost?.toFixed(2) || "0.00"}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span>🔨</span> Direct Artisan Labour
                  </span>
                  <span className="font-mono font-bold text-white">
                    ₹{selectedReport.actualCosts?.directLabourCost?.toFixed(2) || "0.00"}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span>🚚</span> Subcontracting / Job Work
                  </span>
                  <span className="font-mono font-bold text-white">
                    ₹{selectedReport.actualCosts?.subcontractingCost?.toFixed(2) || "0.00"}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span>⚙️</span> Allocated Factory Overhead
                  </span>
                  <span className="font-mono font-bold text-white">
                    ₹{selectedReport.actualCosts?.factoryOverheadCost?.toFixed(2) || "0.00"}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span>🗑️</span> Wastage Cost
                  </span>
                  <span className="font-mono font-bold text-rose-400">
                    ₹{selectedReport.actualCosts?.wastageCost?.toFixed(2) || "0.00"}
                  </span>
                </div>
              </div>

              {/* Total Summary */}
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-400">Total Actual Manufacturing Spend</span>
                  <span className="text-white font-mono font-bold">
                    ₹{selectedReport.actualCosts?.totalActualCost?.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-emerald-400">Cost Per Accepted Finished Unit</span>
                  <span className="text-emerald-400 font-mono text-sm font-black">
                    ₹{selectedReport.costPerAcceptedUnit?.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Estimated Unit Cost (BOM)</span>
                  <span className="text-blue-400 font-mono">
                    ₹{selectedReport.estimatedCosts?.estimatedUnitCost?.toFixed(2) || "0.00"}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-400">Per-Unit Cost Variance</span>
                  <span className={`font-mono ${selectedReport.costVariance?.perUnitVariance > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                    {selectedReport.costVariance?.perUnitVariance > 0 ? "+" : ""}
                    ₹{selectedReport.costVariance?.perUnitVariance?.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-500 text-xs">
              Select an order to analyze its actual manufacturing absorption costing.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
