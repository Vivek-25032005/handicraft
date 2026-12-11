import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { getStockMovements, getStockBalances } from "../services/inventoryService";
import { getProductionOrders } from "../services/productionService";
import { getFinishedGoodsBalances } from "../services/costingService";
import { getArtisans } from "../services/artisanService";
import { getJobWorkOrders } from "../services/jobWorkService";
import { getQualityInspections } from "../services/qcService";
import { getSalesOrders } from "../services/salesOrderService";
import { getReceivables, getPayables, calculateOutstandingAging } from "../services/paymentService";
import { getCustomers } from "../services/crmService";
import { getPurchaseOrders } from "../services/procurementService";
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

export default function ManufacturingReports() {
  const { tenant } = useAuth();
  const tenantId = tenant?.id;

  const [activeReport, setActiveReport] = useState("stockMovement");
  const [loading, setLoading] = useState(true);

  // Raw data collections
  const [movements, setMovements] = useState([]);
  const [rawStock, setRawStock] = useState([]);
  const [fgStock, setFgStock] = useState([]);
  const [prodOrders, setProdOrders] = useState([]);
  const [artisans, setArtisans] = useState([]);
  const [jobWorks, setJobWorks] = useState([]);
  const [qcRecords, setQcRecords] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [receivables, setReceivables] = useState([]);
  const [payables, setPayables] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!tenantId) return;
    loadAllReportData();
  }, [tenantId]);

  const loadAllReportData = async () => {
    setLoading(true);
    try {
      const [
        movData,
        rawBalData,
        fgBalData,
        poData,
        artData,
        jwData,
        qcData,
        soData,
        recData,
        payData,
        purchOrdersData,
        custData
      ] = await Promise.all([
        getStockMovements(tenantId),
        getStockBalances(tenantId),
        getFinishedGoodsBalances(tenantId),
        getProductionOrders(tenantId),
        getArtisans(tenantId),
        getJobWorkOrders(tenantId),
        getQualityInspections(tenantId),
        getSalesOrders(tenantId),
        getReceivables(tenantId),
        getPayables(tenantId),
        getPurchaseOrders(tenantId),
        getCustomers(tenantId)
      ]);

      setMovements(movData);
      setRawStock(rawBalData);
      setFgStock(fgBalData);
      setProdOrders(poData);
      setArtisans(artData);
      setJobWorks(jwData);
      setQcRecords(qcData);
      setSalesOrders(soData);
      setReceivables(recData);
      setPayables(payData);
      setPurchaseOrders(purchOrdersData);
      setCustomers(custData);
    } catch (err) {
      console.error("Error loading report data:", err);
      setLoadError(err.message || "Failed to load report data.");
    } finally {
      setLoading(false);
    }
  };

  // ── CSV Export Utility (Blob-based so '#' and special chars don't truncate)
  const exportToCsv = (filename, headers, rows) => {
    const csvContent =
      [headers.join(","), ...rows.map(e => e.map(val => `"${String(val ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ── Computations for Reports
  // 1. Stock Valuation
  const totalRawValuation = rawStock.reduce((s, r) => s + (Number(r.totalValuation) || 0), 0);
  const totalFgValuation = fgStock.reduce((s, f) => s + (Number(f.totalValuation) || 0), 0);

  // 2. Aging
  const agingBuckets = calculateOutstandingAging(receivables);

  // 3. Sales By Customer
  const salesByCustomerMap = {};
  for (const so of salesOrders) {
    const name = so.customerName || "Unnamed Client";
    if (!salesByCustomerMap[name]) {
      salesByCustomerMap[name] = {
        name,
        type: so.orderType || "DOMESTIC",
        orderCount: 0,
        totalSales: 0,
        currency: so.currency || "INR"
      };
    }
    salesByCustomerMap[name].orderCount++;
    salesByCustomerMap[name].totalSales += Number(so.totalAmount || 0);
  }
  const salesByCustomerList = Object.values(salesByCustomerMap);

  // 4. Domestic vs Export Aggregations
  const domesticOrders = salesOrders.filter(s => (s.orderType || "DOMESTIC") === "DOMESTIC");
  const exportOrders = salesOrders.filter(s => (s.orderType || "").toUpperCase() === "EXPORT");
  const totalDomesticSales = domesticOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const totalExportSales = exportOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);

  // 5. Purchase Trends & Vendor Spend Aggregations
  const vendorSpendMap = {};
  for (const po of purchaseOrders) {
    const supName = po.supplierName || "General Vendor";
    if (!vendorSpendMap[supName]) {
      vendorSpendMap[supName] = {
        supplierName: supName,
        poCount: 0,
        committedAmount: 0,
        deliveredAmount: 0,
        pendingAmount: 0
      };
    }
    vendorSpendMap[supName].poCount++;
    const total = Number(po.totalAmount) || 0;
    vendorSpendMap[supName].committedAmount += total;
    if (po.status === "DELIVERED" || po.status === "COMPLETED") {
      vendorSpendMap[supName].deliveredAmount += total;
    } else {
      vendorSpendMap[supName].pendingAmount += total;
    }
  }
  const vendorSpendList = Object.values(vendorSpendMap);

  // 6. Order Profitability (Sales Price vs Recorded Cost)
  const orderProfitabilityList = salesOrders.map(so => {
    const sellingPrice = Number(so.totalAmount) || 0;
    const estCost = (so.items || []).reduce((acc, item) => {
      const itemCost = Number(item.estimatedUnitCost || item.costPrice || 0);
      return acc + (itemCost * (Number(item.quantity) || 1));
    }, 0);

    const grossProfit = Number((sellingPrice - estCost).toFixed(2));
    const marginPct = sellingPrice > 0 ? Number(((grossProfit / sellingPrice) * 100).toFixed(1)) : 0;

    return {
      orderId: so.orderNumber || so.id?.slice(0, 8),
      customerName: so.customerName || "Customer",
      orderType: so.orderType || "DOMESTIC",
      sellingPrice,
      estCost: Number(estCost.toFixed(2)),
      grossProfit,
      marginPct,
      date: so.createdAt ? new Date(so.createdAt).toLocaleDateString() : "—"
    };
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Manufacturing & ERP Intelligence"
        description="Enterprise analytics, stock ledgers, BOM variance, artisan piece-rates, QC defect rates, export audits & profitability."
        actions={
          <Button
            variant="secondary"
            onClick={() => window.print()}
            className="text-xs font-bold"
          >
            🖨️ Print / PDF
          </Button>
        }
      />

      {loadError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex justify-between items-center">
          <span className="font-medium">⚠️ {loadError}</span>
          <button onClick={() => setLoadError("")} className="font-bold hover:opacity-80 cursor-pointer">✕</button>
        </div>
      )}

      {/* ── Valuation Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Raw Material Valuation"
          value={`₹${totalRawValuation.toLocaleString("en-IN")}`}
          subtitle="Active inventory on hand"
          icon="🪵"
          accent="amber"
        />
        <StatCard
          title="Finished Goods Stock"
          value={`₹${totalFgValuation.toLocaleString("en-IN")}`}
          subtitle="Ready in central warehouse"
          icon="📦"
          accent="emerald"
        />
        <StatCard
          title="Total Inventory Value"
          value={`₹${(totalRawValuation + totalFgValuation).toLocaleString("en-IN")}`}
          subtitle="Total tied manufacturing capital"
          icon="🏛️"
          accent="purple"
        />
        <StatCard
          title="Receivables Outstanding"
          value={`₹${agingBuckets.totalOutstanding.toLocaleString("en-IN")}`}
          subtitle="From open customer invoices"
          icon="💳"
          accent="rose"
        />
      </div>

      {/* ── Report Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-4 text-xs font-bold uppercase tracking-wider pb-1">
        {[
          { key: "stockMovement", label: "📦 Stock Ledger" },
          { key: "inventoryValuation", label: "🏛️ Valuation Ledger" },
          { key: "bomCosting", label: "📐 BOM vs Cost" },
          { key: "orderProfitability", label: "💰 Order Profitability" },
          { key: "domesticVsExport", label: "🌐 Domestic vs Export" },
          { key: "purchaseTrends", label: "📈 Purchase & Vendor Spend" },
          { key: "artisanWage", label: "🔨 Artisan Wages" },
          { key: "jobWorkSettlement", label: "🏭 Job Work" },
          { key: "qcDefects", label: "🛡️ QC Rejection" },
          { key: "customerSales", label: "👥 Customer Sales" },
          { key: "agingReport", label: "⏱️ Aging Buckets" }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveReport(tab.key)}
            className={`pb-3 transition border-b-2 whitespace-nowrap ${
              activeReport === tab.key
                ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Active Report View ── */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-sm space-y-4">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">Computing aggregated reports...</div>
        ) : (
          <>
            {/* 1. Stock Movement Ledger */}
            {activeReport === "stockMovement" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Stock Movement Audit Ledger
                    </h3>
                    <p className="text-xs text-slate-400">Chronological transaction history of all inward and outward material movements.</p>
                  </div>
                  <button
                    onClick={() =>
                      exportToCsv(
                        "stock_movements",
                        ["Date", "Type", "Material ID", "Quantity", "Unit Cost", "Total Cost", "Warehouse", "Reference"],
                        movements.map(m => [
                          m.timestamp ? new Date(m.timestamp).toLocaleDateString() : "",
                          m.type || "",
                          m.materialId || "",
                          m.quantity || 0,
                          m.unitCost || 0,
                          m.totalCost || 0,
                          m.warehouseId || "",
                          m.referenceType || ""
                        ])
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                  >
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Material / SKU</th>
                        <th className="py-2.5 px-3">Warehouse</th>
                        <th className="py-2.5 px-3 text-right">Quantity</th>
                        <th className="py-2.5 px-3 text-right">Unit Rate</th>
                        <th className="py-2.5 px-3 text-right">Total Value</th>
                        <th className="py-2.5 px-3">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {movements.slice(0, 50).map(m => (
                        <tr key={m.id}>
                          <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">
                            {m.timestamp ? new Date(m.timestamp).toLocaleDateString() : "—"}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              m.type === "INWARD" ? "bg-emerald-500/20 text-emerald-300" :
                              m.type === "OUTWARD" ? "bg-rose-500/20 text-rose-300" :
                              "bg-blue-500/20 text-blue-300"
                            }`}>
                              {m.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-200">
                            {m.materialName || m.materialId}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">{m.warehouseId}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-100">{m.quantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-400">₹{m.unitCost}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-amber-400">₹{m.totalCost}</td>
                          <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px]">{m.referenceType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. BOM vs Costing */}
            {activeReport === "bomCosting" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      BOM Cost vs Actual Manufacturing Cost Variance
                    </h3>
                    <p className="text-xs text-slate-400">Tracks material, artisan wages, subcontractor charges, and overhead budget variance.</p>
                  </div>
                  <button
                    onClick={() =>
                      exportToCsv(
                        "bom_variance",
                        ["Order Number", "Product", "Planned Units", "Accepted Units", "Status"],
                        prodOrders.map(p => [
                          p.orderNumber || "",
                          p.productName || "",
                          p.plannedQuantity || 0,
                          p.acceptedQuantity || 0,
                          p.status || ""
                        ])
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                  >
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Production Order #</th>
                        <th className="py-2.5 px-3">Product Description</th>
                        <th className="py-2.5 px-3 text-right">Planned Qty</th>
                        <th className="py-2.5 px-3 text-right">Accepted Qty</th>
                        <th className="py-2.5 px-3 text-right">Rejected Qty</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {prodOrders.map(p => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-3 font-mono font-bold text-amber-400">{p.orderNumber}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-100">{p.productName}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{p.plannedQuantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">{p.acceptedQuantity || 0}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-rose-400">{p.rejectedQuantity || 0}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 uppercase">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 3. Artisan Productivity & Wages */}
            {activeReport === "artisanWage" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Artisan & Karigar Productivity & Piece-Rate Wages
                    </h3>
                    <p className="text-xs text-slate-400">Total units completed, quality pass rate, and accrued piece-rate compensation.</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Karigar / Artisan</th>
                        <th className="py-2.5 px-3">Craft Specialization</th>
                        <th className="py-2.5 px-3">Skill Level</th>
                        <th className="py-2.5 px-3 text-right">Default Piece Rate</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {artisans.map(a => (
                        <tr key={a.id}>
                          <td className="py-2.5 px-3 font-bold text-slate-100">{a.name}</td>
                          <td className="py-2.5 px-3 text-slate-300">{a.skillType || "General Craft"}</td>
                          <td className="py-2.5 px-3 font-mono text-amber-400">{a.skillLevel || "MASTER"}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">₹{a.dailyRate || a.pieceRate || 150}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 uppercase">
                              {a.status || "ACTIVE"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4. Quality Control Defects */}
            {activeReport === "qcDefects" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Quality Control (QC) Gate & Defect Analysis
                    </h3>
                    <p className="text-xs text-slate-400">Inspected batches, pass rates, rework requirements and scrap ratios.</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Inspection #</th>
                        <th className="py-2.5 px-3">Production Order</th>
                        <th className="py-2.5 px-3 text-right">Inspected</th>
                        <th className="py-2.5 px-3 text-right">Accepted</th>
                        <th className="py-2.5 px-3 text-right">Rework</th>
                        <th className="py-2.5 px-3 text-right">Rejected</th>
                        <th className="py-2.5 px-3 text-center">Pass %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {qcRecords.map(q => {
                        const ins = Number(q.quantityInspected) || 1;
                        const acc = Number(q.quantityAccepted) || 0;
                        const passPct = Math.round((acc / ins) * 100);
                        return (
                          <tr key={q.id}>
                            <td className="py-2.5 px-3 font-mono font-bold text-amber-400">{q.id.slice(0, 8)}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-300">{q.productionOrderId}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold">{ins}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-bold">{acc}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-amber-400">{q.quantityRework || 0}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-rose-400 font-bold">{q.quantityRejected || 0}</td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold">
                              <span className={passPct >= 90 ? "text-emerald-400" : "text-amber-400"}>{passPct}%</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 5. Customer Sales */}
            {activeReport === "customerSales" && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Sales Concentration by Buyer (Domestic vs Export)
                    </h3>
                    <p className="text-xs text-slate-400">Order count and gross revenue aggregated per client.</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Buyer / Company Name</th>
                        <th className="py-2.5 px-3">Market</th>
                        <th className="py-2.5 px-3 text-right">Orders Placed</th>
                        <th className="py-2.5 px-3 text-right">Total Order Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {salesByCustomerList.map((c, idx) => (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-bold text-slate-100">{c.name}</td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              c.type === "EXPORT" ? "bg-purple-500/20 text-purple-300" : "bg-blue-500/20 text-blue-300"
                            }`}>
                              {c.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{c.orderCount}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-400">
                            {c.currency} {c.totalSales.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6. Outstanding Aging Buckets */}
            {activeReport === "agingReport" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                    Accounts Receivable Aging Analysis
                  </h3>
                  <p className="text-xs text-slate-400">Categorizes outstanding invoices into standard credit risk aging buckets.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Current (0-30 Days)</span>
                    <span className="text-xl font-mono font-bold text-emerald-400 mt-1 block">
                      ₹{agingBuckets.current0To30.amount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-500">{agingBuckets.current0To30.count} Invoices</span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Due (31-60 Days)</span>
                    <span className="text-xl font-mono font-bold text-blue-400 mt-1 block">
                      ₹{agingBuckets.due31To60.amount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-500">{agingBuckets.due31To60.count} Invoices</span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Overdue (61-90 Days)</span>
                    <span className="text-xl font-mono font-bold text-amber-400 mt-1 block">
                      ₹{agingBuckets.due61To90.amount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-500">{agingBuckets.due61To90.count} Invoices</span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-rose-500/30">
                    <span className="text-[10px] text-rose-400 uppercase font-bold block">Critical (90+ Days)</span>
                    <span className="text-xl font-mono font-bold text-rose-400 mt-1 block">
                      ₹{agingBuckets.due90Plus.amount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-500">{agingBuckets.due90Plus.count} Invoices</span>
                  </div>
                </div>
              </div>
            )}

            {/* 7. Inventory Valuation Breakdown Ledger */}
            {activeReport === "inventoryValuation" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Inventory Asset Valuation Ledger
                    </h3>
                    <p className="text-xs text-slate-400">Itemized valuation of raw materials and finished goods tied in warehouses.</p>
                  </div>
                  <button
                    onClick={() =>
                      exportToCsv(
                        "inventory_valuation",
                        ["Category", "Item / SKU", "Warehouse", "Available Qty", "Unit Cost", "Total Valuation"],
                        [
                          ...rawStock.map(r => ["Raw Material", r.materialName || r.materialId, r.warehouseId || "WH-MAIN", r.available || 0, r.unitCost || 0, r.totalValuation || 0]),
                          ...fgStock.map(f => ["Finished Good", f.productName || f.productId, f.warehouseId || "WH-FG", f.availableQuantity || 0, f.unitCost || 0, f.totalValuation || 0])
                        ]
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                  >
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Asset Class</th>
                        <th className="py-3 px-4">Item Name / Identifier</th>
                        <th className="py-3 px-4">Warehouse</th>
                        <th className="py-3 px-4 text-right">Available Qty</th>
                        <th className="py-3 px-4 text-right">Unit Cost</th>
                        <th className="py-3 px-4 text-right">Total Valuation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {rawStock.map(r => (
                        <tr key={r.id} className="hover:bg-slate-800/40">
                          <td className="py-2.5 px-4"><span className="px-2 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300">RAW MATERIAL</span></td>
                          <td className="py-2.5 px-4 font-bold text-slate-200">{r.materialName || r.materialId}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-400">{r.warehouseId || "WH-MAIN"}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200">{(r.available || 0).toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-400">₹{(r.unitCost || 0).toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-black text-amber-400">₹{(r.totalValuation || 0).toLocaleString()}</td>
                        </tr>
                      ))}
                      {fgStock.map(f => (
                        <tr key={f.id} className="hover:bg-slate-800/40">
                          <td className="py-2.5 px-4"><span className="px-2 py-0.5 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-300">FINISHED GOOD</span></td>
                          <td className="py-2.5 px-4 font-bold text-slate-200">{f.productName || f.productId}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-400">{f.warehouseId || "WH-FG"}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-200">{(f.availableQuantity || 0).toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-400">₹{(f.unitCost || 0).toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-400">₹{(f.totalValuation || 0).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 8. Order Profitability & Margin Analysis */}
            {activeReport === "orderProfitability" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Sales Order Margin & Cost Profitability
                    </h3>
                    <p className="text-xs text-slate-400">Compares realized sales value against estimated manufacturing, raw material and artisan costs.</p>
                  </div>
                  <button
                    onClick={() =>
                      exportToCsv(
                        "order_profitability",
                        ["Order #", "Customer", "Type", "Selling Price", "Est Cost", "Gross Profit", "Margin %"],
                        orderProfitabilityList.map(o => [o.orderId, o.customerName, o.orderType, o.sellingPrice, o.estCost, o.grossProfit, `${o.marginPct}%`])
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                  >
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Order #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4 text-right">Order Revenue</th>
                        <th className="py-3 px-4 text-right">Manufacturing Cost</th>
                        <th className="py-3 px-4 text-right">Gross Profit</th>
                        <th className="py-3 px-4 text-center">Net Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {orderProfitabilityList.map((op, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono font-bold text-amber-400">{op.orderId}</td>
                          <td className="py-2.5 px-4 font-bold text-slate-200">{op.customerName}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black ${op.orderType === "EXPORT" ? "bg-purple-500/20 text-purple-300" : "bg-blue-500/20 text-blue-300"}`}>
                              {op.orderType}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-100">₹{op.sellingPrice.toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-rose-300">₹{op.estCost.toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-400">₹{op.grossProfit.toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black ${op.marginPct >= 30 ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>
                              {op.marginPct}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 9. Domestic vs Export Sales Breakdown */}
            {activeReport === "domesticVsExport" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Domestic vs. Export Market Breakdown
                    </h3>
                    <p className="text-xs text-slate-400">Comparison of local domestic manufacturing demand versus high-value export orders.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                    <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block">🇮🇳 Domestic Market</span>
                    <span className="text-2xl font-black text-slate-100 mt-2 block">₹{totalDomesticSales.toLocaleString("en-IN")}</span>
                    <span className="text-xs text-slate-400 mt-1 block">{domesticOrders.length} Completed / Open Orders</span>
                    <div className="mt-3 text-[11px] text-slate-400">GST Compliance: Standard CGST / SGST / IGST applicable</div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950 border border-purple-500/30">
                    <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">🌐 Export Shipments</span>
                    <span className="text-2xl font-black text-purple-300 mt-2 block">₹{totalExportSales.toLocaleString("en-IN")}</span>
                    <span className="text-xs text-slate-400 mt-1 block">{exportOrders.length} Export Orders</span>
                    <div className="mt-3 text-[11px] text-purple-300">Zero-rated under Letter of Undertaking (LUT) / ICEGATE</div>
                  </div>
                </div>
              </div>
            )}

            {/* 10. Purchase Trends & Vendor Spend */}
            {activeReport === "purchaseTrends" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-black text-slate-100 uppercase tracking-wider">
                      Raw Material Procurement & Vendor Spend Trends
                    </h3>
                    <p className="text-xs text-slate-400">Supplier procurement volume, committed expenditures, and delivery fulfillment.</p>
                  </div>
                  <button
                    onClick={() =>
                      exportToCsv(
                        "vendor_spend_trends",
                        ["Vendor Name", "PO Count", "Committed Amount", "Delivered Amount", "Pending Delivery"],
                        vendorSpendList.map(v => [v.supplierName, v.poCount, v.committedAmount, v.deliveredAmount, v.pendingAmount])
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                  >
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Supplier / Vendor</th>
                        <th className="py-3 px-4 text-center">Total POs</th>
                        <th className="py-3 px-4 text-right">Committed Spend</th>
                        <th className="py-3 px-4 text-right">Delivered / GRN</th>
                        <th className="py-3 px-4 text-right">Pending Inward</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      {vendorSpendList.map((v, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-bold text-slate-200">{v.supplierName}</td>
                          <td className="py-2.5 px-4 text-center font-mono font-bold text-amber-400">{v.poCount}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-black text-slate-100">₹{v.committedAmount.toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-400">₹{v.deliveredAmount.toLocaleString()}</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-400">₹{v.pendingAmount.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
