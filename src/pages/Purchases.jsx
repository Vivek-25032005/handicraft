import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getPurchaseRequisitions,
  createPurchaseRequisition,
  updatePurchaseRequisitionStatus,
  getPurchaseOrders,
  createPurchaseOrder,
  postGoodsReceiptNote,
  getGoodsReceiptNotes,
  postPurchaseReturn,
  getPurchaseReturns
} from "../services/procurementService";
import { getSuppliers } from "../services/supplierService";
import { getRawMaterials } from "../services/rawMaterialService";
import { getWarehouses } from "../services/warehouseService";
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from "../components/ui";

export default function Purchases() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Inventory"].includes(role);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pos"); // 'pos' | 'reqs' | 'grns' | 'returns'

  const [pos, setPos] = useState([]);
  const [reqs, setReqs] = useState([]);
  const [grns, setGrns] = useState([]);
  const [returns, setReturns] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [warehouses, setWarehouses] = useState([]);

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Modals
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [newPo, setNewPo] = useState({
    supplierId: "",
    warehouseId: "WH-MAIN",
    expectedDeliveryDate: "",
    paymentTerms: "30_DAYS_NET",
    notes: "",
    items: [{ materialId: "", quantity: 10, unitRate: 100, taxRate: 18 }]
  });
  const [savingPo, setSavingPo] = useState(false);

  const [isReqModalOpen, setIsReqModalOpen] = useState(false);
  const [newReq, setNewReq] = useState({
    warehouseId: "WH-MAIN",
    requiredDate: "",
    priority: "MEDIUM",
    notes: "",
    items: [{ materialId: "", quantity: 50, uom: "CFT" }]
  });
  const [savingReq, setSavingReq] = useState(false);

  // GRN Modal
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [selectedPoForGrn, setSelectedPoForGrn] = useState(null);
  const [grnItems, setGrnItems] = useState([]);
  const [supplierInvoiceRef, setSupplierInvoiceRef] = useState("");
  const [savingGrn, setSavingGrn] = useState(false);

  // Return Modal
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [newReturn, setNewReturn] = useState({
    supplierId: "",
    warehouseId: "WH-MAIN",
    items: [{ materialId: "", quantity: 5, unitCost: 100, reason: "Defective surface crack" }]
  });
  const [savingReturn, setSavingReturn] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [posData, reqsData, grnsData, retData, supData, matData, whData] = await Promise.all([
        getPurchaseOrders(tenantId),
        getPurchaseRequisitions(tenantId),
        getGoodsReceiptNotes(tenantId),
        getPurchaseReturns(tenantId),
        getSuppliers(tenantId),
        getRawMaterials(tenantId),
        getWarehouses(tenantId)
      ]);

      setPos(posData);
      setReqs(reqsData);
      setGrns(grnsData);
      setReturns(retData);
      setSuppliers(supData);
      setRawMaterials(matData);
      setWarehouses(whData);
    } catch (err) {
      console.error("Error loading procurement data:", err);
      setErrorToast("Failed to load procurement records.");
    } finally {
      setLoading(false);
    }
  };

  // Add line to PO
  const addPoItem = () => {
    setNewPo(prev => ({
      ...prev,
      items: [...prev.items, { materialId: "", quantity: 10, unitRate: 100, taxRate: 18 }]
    }));
  };

  const updatePoItem = (index, field, value) => {
    setNewPo(prev => {
      const updated = [...prev.items];
      updated[index][field] = value;
      return { ...prev, items: updated };
    });
  };

  const handleCreatePo = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingPo(true);
    setErrorToast("");

    try {
      const sup = suppliers.find(s => s.id === newPo.supplierId);
      const itemsWithNames = newPo.items.map(i => {
        const mat = rawMaterials.find(m => m.id === i.materialId);
        return {
          ...i,
          materialName: mat?.name || "Raw Material",
          uom: mat?.stockUnit || "PCS"
        };
      });

      await createPurchaseOrder(tenantId, {
        ...newPo,
        supplierName: sup?.name || "Supplier",
        items: itemsWithNames
      }, user);

      setSuccessToast("Purchase Order created and approved.");
      setIsPoModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating PO:", err);
      setErrorToast(err.message || "Failed to create PO.");
    } finally {
      setSavingPo(false);
    }
  };

  // Add line to Requisition
  const addReqItem = () => {
    setNewReq(prev => ({
      ...prev,
      items: [...prev.items, { materialId: "", quantity: 50, uom: "CFT" }]
    }));
  };

  const updateReqItem = (index, field, value) => {
    setNewReq(prev => {
      const updated = [...prev.items];
      updated[index][field] = value;
      return { ...prev, items: updated };
    });
  };

  const handleCreateReq = async (e) => {
    e.preventDefault();
    setSavingReq(true);
    setErrorToast("");

    try {
      const itemsWithNames = newReq.items.map(i => {
        const mat = rawMaterials.find(m => m.id === i.materialId);
        return {
          ...i,
          materialName: mat?.name || "Raw Material",
          uom: mat?.stockUnit || i.uom
        };
      });

      await createPurchaseRequisition(tenantId, {
        ...newReq,
        items: itemsWithNames
      }, user);

      setSuccessToast("Purchase Requisition submitted.");
      setIsReqModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating requisition:", err);
      setErrorToast(err.message || "Failed to submit requisition.");
    } finally {
      setSavingReq(false);
    }
  };

  // Open GRN Modal for a PO
  const openGrnModal = (po) => {
    setSelectedPoForGrn(po);
    const initialItems = (po.items || []).map(i => {
      const remaining = Math.max(0, (i.quantity || 0) - (i.quantityReceived || 0));
      return {
        materialId: i.materialId,
        materialName: i.materialName,
        quantityOrdered: i.quantity,
        quantityReceived: remaining,
        quantityAccepted: remaining,
        quantityRejected: 0,
        rejectionReason: "",
        unitCost: i.unitRate || 0
      };
    });
    setGrnItems(initialItems);
    setSupplierInvoiceRef("");
    setIsGrnModalOpen(true);
  };

  const handlePostGrn = async (e) => {
    e.preventDefault();
    if (!canManage || !selectedPoForGrn) return;
    setSavingGrn(true);
    setErrorToast("");

    try {
      const result = await postGoodsReceiptNote({
        poId: selectedPoForGrn.id,
        supplierInvoiceRef,
        warehouseId: selectedPoForGrn.warehouseId || "WH-MAIN",
        items: grnItems
      });

      setSuccessToast(
        `Goods received! GRN #${result.grnNumber} generated. ₹${result.totalAcceptedValue} posted to stock.`
      );
      setIsGrnModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error posting GRN:", err);
      setErrorToast(err.message || "Failed to post Goods Receipt Note.");
    } finally {
      setSavingGrn(false);
    }
  };

  // Post Purchase Return
  const handlePostReturn = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingReturn(true);
    setErrorToast("");

    try {
      const result = await postPurchaseReturn({
        supplierId: newReturn.supplierId,
        warehouseId: newReturn.warehouseId,
        items: newReturn.items
      });

      setSuccessToast(`Purchase return posted! Stock reduced by ₹${result.totalReturnValue}.`);
      setIsReturnModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error posting return:", err);
      setErrorToast(err.message || "Failed to post purchase return.");
    } finally {
      setSavingReturn(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Procurement"
        title="Procurement & Purchase Management"
        subtitle="Purchase Requisitions, Vendor Purchase Orders, Goods Receipt Notes (GRN) & Vendor Returns"
        secondaryActions={
          canManage ? (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsReqModalOpen(true)}
              >
                + Requisition
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsReturnModalOpen(true)}
              >
                + Vendor Return
              </Button>
            </div>
          ) : null
        }
        primaryAction={
          canManage ? {
            label: "New Purchase Order",
            variant: "primary",
            size: "sm",
            icon: <span>+</span>,
            onClick: () => setIsPoModalOpen(true)
          } : null
        }
      />

      {/* ── Alerts */}
      {errorToast && (
        <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex justify-between items-center">
          <span>⚠️ {errorToast}</span>
          <button onClick={() => setErrorToast("")} className="font-bold">✕</button>
        </div>
      )}
      {successToast && (
        <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs flex justify-between items-center">
          <span>✅ {successToast}</span>
          <button onClick={() => setSuccessToast("")} className="font-bold">✕</button>
        </div>
      )}

      {/* ── Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-xs font-extrabold uppercase tracking-wider">
        <button
          onClick={() => setActiveTab("pos")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 ${
            activeTab === "pos"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>📋</span> Purchase Orders ({pos.length})
        </button>
        <button
          onClick={() => setActiveTab("reqs")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 ${
            activeTab === "reqs"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>📝</span> Requisitions ({reqs.length})
        </button>
        <button
          onClick={() => setActiveTab("grns")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 ${
            activeTab === "grns"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>📦</span> Goods Receipts (GRN) ({grns.length})
        </button>
        <button
          onClick={() => setActiveTab("returns")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 ${
            activeTab === "returns"
              ? "border-amber-500 text-amber-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <span>↩️</span> Purchase Returns ({returns.length})
        </button>
      </div>

      {/* ── Tab 1: Purchase Orders ── */}
      {activeTab === "pos" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500 font-bold">
              Loading purchase orders...
            </div>
          ) : pos.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-4xl block mb-2">🛒</span>
              <p className="text-xs font-bold text-slate-300">No Purchase Orders created yet</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Issue a PO to wood, brass or lacquer suppliers.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">PO #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Total Amount</th>
                    <th className="py-3 px-4">Delivery Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {pos.map(p => (
                    <tr key={p.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">
                        {p.poNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">{p.supplierName}</div>
                        <div className="text-[10px] text-slate-500">{p.paymentTerms}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {p.items?.length || 0} line items
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                        ₹{p.totalAmount?.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {p.expectedDeliveryDate || "Immediate"}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                          p.status === "COMPLETED"
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : p.status === "PARTIALLY_RECEIVED"
                            ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                            : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManage && p.status !== "COMPLETED" && (
                          <button
                            onClick={() => openGrnModal(p)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Receive GRN
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: Requisitions ── */}
      {activeTab === "reqs" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {reqs.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">No requisitions on file.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Req #</th>
                  <th className="py-3 px-4">Items Requested</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Required Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {reqs.map(r => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">{r.reqNumber}</td>
                    <td className="py-3 px-4 text-white">
                      {r.items?.map(i => `${i.materialName} (${i.quantity} ${i.uom})`).join(", ")}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                        {r.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400">{r.requiredDate}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-500/20 text-blue-400">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canManage && r.status === "SUBMITTED" && (
                        <button
                          onClick={async () => {
                            try {
                              await updatePurchaseRequisitionStatus(tenantId, r.id, "APPROVED");
                              setSuccessToast(`Requisition #${r.reqNumber || r.id.slice(0, 8)} approved.`);
                              loadData();
                            } catch (err) {
                              setErrorToast(err.message || "Failed to approve requisition.");
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Tab 3: Goods Receipts (GRN) ── */}
      {activeTab === "grns" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {grns.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">No goods receipt records found.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">GRN #</th>
                  <th className="py-3 px-4">PO #</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Supplier Bill Ref</th>
                  <th className="py-3 px-4">Accepted Value</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {grns.map(g => (
                  <tr key={g.id}>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">{g.grnNumber}</td>
                    <td className="py-3 px-4 font-mono text-amber-400">{g.poNumber}</td>
                    <td className="py-3 px-4 font-bold text-white">{g.supplierName}</td>
                    <td className="py-3 px-4 text-slate-400">{g.supplierInvoiceRef || "N/A"}</td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                      ₹{g.totalAcceptedValue?.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[10px]">{new Date(g.timestamp).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Tab 4: Purchase Returns ── */}
      {activeTab === "returns" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {returns.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs">No purchase returns recorded.</div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Return #</th>
                  <th className="py-3 px-4">Supplier ID</th>
                  <th className="py-3 px-4">Items Returned</th>
                  <th className="py-3 px-4">Return Value</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {returns.map(r => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-mono font-bold text-rose-400">{r.returnNumber}</td>
                    <td className="py-3 px-4 text-white">{r.supplierId}</td>
                    <td className="py-3 px-4 text-slate-300">
                      {r.items?.map(i => `${i.materialId} (${i.quantity} pcs - ${i.reason})`).join(", ")}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-rose-400">
                      ₹{r.totalReturnValue?.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[10px]">{new Date(r.timestamp).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Modal: Create Purchase Order ── */}
      {isPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🛒</span> Issue Purchase Order to Supplier
              </h2>
              <button onClick={() => setIsPoModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleCreatePo} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Supplier *</label>
                  <select
                    required
                    value={newPo.supplierId}
                    onChange={(e) => setNewPo({ ...newPo, supplierId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Receiving Warehouse *</label>
                  <select
                    value={newPo.warehouseId}
                    onChange={(e) => setNewPo({ ...newPo, warehouseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Expected Delivery Date</label>
                  <input
                    type="date"
                    value={newPo.expectedDeliveryDate}
                    onChange={(e) => setNewPo({ ...newPo, expectedDeliveryDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Payment Terms</label>
                  <select
                    value={newPo.paymentTerms}
                    onChange={(e) => setNewPo({ ...newPo, paymentTerms: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="IMMEDIATE_CASH">Immediate / Advance</option>
                    <option value="15_DAYS_NET">15 Days Net</option>
                    <option value="30_DAYS_NET">30 Days Net</option>
                    <option value="60_DAYS_NET">60 Days Net</option>
                  </select>
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-slate-300">Raw Material Items *</label>
                  <button type="button" onClick={addPoItem} className="text-amber-400 hover:underline font-bold">+ Add Line</button>
                </div>
                {newPo.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800">
                    <select
                      required
                      value={item.materialId}
                      onChange={(e) => updatePoItem(idx, "materialId", e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    >
                      <option value="">Select material...</option>
                      {rawMaterials.map(m => (
                        <option key={m.id} value={m.id}>{m.name} ({m.stockUnit})</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Qty"
                      min="1"
                      required
                      value={item.quantity}
                      onChange={(e) => updatePoItem(idx, "quantity", e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                    <input
                      type="number"
                      placeholder="Rate (₹)"
                      min="0"
                      required
                      value={item.unitRate}
                      onChange={(e) => updatePoItem(idx, "unitRate", e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                    <input
                      type="number"
                      placeholder="GST %"
                      value={item.taxRate}
                      onChange={(e) => updatePoItem(idx, "taxRate", e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPoModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPo}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition shadow-lg shadow-amber-500/20"
                >
                  {savingPo ? "Creating..." : "Issue Purchase Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Goods Receipt Note (GRN) ── */}
      {isGrnModalOpen && selectedPoForGrn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>📦</span> Receive Goods: PO #{selectedPoForGrn.poNumber}
              </h2>
              <button onClick={() => setIsGrnModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handlePostGrn} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Supplier Invoice / Bill Ref</label>
                  <input
                    type="text"
                    required
                    value={supplierInvoiceRef}
                    onChange={(e) => setSupplierInvoiceRef(e.target.value)}
                    placeholder="e.g. INV-9988"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Supplier</label>
                  <input
                    type="text"
                    disabled
                    value={selectedPoForGrn.supplierName}
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2 text-slate-400"
                  />
                </div>
              </div>

              {/* Items Receiving Breakdown */}
              <div className="space-y-2">
                <label className="font-bold text-slate-300">Receiving Item Inspection</label>
                {grnItems.map((item, idx) => (
                  <div key={idx} className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
                    <div className="font-bold text-white flex justify-between">
                      <span>{item.materialName}</span>
                      <span className="text-slate-400">Ordered: {item.quantityOrdered}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 block">Accepted Units *</label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={item.quantityAccepted}
                          onChange={(e) => {
                            const acc = Math.max(0, Number(e.target.value) || 0);
                            setGrnItems(prev => prev.map((row, i) => i === idx ? {
                              ...row,
                              quantityAccepted: acc,
                              quantityReceived: acc + (Number(row.quantityRejected) || 0)
                            } : row));
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-emerald-400 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block">Rejected Units</label>
                        <input
                          type="number"
                          min="0"
                          value={item.quantityRejected}
                          onChange={(e) => {
                            const rej = Math.max(0, Number(e.target.value) || 0);
                            setGrnItems(prev => prev.map((row, i) => i === idx ? {
                              ...row,
                              quantityRejected: rej,
                              quantityReceived: (Number(row.quantityAccepted) || 0) + rej
                            } : row));
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-rose-400 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block">Rejection Reason</label>
                        <input
                          type="text"
                          placeholder="Reason if rejected"
                          value={item.rejectionReason}
                          onChange={(e) => {
                            const updated = [...grnItems];
                            updated[idx].rejectionReason = e.target.value;
                            setGrnItems(updated);
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-300"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsGrnModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGrn}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {savingGrn ? "Posting Stock..." : "Confirm & Post Inward GRN"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Create Purchase Requisition ── */}
      {isReqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>📝</span> New Purchase Requisition
              </h2>
              <button onClick={() => setIsReqModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleCreateReq} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Target Warehouse</label>
                <select
                  value={newReq.warehouseId}
                  onChange={(e) => setNewReq({ ...newReq, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Required Date</label>
                  <input
                    type="date"
                    value={newReq.requiredDate}
                    onChange={(e) => setNewReq({ ...newReq, requiredDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Priority</label>
                  <select
                    value={newReq.priority}
                    onChange={(e) => setNewReq({ ...newReq, priority: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>

              {/* Items */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-slate-300">Items Needed *</label>
                  <button type="button" onClick={addReqItem} className="text-amber-400 font-bold">+ Line</button>
                </div>
                {newReq.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2">
                    <select
                      required
                      value={item.materialId}
                      onChange={(e) => updateReqItem(idx, "materialId", e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white"
                    >
                      <option value="">Select material...</option>
                      {rawMaterials.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Qty"
                      min="1"
                      required
                      value={item.quantity}
                      onChange={(e) => updateReqItem(idx, "quantity", e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReqModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReq}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition shadow-lg shadow-amber-500/20"
                >
                  {savingReq ? "Submitting..." : "Submit Requisition"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Purchase Return ── */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>↩️</span> Record Purchase Return to Supplier
              </h2>
              <button onClick={() => setIsReturnModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handlePostReturn} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Supplier *</label>
                <select
                  required
                  value={newReturn.supplierId}
                  onChange={(e) => setNewReturn({ ...newReturn, supplierId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="">Select supplier...</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Warehouse</label>
                <select
                  value={newReturn.warehouseId}
                  onChange={(e) => setNewReturn({ ...newReturn, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-rose-500"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              {/* Items */}
              {newReturn.items.map((item, idx) => (
                <div key={idx} className="space-y-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                  <select
                    required
                    value={item.materialId}
                    onChange={(e) => {
                      const updated = [...newReturn.items];
                      updated[idx].materialId = e.target.value;
                      setNewReturn({ ...newReturn, items: updated });
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                  >
                    <option value="">Select material to return...</option>
                    {rawMaterials.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      placeholder="Qty to return"
                      min="1"
                      required
                      value={item.quantity}
                      onChange={(e) => {
                        const updated = [...newReturn.items];
                        updated[idx].quantity = Number(e.target.value);
                        setNewReturn({ ...newReturn, items: updated });
                      }}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                    <input
                      type="number"
                      placeholder="Unit Cost (₹)"
                      min="0"
                      required
                      value={item.unitCost}
                      onChange={(e) => {
                        const updated = [...newReturn.items];
                        updated[idx].unitCost = Number(e.target.value);
                        setNewReturn({ ...newReturn, items: updated });
                      }}
                      className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-white"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Return reason (e.g. moisture warpage)"
                    value={item.reason}
                    onChange={(e) => {
                      const updated = [...newReturn.items];
                      updated[idx].reason = e.target.value;
                      setNewReturn({ ...newReturn, items: updated });
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-300"
                  />
                </div>
              ))}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReturnModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReturn}
                  className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold transition shadow-lg shadow-rose-500/20"
                >
                  {savingReturn ? "Processing..." : "Confirm Return & Reverse Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
