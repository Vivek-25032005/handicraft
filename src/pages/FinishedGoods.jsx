import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getFinishedGoodsBalances } from "../services/costingService";
import { getWarehouses } from "../services/warehouseService";
import { getProducts } from "../services/productService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatCard,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function FinishedGoods() {
  const { tenant } = useAuth();
  const tenantId = tenant?.id;

  const [loading, setLoading] = useState(true);
  const [balances, setBalances] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  // Filters
  const [searchFilter, setSearchFilter] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("All");

  useEffect(() => {
    if (!tenantId) return;
    loadFinishedGoods();
  }, [tenantId]);

  const loadFinishedGoods = async () => {
    setLoading(true);
    try {
      const [fgData, whData, prodData] = await Promise.all([
        getFinishedGoodsBalances(tenantId),
        getWarehouses(tenantId),
        getProducts(tenantId)
      ]);

      setBalances(fgData);
      setWarehouses(whData);
      setProducts(prodData);
    } catch (err) {
      console.error("Error loading finished goods stock:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredBalances = balances.filter(b => {
    if (warehouseFilter !== "All" && b.warehouseId !== warehouseFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const match =
        (b.productName && b.productName.toLowerCase().includes(q)) ||
        (b.sku && b.sku.toLowerCase().includes(q)) ||
        (b.warehouseId && b.warehouseId.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  const totalOnHand = filteredBalances.reduce((s, b) => s + (b.quantityOnHand || 0), 0);
  const totalValuation = filteredBalances.reduce((s, b) => s + (b.totalValuation || 0), 0);
  const uniqueSkus = new Set(filteredBalances.map(b => b.productId)).size;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Finished Goods Inventory"
        description="Manufactured inventory, production batches, warehouse allocation & valuation"
        actions={
          <div className="flex items-center gap-2">
            <Link to="/production-orders">
              <Button variant="secondary" className="text-xs font-bold">
                ← Production Orders
              </Button>
            </Link>
            <Button
              variant="primary"
              onClick={loadFinishedGoods}
              className="text-xs font-bold"
            >
              Refresh Stock
            </Button>
          </div>
        }
      />

      {/* ── KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Finished Units"
          value={totalOnHand.toLocaleString("en-IN")}
          subtitle="Ready for domestic sale & export"
          icon="📦"
          accent="primary"
        />
        <StatCard
          title="Finished Stock Valuation"
          value={`₹${totalValuation.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
          subtitle="Valued at actual manufacturing cost"
          icon="💰"
          accent="emerald"
        />
        <StatCard
          title="Active SKUs in Stock"
          value={uniqueSkus}
          subtitle="Distinct handicraft models"
          icon="✨"
          accent="amber"
        />
      </div>

      {/* ── Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="w-full md:w-80">
          <SearchField
            placeholder="Search SKU, Product Name..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            onClear={() => setSearchFilter("")}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="w-full md:w-56 text-xs"
          >
            <option value="All">All Warehouses</option>
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
            ))}
          </Select>
        </div>
      </div>

      {/* ── Finished Goods Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : filteredBalances.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No finished goods in stock yet"
              description="Completed production orders automatically post accepted units into finished goods stock."
              action={
                <Link to="/production-orders">
                  <Button variant="primary">Go to Production Orders</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Finished Product</th>
                  <th className="py-3 px-4">SKU Code</th>
                  <th className="py-3 px-4">Warehouse</th>
                  <th className="py-3 px-4">Qty on Hand</th>
                  <th className="py-3 px-4">Unit Mfg Cost</th>
                  <th className="py-3 px-4">Total Inventory Value</th>
                  <th className="py-3 px-4">Last Production Run</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-medium text-slate-800 dark:text-slate-200">
                {filteredBalances.map((bal) => (
                  <tr key={bal.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {bal.productName}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-700 dark:text-amber-400">
                      {bal.sku || "N/A"}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {bal.warehouseName || bal.warehouseId}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                      {bal.quantityOnHand || 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-200">
                      ₹{((bal.actualUnitCost ?? bal.unitCost) || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-teal-700 dark:text-teal-400">
                      ₹{bal.totalValuation?.toFixed(2) || "0.00"}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[10px]">
                      {bal.lastProductionOrderId ? `Order #${bal.lastProductionOrderId.slice(0, 8)}` : "Direct Entry"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
