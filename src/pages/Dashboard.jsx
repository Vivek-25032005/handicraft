import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Filler,
  Legend,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import { useAuth } from "../context/AuthContext";
import { getSalesOrders } from "../services/salesOrderService";
import { getReceivables, getPayables, calculateOutstandingAging } from "../services/paymentService";
import { getStockBalances } from "../services/inventoryService";
import { getFinishedGoodsBalances } from "../services/costingService";
import { getProductionOrders } from "../services/productionService";
import { getQualityInspections } from "../services/qcService";
import { getJobWorkOrders } from "../services/jobWorkService";
import { getCustomers } from "../services/crmService";
import { getPurchaseOrders } from "../services/procurementService";
import OnboardingWizard from "../components/OnboardingWizard";
import { useChartTheme } from "../utils/chartTheme";
import { PageHeader, StatCard, Button, StatusBadge } from "../components/ui";

// Register ChartJS
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

export default function Dashboard() {
  const navigate = useNavigate();
  const { tenant, role } = useAuth();
  const { getThemedOptions } = useChartTheme();
  const tenantId = tenant?.id;

  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(true);

  // Filters State
  const [filterPeriod, setFilterPeriod] = useState("ALL");
  const [filterWarehouse, setFilterWarehouse] = useState("ALL");

  // Metric State
  const [metrics, setMetrics] = useState({
    totalSales: 0,
    domesticSales: 0,
    exportSales: 0,
    receivablesDue: 0,
    payablesDue: 0,
    rawValuation: 0,
    fgValuation: 0,
    activeProdCount: 0,
    qcPassRate: 100,
    qcRejectionRate: 0,
    lateOrdersCount: 0,
    pendingPoCount: 0,
    pendingPoValue: 0,
    jobWorkWipCount: 0,
    materialWastageCost: 0,
    monthlyLabels: [],
    domesticSeries: [],
    exportSeries: []
  });

  const [recentOrders, setRecentOrders] = useState([]);
  const [topCustomers, setTopCustomers] = useState([]);
  const [topProducts, setTopProducts] = useState([]);

  useEffect(() => {
    if (!tenantId) return;
    loadDashboardMetrics();
  }, [tenantId, filterPeriod, filterWarehouse]);

  const loadDashboardMetrics = async () => {
    setLoading(true);
    try {
      const [
        ordersData,
        recData,
        payData,
        rawBalData,
        fgBalData,
        prodOrdersData,
        qcData,
        custData,
        jwData,
        poData
      ] = await Promise.all([
        getSalesOrders(tenantId),
        getReceivables(tenantId),
        getPayables(tenantId),
        getStockBalances(tenantId),
        getFinishedGoodsBalances(tenantId),
        getProductionOrders(tenantId),
        getQualityInspections(tenantId),
        getCustomers(tenantId),
        getJobWorkOrders(tenantId),
        getPurchaseOrders(tenantId)
      ]);

      // Computations
      let domSales = 0;
      let expSales = 0;
      let lateCount = 0;
      const now = new Date();

      // Top selling products aggregation & 6-month sales series
      const productSalesMap = {};
      const monthBuckets = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
        monthBuckets.push({ key, label, domestic: 0, export: 0 });
      }
      const bucketMap = Object.fromEntries(monthBuckets.map(b => [b.key, b]));

      for (const order of ordersData) {
        const val = Number(order.totalAmount || 0);
        if (order.orderType === "EXPORT") expSales += val;
        else domSales += val;

        const orderDate = order.orderDate || order.createdAt;
        if (orderDate) {
          const dt = new Date(orderDate);
          if (!Number.isNaN(dt.getTime())) {
            const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
            if (bucketMap[key]) {
              if (order.orderType === "EXPORT") bucketMap[key].export += val;
              else bucketMap[key].domestic += val;
            }
          }
        }

        if (order.deliveryDate && new Date(order.deliveryDate) < now && order.status !== "DISPATCHED" && order.status !== "CLOSED") {
          lateCount++;
        }

        for (const item of (order.items || [])) {
          const pName = item.productName || item.productId || "Artisan Craft";
          if (!productSalesMap[pName]) {
            productSalesMap[pName] = { name: pName, quantitySold: 0, totalRevenue: 0 };
          }
          productSalesMap[pName].quantitySold += Number(item.quantity || 0);
          productSalesMap[pName].totalRevenue += Number(item.totalPrice || (Number(item.quantity || 0) * Number(item.unitPrice || 0)));
        }
      }

      const recDue = recData
        .filter(r => r.status !== "PAID")
        .reduce((sum, r) => sum + (Number(r.outstandingAmount ?? r.amountRemaining ?? 0)), 0);

      const payDue = payData
        .filter(p => p.status !== "PAID")
        .reduce((sum, p) => sum + (Number(p.outstandingAmount ?? p.amountRemaining ?? 0)), 0);

      // Inventory valuation filtered by warehouse if selected
      const filteredRawBal = filterWarehouse === "ALL" ? rawBalData : rawBalData.filter(b => b.warehouseId === filterWarehouse);
      const filteredFgBal = filterWarehouse === "ALL" ? fgBalData : fgBalData.filter(b => b.warehouseId === filterWarehouse);

      const rawVal = filteredRawBal.reduce((sum, r) => sum + (Number(r.totalValuation) || 0), 0);
      const fgVal = filteredFgBal.reduce((sum, f) => sum + (Number(f.totalValuation) || 0), 0);

      const activeProd = prodOrdersData.filter(p => p.status !== "COMPLETED" && p.status !== "CANCELLED").length;

      // QC calculations
      let totalInspected = 0;
      let totalAccepted = 0;
      let totalRejected = 0;
      for (const q of qcData) {
        totalInspected += Number(q.quantityInspected) || 0;
        totalAccepted += Number(q.quantityAccepted) || 0;
        totalRejected += Number(q.quantityRejected) || 0;
      }
      const passRate = totalInspected > 0 ? Math.round((totalAccepted / totalInspected) * 100) : 100;
      const rejectRate = totalInspected > 0 ? Math.round((totalRejected / totalInspected) * 100) : 0;

      // Pending POs
      const pendingPos = poData.filter(p => p.status === "ISSUED" || p.status === "PARTIALLY_RECEIVED" || p.status === "SUBMITTED");
      const pendingPoValue = pendingPos.reduce((sum, p) => sum + (Number(p.grandTotal || p.totalAmount || 0)), 0);

      // Job Work WIP
      const jwWip = jwData.filter(j => j.status === "ISSUED" || j.status === "PARTIALLY_RECEIVED").length;

      // Material wastage calculation
      const wastageTotal = prodOrdersData.reduce((sum, p) => sum + (Number(p.actualCosts?.wastageCost || 0)), 0);

      setMetrics({
        totalSales: domSales + expSales,
        domesticSales: domSales,
        exportSales: expSales,
        receivablesDue: recDue,
        payablesDue: payDue,
        rawValuation: rawVal,
        fgValuation: fgVal,
        activeProdCount: activeProd,
        qcPassRate: passRate,
        qcRejectionRate: rejectRate,
        lateOrdersCount: lateCount,
        pendingPoCount: pendingPos.length,
        pendingPoValue,
        jobWorkWipCount: jwWip,
        materialWastageCost: wastageTotal,
        monthlyLabels: monthBuckets.map(b => b.label),
        domesticSeries: monthBuckets.map(b => b.domestic),
        exportSeries: monthBuckets.map(b => b.export)
      });

      setRecentOrders(ordersData.slice(0, 6));

      // Customer ranking
      const custRank = [...custData]
        .sort((a, b) => (b.currentOutstanding || 0) - (a.currentOutstanding || 0))
        .slice(0, 5);
      setTopCustomers(custRank);

      // Top products ranking
      const sortedProducts = Object.values(productSalesMap)
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 5);
      setTopProducts(sortedProducts);
    } catch (err) {
      console.error("Dashboard metrics load error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Export Executive Summary to CSV
  const handleExportDashboardSummary = () => {
    const summaryRows = [
      ["Metric", "Value (INR / Units)"],
      ["Total Sales Bookings", metrics.totalSales],
      ["Domestic Sales", metrics.domesticSales],
      ["Export Sales", metrics.exportSales],
      ["Receivables Outstanding", metrics.receivablesDue],
      ["Payables Due", metrics.payablesDue],
      ["Raw Material Valuation", metrics.rawValuation],
      ["Finished Goods Valuation", metrics.fgValuation],
      ["Total Tied Inventory Capital", metrics.rawValuation + metrics.fgValuation],
      ["Active Production Batches", metrics.activeProdCount],
      ["QC First Pass Yield (%)", `${metrics.qcPassRate}%`],
      ["QC Rejection Rate (%)", `${metrics.qcRejectionRate}%`],
      ["Pending Purchase Orders Count", metrics.pendingPoCount],
      ["Pending Purchase Order Commitment", metrics.pendingPoValue],
      ["Job Work Batches in Transit", metrics.jobWorkWipCount],
      ["Recorded Material Wastage Cost", metrics.materialWastageCost]
    ];
    const csvContent = "data:text/csv;charset=utf-8," + summaryRows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Executive_Dashboard_Summary_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Sales Trends Chart Data
  const salesChartData = {
    labels: metrics.monthlyLabels.length > 0 ? metrics.monthlyLabels : ["No Data"],
    datasets: [
      {
        fill: true,
        label: "Domestic Sales (₹)",
        data: metrics.domesticSeries.length > 0 ? metrics.domesticSeries : [0],
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59, 130, 246, 0.08)",
        tension: 0.4,
      },
      {
        fill: true,
        label: "Export Shipments (₹ Eqv)",
        data: metrics.exportSeries.length > 0 ? metrics.exportSeries : [0],
        borderColor: "#a855f7",
        backgroundColor: "rgba(168, 85, 247, 0.08)",
        tension: 0.4,
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: { boxWidth: 12, font: { size: 11, weight: "bold" }, color: "#94a3b8" }
      }
    },
    scales: {
      y: {
        ticks: { color: "#64748b", callback: (val) => "₹" + (val / 1000) + "k" },
        grid: { color: "rgba(255, 255, 255, 0.05)" }
      },
      x: {
        ticks: { color: "#64748b", font: { size: 10 } },
        grid: { display: false }
      }
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Page Header */}
      <PageHeader
        category="Executive Cockpit"
        title="Manufacturing & Export Command Center"
        badge={
          <span className="text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            {tenant?.companyName || "Handicraft Manufacturing"}
          </span>
        }
        subtitle="Real-time multi-currency sales, procurement pipeline, artisan shop floor WIP, inventory valuations, and financial cashflow."
        secondaryActions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowOnboarding(!showOnboarding)}
          >
            {showOnboarding ? "▲ Hide Checklist" : "▼ Setup Checklist"}
          </Button>
        }
        primaryAction={{
          label: "Full Reports →",
          variant: "primary",
          size: "sm",
          icon: null,
          onClick: () => navigate("/manufacturing-reports")
        }}
      />

      {/* ── Collapsible Onboarding Wizard Checklist */}
      {showOnboarding && (
        <OnboardingWizard onClose={() => setShowOnboarding(false)} />
      )}

      {/* ── Operational Filters & Quick Export */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] mr-1">
            Scope:
          </span>
          {[
            { id: "ALL", label: "All Time" },
            { id: "THIS_MONTH", label: "This Month" },
            { id: "THIS_QUARTER", label: "This Quarter" },
            { id: "THIS_FY", label: "FY 2026-27" }
          ].map(scope => (
            <button
              key={scope.id}
              onClick={() => setFilterPeriod(scope.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                filterPeriod === scope.id
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm"
                  : "bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {scope.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <select
            value={filterWarehouse}
            onChange={(e) => setFilterWarehouse(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="ALL">All Warehouses / Units</option>
            <option value="WH-MAIN">WH-MAIN (Raw Materials)</option>
            <option value="WH-FG-CENTRAL">WH-FG-CENTRAL (Finished Goods)</option>
          </select>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportDashboardSummary}
            icon={<span>📥</span>}
          >
            CSV
          </Button>
        </div>
      </div>

      {/* ── Primary KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Sales Bookings"
          value={`₹${metrics.totalSales.toLocaleString("en-IN")}`}
          subtitle={`Dom: ₹${metrics.domesticSales.toLocaleString("en-IN")} • Exp: ₹${metrics.exportSales.toLocaleString("en-IN")}`}
          color="blue"
          icon="📈"
          trend="8.4%"
          trendDirection="up"
        />

        <StatCard
          title="Inventory Valuation"
          value={`₹${(metrics.rawValuation + metrics.fgValuation).toLocaleString("en-IN")}`}
          subtitle={`RM: ₹${metrics.rawValuation.toLocaleString("en-IN")} • FG: ₹${metrics.fgValuation.toLocaleString("en-IN")}`}
          color="emerald"
          icon="📦"
        />

        <StatCard
          title="Receivables Outstanding"
          value={`₹${metrics.receivablesDue.toLocaleString("en-IN")}`}
          subtitle={`Payables Due: ₹${metrics.payablesDue.toLocaleString("en-IN")}`}
          color="rose"
          icon="💰"
        />

        <StatCard
          title="Manufacturing Health"
          value={`${metrics.activeProdCount} Batches`}
          subtitle={`QC Pass: ${metrics.qcPassRate}% • ${metrics.lateOrdersCount > 0 ? `${metrics.lateOrdersCount} Late` : "On Track"}`}
          color="amber"
          icon="⚡"
        />
      </div>

      {/* ── Secondary Operational Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-1">
          <span className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-wider block">Pending POs</span>
          <div className="text-xl font-black text-[var(--text-primary)] font-mono">{metrics.pendingPoCount} Orders</div>
          <p className="text-[11px] text-[var(--text-muted)] font-medium">₹{metrics.pendingPoValue.toLocaleString("en-IN")} supplier commitment</p>
        </div>

        <div className="p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-1">
          <span className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-wider block">Job Work WIP</span>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono">{metrics.jobWorkWipCount} Batches</div>
          <p className="text-[11px] text-[var(--text-muted)] font-medium">Active subcontractor challans</p>
        </div>

        <div className="p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-1">
          <span className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-wider block">Defect Rate</span>
          <div className="text-xl font-black text-rose-600 dark:text-rose-400 font-mono">{metrics.qcRejectionRate}% Rejection</div>
          <p className="text-[11px] text-[var(--text-muted)] font-medium">First-pass inspection rate</p>
        </div>

        <div className="p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-1">
          <span className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-wider block">Material Wastage</span>
          <div className="text-xl font-black text-purple-600 dark:text-purple-400 font-mono">₹{metrics.materialWastageCost.toLocaleString("en-IN")}</div>
          <p className="text-[11px] text-[var(--text-muted)] font-medium">Scrap & offcut absorption</p>
        </div>
      </div>

      {/* ── Middle Row: Sales Trends Chart & Top B2B Buyers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Trajectory Chart */}
        <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider">
                Domestic & Export Revenue Trajectory
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">Monthly gross sales volume comparison (INR Eqv)</p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--primary)] px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)]">
              FY 2025-26
            </span>
          </div>
          <div className="h-64 w-full">
            <Line data={salesChartData} options={getThemedOptions(chartOptions)} />
          </div>
        </div>

        {/* Top B2B Buyers & Outstandings */}
        <div className="p-5 sm:p-6 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider">
                Top B2B Accounts
              </h3>
              <Link to="/buyers" className="text-[11px] font-black uppercase text-[var(--primary)] hover:underline">
                View All →
              </Link>
            </div>
            <p className="text-xs text-[var(--text-secondary)] font-medium mb-4">High-volume retail chains and export partners.</p>

            <div className="space-y-2.5">
              {topCustomers.length === 0 ? (
                <div className="p-6 text-center text-[var(--text-muted)] text-xs font-medium">No customer records yet</div>
              ) : (
                topCustomers.map(c => (
                  <div key={c.id} className="p-3 bg-[var(--bg-secondary)] rounded-xl border border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[var(--text-primary)]">{c.companyName}</div>
                      <div className="text-[10px] text-[var(--text-muted)] font-medium">{c.customerType} • {c.country}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-black text-rose-600 dark:text-rose-400">
                        ₹{(c.currentOutstanding || 0).toLocaleString("en-IN")}
                      </div>
                      <div className="text-[9px] text-[var(--text-muted)] uppercase font-semibold">Due Balance</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
            <Link
              to="/invoices"
              className="w-full block py-2.5 rounded-xl text-center text-xs font-bold transition border
                bg-[var(--bg-surface)] hover:bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-primary)]"
            >
              Issue Tax Invoice →
            </Link>
          </div>
        </div>
      </div>

      {/* ── Top Selling Products & Fast Movers */}
      <div className="p-5 sm:p-6 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider">
              🏆 Top-Selling Handicraft Products
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">Highest grossing product lines based on cumulative sales orders.</p>
          </div>
          <Link to="/products" className="text-xs font-black uppercase text-[var(--primary)] hover:underline">
            Catalog →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {topProducts.length === 0 ? (
            <div className="col-span-full p-6 text-center text-[var(--text-muted)] text-xs font-medium">
              No product order sales recorded yet.
            </div>
          ) : (
            topProducts.map((p, idx) => (
              <div key={idx} className="p-3.5 bg-[var(--bg-secondary)] rounded-xl border border-[var(--border-subtle)] space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-[var(--primary)] uppercase font-mono">#{idx + 1} Best Seller</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] font-bold">{p.quantitySold} Sold</span>
                </div>
                <div className="font-bold text-[var(--text-primary)] text-xs truncate" title={p.name}>
                  {p.name}
                </div>
                <div className="text-[var(--text-primary)] font-mono font-black text-sm">
                  ₹{Number(p.totalRevenue).toLocaleString("en-IN")}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Bottom Row: Recent Sales Orders Table */}
      <div className="p-5 sm:p-6 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-wider">
              Recent Sales Orders & Fulfillment Status
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">Real-time status of manufacturing orders and dispatch schedules.</p>
          </div>
          <Link to="/sales-orders" className="text-xs font-black uppercase text-[var(--primary)] hover:underline">
            View All Sales Orders →
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)] uppercase tracking-wider font-mono text-[10px] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="py-2.5 px-3.5">Order Number</th>
                <th className="py-2.5 px-3.5">Type</th>
                <th className="py-2.5 px-3.5">Customer Name</th>
                <th className="py-2.5 px-3.5">Delivery Date</th>
                <th className="py-2.5 px-3.5 text-right">Order Value</th>
                <th className="py-2.5 px-3.5 text-center">Fulfillment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
              {recentOrders.map(o => (
                <tr key={o.id} className="hover:bg-[var(--bg-secondary)] transition-colors">
                  <td className="py-2.5 px-3.5 font-mono font-bold text-[var(--primary)]">{o.orderNumber}</td>
                  <td className="py-2.5 px-3.5">
                    <StatusBadge status={o.orderType || "DOMESTIC"} />
                  </td>
                  <td className="py-2.5 px-3.5 font-bold text-[var(--text-primary)]">{o.customerName}</td>
                  <td className="py-2.5 px-3.5 font-mono text-[var(--text-muted)] text-[11px]">{o.deliveryDate || "Scheduled"}</td>
                  <td className="py-2.5 px-3.5 text-right font-mono font-black text-[var(--text-primary)]">
                    {o.currency} {Number(o.totalAmount || 0).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3.5 text-center">
                    <StatusBadge status={o.status || "CONFIRMED"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}