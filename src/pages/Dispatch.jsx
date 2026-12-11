import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getDispatches,
  postSalesDispatch
} from "../services/dispatchService";
import { getSalesOrders } from "../services/salesOrderService";
import { getWarehouses } from "../services/warehouseService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function Dispatch() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Inventory", "Sales"].includes(role);

  const [dispatches, setDispatches] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Dispatch Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSo, setSelectedSo] = useState(null);
  const [dispatchItems, setDispatchItems] = useState([]);
  const [warehouseId, setWarehouseId] = useState("WH-FG-CENTRAL");
  const [transporterName, setTransporterName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [deliveryChallanNumber, setDeliveryChallanNumber] = useState("");
  const [savingDispatch, setSavingDispatch] = useState(false);

  // View Challan Modal
  const [viewingDispatch, setViewingDispatch] = useState(null);

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dspData, soData, whData] = await Promise.all([
        getDispatches(tenantId),
        getSalesOrders(tenantId),
        getWarehouses(tenantId)
      ]);
      setDispatches(dspData);
      setSalesOrders(soData);
      setWarehouses(whData);
    } catch (err) {
      console.error("Error loading dispatches:", err);
      setErrorToast("Failed to load dispatch records.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSo = (soId) => {
    const so = salesOrders.find(s => s.id === soId);
    setSelectedSo(so);
    if (so) {
      setWarehouseId(so.warehouseId || "WH-FG-CENTRAL");
      setDeliveryChallanNumber(`DC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
      // Default to dispatching remaining quantity
      const items = (so.items || []).map(i => {
        const remaining = (i.quantity || 0) - (i.quantityDispatched || 0);
        return {
          productId: i.productId,
          productName: i.productName,
          sku: i.sku,
          orderedQty: i.quantity,
          alreadyDispatchedQty: i.quantityDispatched || 0,
          dispatchQty: Math.max(0, remaining)
        };
      });
      setDispatchItems(items);
    }
  };

  const updateItemQty = (idx, qty) => {
    setDispatchItems(prev => {
      const updated = [...prev];
      updated[idx].dispatchQty = Number(qty) || 0;
      return updated;
    });
  };

  const handlePostDispatch = async (e) => {
    e.preventDefault();
    if (!canManage || !selectedSo) return;
    setSavingDispatch(true);
    setErrorToast("");

    try {
      const itemsToPost = dispatchItems
        .filter(i => (Number(i.dispatchQty) || 0) > 0)
        .map(i => ({
          productId: i.productId,
          productName: i.productName || i.productId,
          sku: i.sku || "",
          quantityDispatched: Number(i.dispatchQty)
        }));

      if (!itemsToPost.length) {
        throw new Error("Specify at least one item quantity to dispatch.");
      }

      await postSalesDispatch({
        salesOrderId: selectedSo.id,
        warehouseId,
        items: itemsToPost,
        transporterName,
        trackingNumber,
        deliveryChallanNumber
      });

      setSuccessToast(`Dispatch posted! Finished goods deducted and Challan ${deliveryChallanNumber} created.`);
      setIsModalOpen(false);
      setSelectedSo(null);
      loadData();
    } catch (err) {
      console.error("Error posting dispatch:", err);
      setErrorToast(err.message || "Failed to post dispatch.");
    } finally {
      setSavingDispatch(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Dispatch Planning & Logistics"
        description="Finished-goods warehouse stock issue, delivery challans, transport tracking and multi-stage order fulfillment."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold"
            >
              + Execute Shipment / Dispatch
            </Button>
          )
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

      {/* ── Dispatches Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : dispatches.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No dispatches recorded"
              description="Dispatch confirmed sales orders to issue finished goods and create delivery challans."
              action={
                canManage && (
                  <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                    + Execute First Shipment
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Challan / Dispatch #</th>
                  <th className="py-3 px-4">Sales Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Warehouse</th>
                  <th className="py-3 px-4">Transporter & Tracking</th>
                  <th className="py-3 px-4 text-right">Items Issued</th>
                  <th className="py-3 px-4 text-center">Date</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {dispatches.map(d => (
                  <tr key={d.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">
                      {d.dispatchNumber || d.deliveryChallanNumber || d.id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-100">
                      {d.orderNumber || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">{d.customerName}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {d.warehouseId}
                    </td>
                    <td className="py-3 px-4">
                      <div>{d.transporterName || "Internal Courier"}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{d.trackingNumber || "—"}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                      {d.items?.reduce((s, i) => s + (Number(i.quantityDispatched ?? i.quantity) || 0), 0)} pcs
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                      {new Date(d.timestamp).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setViewingDispatch(d)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                      >
                        Challan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Create Dispatch Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-3xl shadow-2xl my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>🚚 Issue Finished Goods & Dispatch</span>
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handlePostDispatch} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Select Sales Order *</label>
                  <select
                    required
                    value={selectedSo?.id || ""}
                    onChange={(e) => handleSelectSo(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="">-- Choose Sales Order --</option>
                    {salesOrders
                      .filter(s => ["CONFIRMED", "IN_PRODUCTION", "READY", "PARTIALLY_DISPATCHED"].includes(s.status))
                      .map(s => (
                        <option key={s.id} value={s.id}>
                          {s.orderNumber} - {s.customerName} ({s.status})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Warehouse (Deduct Stock From)</label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Transporter / Shipping Line</label>
                  <input
                    type="text"
                    value={transporterName}
                    onChange={(e) => setTransporterName(e.target.value)}
                    placeholder="e.g. VRL Logistics, Safechem or Maersk"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">LR / B/L / Tracking Number</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. TRK-88192801"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Items Quantity Selection */}
              {selectedSo && (
                <div className="pt-2">
                  <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider mb-2">
                    Dispatch Quantities (Partial or Full)
                  </h3>

                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {dispatchItems.map((it, idx) => (
                      <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 grid grid-cols-12 gap-2 items-center text-xs">
                        <div className="col-span-6 font-bold text-slate-200">
                          {it.productName} ({it.sku})
                        </div>
                        <div className="col-span-3 text-slate-400 text-[11px] font-mono">
                          Ordered: {it.orderedQty} | Dispatched: {it.alreadyDispatchedQty}
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min="0"
                            max={it.orderedQty - it.alreadyDispatchedQty}
                            value={it.dispatchQty}
                            onChange={(e) => updateItemQty(idx, e.target.value)}
                            placeholder="Qty to issue"
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDispatch || !selectedSo}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {savingDispatch ? "Posting Stock Issue..." : "Post Dispatch & Issue Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── View Delivery Challan Modal */}
      {viewingDispatch && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl p-8 w-full max-w-2xl shadow-2xl font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-wider text-slate-900">DELIVERY CHALLAN</h2>
                <p className="text-xs text-slate-500 font-mono font-bold mt-1">Challan No: {viewingDispatch.dispatchNumber || viewingDispatch.deliveryChallanNumber || viewingDispatch.id.slice(0, 8)}</p>
                <p className="text-[11px] text-slate-500">Date: {new Date(viewingDispatch.timestamp).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <h3 className="text-sm font-bold text-slate-900">{tenant?.companyName || tenant?.name || "Company"}</h3>
                <p className="text-[10px] text-slate-500">Warehouse: {viewingDispatch.warehouseId}</p>
              </div>
            </div>

            <div className="my-4 p-3 bg-slate-50 rounded-xl text-xs flex justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Consignee:</p>
                <p className="font-bold text-slate-900">{viewingDispatch.customerName}</p>
                <p className="text-[11px] text-slate-600">Order: {viewingDispatch.orderNumber}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-500 uppercase font-bold">Logistics:</p>
                <p className="text-[11px] text-slate-800">Transporter: {viewingDispatch.transporterName || "Internal"}</p>
                <p className="font-mono text-[11px] text-slate-800">Tracking: {viewingDispatch.trackingNumber || "—"}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden my-4">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-2 border-b">#</th>
                  <th className="p-2 border-b">Product Description</th>
                  <th className="p-2 border-b text-right">Quantity Dispatched</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingDispatch.items?.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2 text-slate-500">{idx + 1}</td>
                    <td className="p-2 font-bold text-slate-800">{it.productName || it.productId}</td>
                    <td className="p-2 text-right font-bold text-slate-900">{it.quantityDispatched ?? it.quantity} pcs</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-8 pt-4 border-t border-slate-200 flex justify-between items-end text-xs text-slate-600">
              <div>
                <p className="font-bold">Receiver's Signature & Stamp</p>
                <p className="text-[10px] text-slate-400 mt-6">Date & Time of Delivery</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-xs"
                >
                  Print Challan
                </button>
                <button
                  onClick={() => setViewingDispatch(null)}
                  className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
