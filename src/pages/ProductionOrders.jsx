import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getProductionOrders,
  createProductionOrder,
  updateProductionOrder,
  releaseProductionOrder,
  completeProductionOrder,
  issueMaterialToProduction,
  getProductionConsumption,
  ORDER_PRIORITIES,
  PRODUCTION_STATUSES
} from "../services/productionService";
import { getProducts } from "../services/productService";
import { getBOMs } from "../services/bomService";
import { getWarehouses } from "../services/warehouseService";
import { getRawMaterials } from "../services/rawMaterialService";
import { getStockBalances } from "../services/inventoryService";
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from "../components/ui";

export default function ProductionOrders() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Production"].includes(role);

  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [boms, setBoms] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [stockBalances, setStockBalances] = useState([]);

  // Filters
  const [searchFilter, setSearchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newOrder, setNewOrder] = useState({
    productId: "",
    bomId: "",
    quantityToManufacture: 10,
    factoryId: "Factory-Unit-1",
    warehouseId: "WH-MAIN",
    plannedStartDate: new Date().toISOString().split("T")[0],
    plannedCompletionDate: "",
    priority: "MEDIUM",
    salesOrderId: "",
    notes: ""
  });

  // Release / Shortage Modal
  const [shortageModalData, setShortageModalData] = useState(null);
  const [releasingId, setReleasingId] = useState(null);

  // Issue Material Modal
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [issuingOrder, setIssuingOrder] = useState(null);
  const [issuingData, setIssuingData] = useState({
    materialId: "",
    warehouseId: "",
    quantity: ""
  });
  const [issuing, setIssuing] = useState(false);

  // Complete Order Modal
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [completingOrder, setCompletingOrder] = useState(null);
  const [destWarehouseId, setDestWarehouseId] = useState("");
  const [completing, setCompleting] = useState(false);

  // Order Details Modal
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [orderConsumptions, setOrderConsumptions] = useState([]);

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [
        ordersData,
        productsData,
        bomsData,
        warehousesData,
        materialsData,
        balancesData
      ] = await Promise.all([
        getProductionOrders(tenantId),
        getProducts(tenantId),
        getBOMs(tenantId),
        getWarehouses(tenantId),
        getRawMaterials(tenantId),
        getStockBalances(tenantId)
      ]);

      setOrders(ordersData);
      setProducts(productsData);
      setBoms(bomsData);
      setWarehouses(warehousesData);
      setRawMaterials(materialsData);
      setStockBalances(balancesData);
    } catch (err) {
      console.error("Error loading production orders data:", err);
      setErrorToast("Failed to load production orders.");
    } finally {
      setLoading(false);
    }
  };

  const handleProductChange = (prodId) => {
    const selectedProd = products.find(p => p.id === prodId);
    // Find matching active BOM
    const activeBom = boms.find(b => b.productId === prodId && b.status === "ACTIVE") ||
      boms.find(b => b.productId === prodId);

    setNewOrder(prev => ({
      ...prev,
      productId: prodId,
      bomId: activeBom ? activeBom.id : "",
      bomVersion: activeBom ? activeBom.version : "v1.0"
    }));
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setCreating(true);
    setErrorToast("");

    try {
      const prod = products.find(p => p.id === newOrder.productId);
      const bom = boms.find(b => b.id === newOrder.bomId);

      // Estimated costs from BOM
      const unitMatCost = bom?.totalMaterialCost || 0;
      const unitLabour = bom?.totalLabourCost ?? bom?.labourCost ?? 0;
      const unitOverhead = bom?.totalOverheadCost ?? bom?.overheadCost ?? 0;
      const plannedQty = Number(newOrder.quantityToManufacture) || 1;

      const payload = {
        ...newOrder,
        productName: prod?.name || "Product",
        sku: prod?.sku || "",
        bomVersion: bom?.version || "v1.0",
        estimatedCosts: {
          materialCost: unitMatCost * plannedQty,
          labourCost: unitLabour * plannedQty,
          overheadCost: unitOverhead * plannedQty,
          totalEstimatedCost: (unitMatCost + unitLabour + unitOverhead) * plannedQty
        }
      };

      await createProductionOrder(tenantId, payload, user);
      setSuccessToast("Production Order registered in PLANNED status.");
      setIsCreateModalOpen(false);
      setNewOrder({
        productId: "",
        bomId: "",
        quantityToManufacture: 10,
        factoryId: "Factory-Unit-1",
        warehouseId: "WH-MAIN",
        plannedStartDate: new Date().toISOString().split("T")[0],
        plannedCompletionDate: "",
        priority: "MEDIUM",
        salesOrderId: "",
        notes: ""
      });
      loadData();
    } catch (err) {
      console.error("Error creating order:", err);
      setErrorToast(err.message || "Failed to create production order.");
    } finally {
      setCreating(false);
    }
  };

  const handleReleaseOrder = async (order) => {
    if (!canManage) return;
    setReleasingId(order.id);
    setErrorToast("");
    setShortageModalData(null);

    try {
      const result = await releaseProductionOrder(order.id);
      if (result?.shortage) {
        setShortageModalData({
          order,
          shortages: result.shortages || []
        });
        return;
      }
      setSuccessToast(`Order #${order.orderNumber} released. Raw materials reserved successfully.`);
      loadData();
    } catch (err) {
      console.error("Error releasing production order:", err);
      // Check if server returned structured shortage details
      if (err.details?.shortages) {
        setShortageModalData({
          order,
          shortages: err.details.shortages
        });
      } else {
        setErrorToast(err.message || "Material shortage detected or order release failed.");
      }
    } finally {
      setReleasingId(null);
    }
  };

  const openIssueModal = (order) => {
    setIssuingOrder(order);
    setIssuingData({
      materialId: "",
      warehouseId: order.warehouseId || (warehouses[0]?.id || "WH-MAIN"),
      quantity: ""
    });
    setIsIssueModalOpen(true);
  };

  const handleIssueMaterial = async (e) => {
    e.preventDefault();
    if (!canManage || !issuingOrder) return;
    setIssuing(true);
    setErrorToast("");

    try {
      await issueMaterialToProduction({
        orderId: issuingOrder.id,
        materialId: issuingData.materialId,
        warehouseId: issuingData.warehouseId,
        quantity: Number(issuingData.quantity)
      });

      setSuccessToast("Material issued to production order successfully.");
      setIsIssueModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error issuing material:", err);
      setErrorToast(err.message || "Failed to issue material.");
    } finally {
      setIssuing(false);
    }
  };

  const openCompleteModal = (order) => {
    setCompletingOrder(order);
    setDestWarehouseId(order.warehouseId || (warehouses[0]?.id || "WH-FG-CENTRAL"));
    setIsCompleteModalOpen(true);
  };

  const handleCompleteOrder = async (e) => {
    e.preventDefault();
    if (!canManage || !completingOrder) return;
    setCompleting(true);
    setErrorToast("");

    try {
      const result = await completeProductionOrder(completingOrder.id, destWarehouseId);
      setSuccessToast(
        `Order completed! Received ${result.acceptedUnits} units into finished goods at ₹${result.actualUnitCost}/unit.`
      );
      setIsCompleteModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error completing order:", err);
      setErrorToast(err.message || "Failed to complete production order.");
    } finally {
      setCompleting(false);
    }
  };

  const viewOrderDetails = async (order) => {
    setSelectedOrderDetails(order);
    try {
      const consumptions = await getProductionConsumption(tenantId, order.id);
      setOrderConsumptions(consumptions);
    } catch (err) {
      console.error("Error fetching order consumptions:", err);
    }
  };

  // Filtered list
  const filteredOrders = orders.filter(o => {
    if (statusFilter !== "All" && o.status !== statusFilter) return false;
    if (priorityFilter !== "All" && o.priority !== priorityFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const match =
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.productName && o.productName.toLowerCase().includes(q)) ||
        (o.sku && o.sku.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Manufacturing"
        title="Production Order Management"
        subtitle="BOM validation, material reservation, shop floor release and batch receipt"
        primaryAction={
          canManage ? {
            label: "Create Production Order",
            variant: "primary",
            size: "sm",
            icon: <span>+</span>,
            onClick: () => setIsCreateModalOpen(true)
          } : null
        }
      />

      {/* ── Toast Alerts */}
      {errorToast && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>{errorToast}</span>
          </div>
          <button onClick={() => setErrorToast("")} className="font-bold hover:text-rose-700">✕</button>
        </div>
      )}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>✅</span>
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast("")} className="font-bold hover:text-emerald-700">✕</button>
        </div>
      )}

      {/* ── Filter Controls */}
      <div className="p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="w-full md:w-80">
          <SearchField
            placeholder="Search Order #, Product, SKU..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Statuses</option>
            {PRODUCTION_STATUSES.map(s => (
              <option key={s.code} value={s.code}>{s.label}</option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Priorities</option>
            {ORDER_PRIORITIES.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Orders Table */}
      <div className="rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSkeleton type="table" rows={6} />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon="🪵"
            title="No production orders found"
            description="Create an order to initiate manufacturing batch tracking."
            actionLabel={canManage ? "Create Production Order" : null}
            onAction={canManage ? () => setIsCreateModalOpen(true) : null}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Finished Product</th>
                  <th className="py-3 px-4">BOM Version</th>
                  <th className="py-3 px-4">Planned Qty</th>
                  <th className="py-3 px-4">Factory / WH</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-mono font-bold text-orange-400">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">{ord.productName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">SKU: {ord.sku || "N/A"}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono">
                      {ord.bomVersion}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-200">
                      {ord.quantityToManufacture} Units
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      <div>{ord.factoryId || "Unit 1"}</div>
                      <div className="text-[10px] text-slate-500">{ord.warehouseId}</div>
                    </td>
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${getStatusBadge(ord.status)}`}>
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => viewOrderDetails(ord)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition"
                        >
                          Details
                        </button>

                        {/* Release button: only if DRAFT or PLANNED */}
                        {canManage && (ord.status === "DRAFT" || ord.status === "PLANNED") && (
                          <button
                            onClick={() => handleReleaseOrder(ord)}
                            disabled={releasingId === ord.id}
                            className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition flex items-center gap-1 shadow-sm"
                          >
                            {releasingId === ord.id ? "Checking..." : "Release"}
                          </button>
                        )}

                        {/* Issue Raw Materials: when RELEASED or IN_PROGRESS */}
                        {canManage && (ord.status === "RELEASED" || ord.status === "IN_PROGRESS") && (
                          <button
                            onClick={() => openIssueModal(ord)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Issue Mat
                          </button>
                        )}

                        {/* Complete button: when QC_APPROVED */}
                        {canManage && ord.status === "QC_APPROVED" && (
                          <button
                            onClick={() => openCompleteModal(ord)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal: Create Production Order */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>➕</span> Create Production Order
              </h2>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Target Product */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Target Finished Product *</label>
                  <select
                    required
                    value={newOrder.productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Select product...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku || "No SKU"})</option>
                    ))}
                  </select>
                </div>

                {/* Approved BOM */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Approved BOM Recipe *</label>
                  <select
                    required
                    value={newOrder.bomId}
                    onChange={(e) => setNewOrder({ ...newOrder, bomId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Select BOM...</option>
                    {boms
                      .filter(b => !newOrder.productId || b.productId === newOrder.productId)
                      .map(b => (
                        <option key={b.id} value={b.id}>
                          {b.version} ({b.status}) - ₹{b.totalCost?.toFixed(2)}/unit
                        </option>
                      ))}
                  </select>
                </div>

                {/* Planned Quantity */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Quantity to Manufacture *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newOrder.quantityToManufacture}
                    onChange={(e) => setNewOrder({ ...newOrder, quantityToManufacture: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Priority</label>
                  <select
                    value={newOrder.priority}
                    onChange={(e) => setNewOrder({ ...newOrder, priority: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    {ORDER_PRIORITIES.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Factory / Workshop */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Factory / Workshop</label>
                  <input
                    type="text"
                    value={newOrder.factoryId}
                    onChange={(e) => setNewOrder({ ...newOrder, factoryId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>

                {/* Material Source Warehouse */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Raw Material Warehouse</label>
                  <select
                    value={newOrder.warehouseId}
                    onChange={(e) => setNewOrder({ ...newOrder, warehouseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>

                {/* Planned Start Date */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Planned Start Date</label>
                  <input
                    type="date"
                    value={newOrder.plannedStartDate}
                    onChange={(e) => setNewOrder({ ...newOrder, plannedStartDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>

                {/* Planned Completion Date */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Planned Target Date</label>
                  <input
                    type="date"
                    value={newOrder.plannedCompletionDate}
                    onChange={(e) => setNewOrder({ ...newOrder, plannedCompletionDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">Production Run Notes / Instructions</label>
                <textarea
                  rows={2}
                  value={newOrder.notes}
                  onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                  placeholder="Special instructions for timber seasoning, moisture tolerances..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition shadow-lg shadow-orange-500/20"
                >
                  {creating ? "Creating..." : "Save Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Material Shortage Alert */}
      {shortageModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-rose-500/50 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <span className="text-2xl">⚠️</span>
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wider">
                  Raw Material Shortage Detected
                </h3>
                <p className="text-[11px] text-slate-400">
                  Cannot release Order #{shortageModalData.order?.orderNumber} until required inventory is procured.
                </p>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2 text-xs">
              <div className="font-bold text-slate-300 border-b border-slate-800 pb-1 flex justify-between">
                <span>Material</span>
                <span>Required / Available</span>
              </div>
              {shortageModalData.shortages?.map((s, idx) => (
                <div key={idx} className="flex justify-between items-center text-[11px] text-slate-300">
                  <span className="font-medium text-slate-200">{s.materialName || s.materialId}</span>
                  <span className="font-mono text-rose-400 font-bold">
                    Need {s.required} | Avail {s.available} (Short: {s.shortageQty ?? s.shortage ?? 0})
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={() => setShortageModalData(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
              >
                Dismiss & Procure Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Issue Material */}
      {isIssueModalOpen && issuingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>📦</span> Issue Material to Order #{issuingOrder.orderNumber}
              </h2>
              <button
                onClick={() => setIsIssueModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssueMaterial} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Select Raw Material *</label>
                <select
                  required
                  value={issuingData.materialId}
                  onChange={(e) => setIssuingData({ ...issuingData, materialId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">Select material...</option>
                  {rawMaterials.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.code}) - {m.stockUnit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Source Warehouse *</label>
                <select
                  required
                  value={issuingData.warehouseId}
                  onChange={(e) => setIssuingData({ ...issuingData, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Quantity to Issue *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={issuingData.quantity}
                  onChange={(e) => setIssuingData({ ...issuingData, quantity: e.target.value })}
                  placeholder="e.g. 5.5"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsIssueModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={issuing}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition shadow-lg shadow-amber-500/20"
                >
                  {issuing ? "Posting Stock Issue..." : "Confirm Material Issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Complete Order */}
      {isCompleteModalOpen && completingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🏁</span> Complete Order #{completingOrder.orderNumber}
              </h2>
              <button
                onClick={() => setIsCompleteModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCompleteOrder} className="space-y-4 text-xs">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300">
                <div className="font-bold mb-1">QC Verification Passed</div>
                <div className="text-[11px] text-emerald-400/80">
                  Completing this order will atomically post finished goods to warehouse stock,
                  release raw material reservations, and compile final manufacturing costing.
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Destination Finished Goods Warehouse *</label>
                <select
                  required
                  value={destWarehouseId}
                  onChange={(e) => setDestWarehouseId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCompleteModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={completing}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {completing ? "Completing..." : "Post to Finished Goods"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Order Details & Consumption History */}
      {selectedOrderDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                  <span>📄</span> Order #{selectedOrderDetails.orderNumber}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {selectedOrderDetails.productName} (SKU: {selectedOrderDetails.sku})
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderDetails(null)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Planned Qty</div>
                <div className="text-base font-black text-white">{selectedOrderDetails.quantityToManufacture}</div>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Produced</div>
                <div className="text-base font-black text-emerald-400">{selectedOrderDetails.quantityProduced || 0}</div>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Est. Cost</div>
                <div className="text-base font-black text-blue-400">
                  ₹{selectedOrderDetails.estimatedCosts?.totalEstimatedCost?.toFixed(2) || "0.00"}
                </div>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Actual Mat Spend</div>
                <div className="text-base font-black text-amber-400">
                  ₹{selectedOrderDetails.actualCosts?.materialCost?.toFixed(2) || "0.00"}
                </div>
              </div>
            </div>

            {/* BOM Snapshot Section */}
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Locked BOM Recipe Snapshot
              </h4>
              {selectedOrderDetails.bomSnapshot ? (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs space-y-1">
                  <div className="text-[11px] text-slate-400 mb-2">
                    Snapshot locked at release: Version <span className="font-mono text-orange-400 font-bold">{selectedOrderDetails.bomSnapshot.version}</span>
                  </div>
                  <div className="grid grid-cols-3 font-bold text-slate-400 border-b border-slate-800 pb-1">
                    <span>Raw Material</span>
                    <span>Qty/Unit</span>
                    <span>Wastage %</span>
                  </div>
                  {selectedOrderDetails.bomSnapshot.items?.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-3 text-slate-300 py-0.5">
                      <span>{item.materialName || item.materialId}</span>
                      <span className="font-mono">{item.quantity} {item.uom}</span>
                      <span className="text-amber-400 font-mono">{item.wastagePercentage || 0}%</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic bg-slate-950 p-3 rounded-xl border border-slate-800">
                  BOM snapshot will be locked upon releasing the order.
                </p>
              )}
            </div>

            {/* Material Consumption Logs */}
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Material Issue & Consumption History ({orderConsumptions.length})
              </h4>
              {orderConsumptions.length === 0 ? (
                <p className="text-xs text-slate-500 italic bg-slate-950 p-3 rounded-xl border border-slate-800">
                  No physical raw materials issued yet.
                </p>
              ) : (
                <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold">
                        <th className="p-2">Material</th>
                        <th className="p-2">Issued Qty</th>
                        <th className="p-2">Cost</th>
                        <th className="p-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {orderConsumptions.map((c) => (
                        <tr key={c.id}>
                          <td className="p-2 text-slate-200 font-medium">{c.materialName}</td>
                          <td className="p-2 text-slate-300 font-mono">{c.quantityIssued} {c.uom}</td>
                          <td className="p-2 text-amber-400 font-mono">₹{c.totalCost?.toFixed(2)}</td>
                          <td className="p-2 text-slate-500 text-[10px]">{new Date(c.timestamp).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={() => setSelectedOrderDetails(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
