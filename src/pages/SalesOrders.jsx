import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getSalesOrders,
  createSalesOrder,
  confirmSalesOrder,
  updateSalesOrder,
  SALES_ORDER_STATUSES
} from "../services/salesOrderService";
import { getCustomers } from "../services/crmService";
import { getProducts } from "../services/productService";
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

export default function SalesOrders() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Sales"].includes(role);

  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterStatus, setFilterStatus] = useState("All");
  const [filterType, setFilterType] = useState("All");

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  // Detail Modal
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [newOrder, setNewOrder] = useState({
    orderType: "DOMESTIC",
    customerId: "",
    currency: "INR",
    exchangeRate: 1.0,
    warehouseId: "WH-FG-CENTRAL",
    deliveryDate: "",
    paymentTerms: "30_DAYS_NET",
    incoterm: "FOB (Free On Board)",
    portOfLoading: "INIXY1 - Mundra Port",
    portOfDischarge: "",
    notes: "",
    items: [
      { productId: "", quantity: 20, unitPrice: 750, taxRate: 12 }
    ]
  });

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId, filterStatus, filterType]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orderData, custData, prodData, whData] = await Promise.all([
        getSalesOrders(tenantId, {
          status: filterStatus,
          orderType: filterType
        }),
        getCustomers(tenantId),
        getProducts(tenantId),
        getWarehouses(tenantId)
      ]);
      setOrders(orderData);
      setCustomers(custData);
      setProducts(prodData);
      setWarehouses(whData);
    } catch (err) {
      console.error("Error loading sales orders:", err);
      setErrorToast("Failed to load sales orders.");
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerSelect = (customerId) => {
    const cust = customers.find(c => c.id === customerId);
    setNewOrder(prev => ({
      ...prev,
      customerId,
      orderType: cust?.customerType || "DOMESTIC",
      currency: cust?.currency || "INR",
      exchangeRate: cust?.currency === "USD" ? 86.5 : cust?.currency === "EUR" ? 92.0 : cust?.currency === "GBP" ? 110.0 : 1.0,
      paymentTerms: cust?.paymentTerms || prev.paymentTerms
    }));
  };

  const addLineItem = () => {
    setNewOrder(prev => ({
      ...prev,
      items: [
        ...prev.items,
        { productId: "", quantity: 10, unitPrice: 500, taxRate: 12 }
      ]
    }));
  };

  const removeLineItem = (index) => {
    setNewOrder(prev => {
      const updated = [...prev.items];
      updated.splice(index, 1);
      return { ...prev, items: updated };
    });
  };

  const updateLineItem = (index, field, value) => {
    setNewOrder(prev => {
      const updated = [...prev.items];
      updated[index][field] = value;

      if (field === "productId") {
        const prod = products.find(p => p.id === value);
        if (prod) {
          updated[index].unitPrice = prod.price || 500;
          updated[index].taxRate = prod.gstRate || 12;
        }
      }
      return { ...prev, items: updated };
    });
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setErrorToast("");

    try {
      const cust = customers.find(c => c.id === newOrder.customerId);
      const itemsPayload = newOrder.items.map(i => {
        const prod = products.find(p => p.id === i.productId);
        return {
          ...i,
          productName: prod?.name || "Product",
          sku: prod?.sku || "SKU-AUTO"
        };
      });

      const so = await createSalesOrder(tenantId, {
        ...newOrder,
        customerName: cust?.companyName || "Buyer",
        buyerGstin: cust?.gstin || cust?.taxId || "",
        placeOfSupply: cust?.state || cust?.country || "India",
        items: itemsPayload
      }, user);

      setSuccessToast(`Sales Order #${so.orderNumber} created in DRAFT status.`);
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating sales order:", err);
      setErrorToast(err.message || "Failed to create sales order.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmOrder = async (order) => {
    if (!window.confirm(`Confirm Order ${order.orderNumber} and attempt Finished Goods stock reservation?`)) return;
    setConfirmingId(order.id);
    setErrorToast("");

    try {
      const res = await confirmSalesOrder(order.id, order.warehouseId || "WH-FG-CENTRAL");
      if (res.hasShortage) {
        setSuccessToast(`Order ${order.orderNumber} confirmed with SHORTAGES: ${res.shortages.length} product(s) require production.`);
      } else {
        setSuccessToast(`Order ${order.orderNumber} confirmed! All finished goods successfully reserved.`);
      }
      loadData();
    } catch (err) {
      console.error("Error confirming sales order:", err);
      setErrorToast(err.message || "Failed to confirm sales order.");
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Sales Orders"
        description="Track domestic and export commercial orders, finished-goods reservations, production linkages and fulfillment."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold"
            >
              + New Sales Order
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

      {/* ── Filters & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex gap-2">
          {["All", "DOMESTIC", "EXPORT"].map(t => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                filterType === t
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {t === "All" ? "All Orders" : t}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto text-xs">
          {["All", "DRAFT", "CONFIRMED", "READY", "PARTIALLY_DISPATCHED", "DISPATCHED"].map(st => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition ${
                filterStatus === st
                  ? "bg-amber-100 text-amber-800 border border-amber-300 dark:bg-slate-800 dark:text-amber-400 dark:border-amber-400/40"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ── Orders Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No sales orders found"
              description="Create sales orders to reserve finished goods inventory or trigger artisan manufacturing."
              action={
                canManage && (
                  <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                    + New Sales Order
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
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Buyer / Customer</th>
                  <th className="py-3 px-4">Delivery Date</th>
                  <th className="py-3 px-4 text-right">Items</th>
                  <th className="py-3 px-4 text-right">Order Value</th>
                  <th className="py-3 px-4 text-center">Lifecycle Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {orders.map(o => (
                  <tr key={o.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-slate-100">
                      {o.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        o.orderType === "EXPORT"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      }`}>
                        {o.orderType}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">{o.customerName}</div>
                      <div className="text-[10px] text-slate-400">{o.placeOfSupply || "Local"}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                      {o.deliveryDate || "As per schedule"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {o.items?.length || 0} products
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                      {o.currency} {Number(o.totalAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        o.status === "DRAFT" ? "bg-slate-700 text-slate-300" :
                        o.status === "CONFIRMED" ? "bg-blue-500/20 text-blue-300 border border-blue-500/40" :
                        o.status === "READY" ? "bg-purple-500/20 text-purple-300 border border-purple-500/40" :
                        o.status === "DISPATCHED" ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" :
                        "bg-amber-500/20 text-amber-300"
                      }`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setSelectedOrder(o)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold"
                        >
                          Details
                        </button>

                        {canManage && o.status === "DRAFT" && (
                          <button
                            onClick={() => handleConfirmOrder(o)}
                            disabled={confirmingId === o.id}
                            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black uppercase tracking-wider"
                          >
                            {confirmingId === o.id ? "Checking..." : "Confirm & Reserve"}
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

      {/* ── Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-3xl shadow-2xl my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>➕ New Sales Order</span>
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Customer / Buyer *</label>
                  <select
                    required
                    value={newOrder.customerId}
                    onChange={(e) => handleCustomerSelect(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="">-- Choose Buyer --</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.companyName} ({c.customerType})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Order Type</label>
                  <input
                    type="text"
                    readOnly
                    value={newOrder.orderType}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Currency</label>
                  <input
                    type="text"
                    readOnly
                    value={newOrder.currency}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Warehouse (FG Stock)</label>
                  <select
                    value={newOrder.warehouseId}
                    onChange={(e) => setNewOrder({ ...newOrder, warehouseId: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Delivery Target Date</label>
                  <input
                    type="date"
                    required
                    value={newOrder.deliveryDate}
                    onChange={(e) => setNewOrder({ ...newOrder, deliveryDate: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Terms</label>
                  <input
                    type="text"
                    value={newOrder.paymentTerms}
                    onChange={(e) => setNewOrder({ ...newOrder, paymentTerms: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider">Order Items</h3>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold"
                  >
                    + Add Product
                  </button>
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {newOrder.items.map((line, idx) => (
                    <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 grid grid-cols-12 gap-2 items-center text-xs">
                      <div className="col-span-6">
                        <select
                          required
                          value={line.productId}
                          onChange={(e) => updateLineItem(idx, "productId", e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold"
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Qty"
                          min="1"
                          value={line.quantity}
                          onChange={(e) => updateLineItem(idx, "quantity", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono text-right"
                        />
                      </div>

                      <div className="col-span-3">
                        <input
                          type="number"
                          placeholder="Rate"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateLineItem(idx, "unitPrice", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono text-right"
                        />
                      </div>

                      <div className="col-span-1 text-center">
                        {newOrder.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeLineItem(idx)}
                            className="text-rose-400 font-bold"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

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
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Create Sales Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-2xl shadow-2xl">
            <div className="flex justify-between items-start pb-4 border-b border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-amber-400">ORDER #{selectedOrder.orderNumber}</span>
                <h2 className="text-lg font-black text-slate-100">{selectedOrder.customerName}</h2>
                <p className="text-xs text-slate-400">Type: {selectedOrder.orderType} | Status: {selectedOrder.status}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <div className="my-4 space-y-3">
              <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider">Item Fulfillment Progress</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {selectedOrder.items?.map((it, idx) => (
                  <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                    <div className="flex justify-between font-bold text-slate-200">
                      <span>{it.productName} ({it.sku})</span>
                      <span>{selectedOrder.currency} {it.lineTotal}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-2 text-[11px] font-mono">
                      <div className="bg-slate-900 p-2 rounded text-slate-400">
                        Ordered: <strong className="text-slate-200">{it.quantity}</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded text-blue-400">
                        Reserved: <strong>{it.quantityReserved || 0}</strong>
                      </div>
                      <div className="bg-slate-900 p-2 rounded text-emerald-400">
                        Dispatched: <strong>{it.quantityDispatched || 0}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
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
