import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getPackingLists,
  createPackingList,
  calculateSingleCartonCBM,
  calculateCartonGroupTotals
} from "../services/packingService";
import { getSalesOrders } from "../services/salesOrderService";
import { getCustomers } from "../services/crmService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function PackingLists() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Inventory", "Sales"].includes(role);

  const [packingLists, setPackingLists] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // View Printable Modal
  const [viewingList, setViewingList] = useState(null);

  const [newPackingList, setNewPackingList] = useState({
    salesOrderId: "",
    shippingMarks: "MADE IN INDIA / FRAGILE / TOP",
    portOfLoading: "INIXY1 - Mundra Port",
    portOfDischarge: "",
    destinationCountry: "United States",
    notes: "",
    cartons: [
      {
        cartonRange: "C-01 to C-10",
        cartonCount: 10,
        packageType: "7-Ply Heavy Corrugated Carton",
        productDescription: "Handcrafted Blue Pottery Ceramic Vases",
        piecesPerCarton: 12,
        lengthCm: 50,
        widthCm: 40,
        heightCm: 30,
        netWeightPerCartonKg: 14.5,
        grossWeightPerCartonKg: 16.0
      }
    ]
  });

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [plData, soData, custData] = await Promise.all([
        getPackingLists(tenantId),
        getSalesOrders(tenantId),
        getCustomers(tenantId)
      ]);
      setPackingLists(plData);
      setSalesOrders(soData);
      setCustomers(custData);
    } catch (err) {
      console.error("Error loading packing lists:", err);
      setErrorToast("Failed to load packing lists.");
    } finally {
      setLoading(false);
    }
  };

  const addCartonRow = () => {
    setNewPackingList(prev => ({
      ...prev,
      cartons: [
        ...prev.cartons,
        {
          cartonRange: `C-${prev.cartons.length * 10 + 1} to C-${(prev.cartons.length + 1) * 10}`,
          cartonCount: 10,
          packageType: "7-Ply Heavy Corrugated Carton",
          productDescription: "Handicrafts Item",
          piecesPerCarton: 10,
          lengthCm: 45,
          widthCm: 35,
          heightCm: 30,
          netWeightPerCartonKg: 12.0,
          grossWeightPerCartonKg: 13.5
        }
      ]
    }));
  };

  const removeCartonRow = (index) => {
    setNewPackingList(prev => {
      const updated = [...prev.cartons];
      updated.splice(index, 1);
      return { ...prev, cartons: updated };
    });
  };

  const updateCartonField = (index, field, value) => {
    setNewPackingList(prev => {
      const updated = [...prev.cartons];
      updated[index][field] = value;
      return { ...prev, cartons: updated };
    });
  };

  const handleCreatePackingList = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setErrorToast("");

    try {
      const so = salesOrders.find(s => s.id === newPackingList.salesOrderId);
      await createPackingList(tenantId, {
        ...newPackingList,
        orderNumber: so?.orderNumber || "",
        customerId: so?.customerId || "",
        customerName: so?.customerName || "Export Buyer"
      }, user);

      setSuccessToast("Packing List & CBM calculation record generated.");
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating packing list:", err);
      setErrorToast(err.message || "Failed to create packing list.");
    } finally {
      setSaving(false);
    }
  };

  const currentTotals = calculateCartonGroupTotals(newPackingList.cartons);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Export Packaging & CBM Calculator"
        description="Volumetric CBM calculator (L × W × H / 1,000,000), carton-wise breakdown, tare/gross weights and printable export packing lists."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold"
            >
              + Generate Packing List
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

      {/* ── Packing Lists Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : packingLists.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No packing lists created"
              description="Create packing lists to calculate carton volume and print export manifest documents."
              action={
                canManage && (
                  <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                    + Generate First Packing List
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
                  <th className="py-3 px-4">Packing List #</th>
                  <th className="py-3 px-4">Sales Order #</th>
                  <th className="py-3 px-4">Buyer / Destination</th>
                  <th className="py-3 px-4 text-right">Total Cartons</th>
                  <th className="py-3 px-4 text-right">Total Pieces</th>
                  <th className="py-3 px-4 text-right">Gross Weight</th>
                  <th className="py-3 px-4 text-right">Total CBM</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {packingLists.map(pl => (
                  <tr key={pl.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-amber-400">
                      {pl.packingListNumber}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-200">
                      {pl.orderNumber || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-100">{pl.customerName}</div>
                      <div className="text-[10px] text-slate-400">{pl.destinationCountry || pl.portOfDischarge}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-blue-400">
                      {pl.totals?.totalPackages || 0} pkgs
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {pl.totals?.totalPieces || 0} pcs
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {pl.totals?.totalGrossWeightKg || 0} kg
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-purple-400 text-sm">
                      {pl.totals?.totalCbm || 0} m³
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setViewingList(pl)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                      >
                        Print / View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Create Modal with CBM Calculator */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-4xl shadow-2xl my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>📦 Generate Export Packing List & CBM Calculator</span>
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePackingList} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Sales Order Reference *</label>
                  <select
                    required
                    value={newPackingList.salesOrderId}
                    onChange={(e) => {
                      const so = salesOrders.find(s => s.id === e.target.value);
                      setNewPackingList({
                        ...newPackingList,
                        salesOrderId: e.target.value,
                        portOfLoading: so?.portOfLoading || newPackingList.portOfLoading,
                        portOfDischarge: so?.portOfDischarge || ""
                      });
                    }}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="">-- Choose Sales Order --</option>
                    {salesOrders.map(so => (
                      <option key={so.id} value={so.id}>
                        {so.orderNumber} - {so.customerName} ({so.orderType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Port of Loading</label>
                  <input
                    type="text"
                    value={newPackingList.portOfLoading}
                    onChange={(e) => setNewPackingList({ ...newPackingList, portOfLoading: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Destination Country / Port</label>
                  <input
                    type="text"
                    value={newPackingList.destinationCountry}
                    onChange={(e) => setNewPackingList({ ...newPackingList, destinationCountry: e.target.value })}
                    placeholder="e.g. USA / Port of Hamburg"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>
              </div>

              {/* Carton Breakdown Rows */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider">Carton Volumetric Breakdown</h3>
                  <button
                    type="button"
                    onClick={addCartonRow}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold"
                  >
                    + Add Carton Group
                  </button>
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {newPackingList.cartons.map((c, idx) => {
                    const singleCbm = calculateSingleCartonCBM(c.lengthCm, c.widthCm, c.heightCm);
                    const lineCbm = (singleCbm * (Number(c.cartonCount) || 1)).toFixed(4);

                    return (
                      <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <div className="col-span-3">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Carton Range</label>
                            <input
                              type="text"
                              value={c.cartonRange}
                              onChange={(e) => updateCartonField(idx, "cartonRange", e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Carton Count</label>
                            <input
                              type="number"
                              min="1"
                              value={c.cartonCount}
                              onChange={(e) => updateCartonField(idx, "cartonCount", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>

                          <div className="col-span-5">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Product Description</label>
                            <input
                              type="text"
                              value={c.productDescription}
                              onChange={(e) => updateCartonField(idx, "productDescription", e.target.value)}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 text-xs"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Pcs / Carton</label>
                            <input
                              type="number"
                              value={c.piecesPerCarton}
                              onChange={(e) => updateCartonField(idx, "piecesPerCarton", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>
                        </div>

                        {/* Dimensions & CBM */}
                        <div className="grid grid-cols-12 gap-2 items-center pt-1 border-t border-slate-900">
                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Length (cm)</label>
                            <input
                              type="number"
                              value={c.lengthCm}
                              onChange={(e) => updateCartonField(idx, "lengthCm", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Width (cm)</label>
                            <input
                              type="number"
                              value={c.widthCm}
                              onChange={(e) => updateCartonField(idx, "widthCm", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Height (cm)</label>
                            <input
                              type="number"
                              value={c.heightCm}
                              onChange={(e) => updateCartonField(idx, "heightCm", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase font-bold">Gross Wt (kg)</label>
                            <input
                              type="number"
                              step="0.1"
                              value={c.grossWeightPerCartonKg}
                              onChange={(e) => updateCartonField(idx, "grossWeightPerCartonKg", Number(e.target.value))}
                              className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs text-right"
                            />
                          </div>

                          <div className="col-span-3 text-right">
                            <div className="text-[10px] text-slate-400 uppercase font-bold">Calculated CBM</div>
                            <div className="font-mono font-black text-purple-400 text-xs">
                              {lineCbm} m³
                            </div>
                          </div>

                          <div className="col-span-1 text-center">
                            {newPackingList.cartons.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeCartonRow(idx)}
                                className="text-rose-400 hover:text-rose-300 font-bold"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Volumetric Summary Footer */}
                <div className="p-4 mt-3 bg-slate-950/80 rounded-2xl border border-purple-500/30 grid grid-cols-4 gap-4 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Total Cartons:</span>
                    <span className="text-base font-bold text-slate-100">{currentTotals.totalPackages} pkgs</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Total Pieces:</span>
                    <span className="text-base font-bold text-slate-100">{currentTotals.totalPieces} pcs</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Total Gross Wt:</span>
                    <span className="text-base font-bold text-slate-100">{currentTotals.totalGrossWeightKg} kg</span>
                  </div>
                  <div>
                    <span className="text-purple-400 block text-[10px] uppercase font-bold">Total Volume (CBM):</span>
                    <span className="text-lg font-black text-purple-400">{currentTotals.totalCbm} m³</span>
                  </div>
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
                  disabled={saving || !newPackingList.salesOrderId}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {saving ? "Calculating..." : "Save Packing List"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Printable Packing List Modal */}
      {viewingList && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-3xl p-8 w-full max-w-4xl shadow-2xl my-8 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-wider text-slate-900">EXPORT PACKING LIST</h2>
                <p className="text-xs text-slate-500 font-mono font-bold mt-1">Doc No: {viewingList.packingListNumber}</p>
                <p className="text-[11px] text-slate-500">Date: {new Date(viewingList.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <h3 className="text-sm font-bold text-slate-900">{tenant?.name || "Handicraft Exports"}</h3>
                <p className="text-[10px] text-slate-600">Port of Loading: {viewingList.portOfLoading}</p>
                <p className="text-[10px] text-slate-600">Destination: {viewingList.destinationCountry}</p>
              </div>
            </div>

            <div className="my-4 p-3 bg-slate-50 rounded-xl text-xs flex justify-between">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Consignee / Buyer:</p>
                <p className="font-bold text-slate-900">{viewingList.customerName}</p>
                <p className="text-[11px] text-slate-600">Order Ref: {viewingList.orderNumber}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-500 uppercase font-bold">Shipping Marks:</p>
                <p className="font-mono text-[11px] text-slate-700">{viewingList.shippingMarks || "MADE IN INDIA"}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden my-4">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-2 border-b">Carton Nos</th>
                  <th className="p-2 border-b">Description of Goods</th>
                  <th className="p-2 border-b text-right">Cartons</th>
                  <th className="p-2 border-b text-right">Pcs/Ctn</th>
                  <th className="p-2 border-b text-right">Total Pcs</th>
                  <th className="p-2 border-b text-right">Dimensions (cm)</th>
                  <th className="p-2 border-b text-right">Gross Wt</th>
                  <th className="p-2 border-b text-right">CBM (m³)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingList.cartons?.map((c, idx) => {
                  const lineCbm = calculateSingleCartonCBM(c.lengthCm, c.widthCm, c.heightCm) * (c.cartonCount || 1);
                  return (
                    <tr key={idx}>
                      <td className="p-2 font-mono font-bold text-slate-800">{c.cartonRange}</td>
                      <td className="p-2 text-slate-700">{c.productDescription}</td>
                      <td className="p-2 text-right font-mono">{c.cartonCount}</td>
                      <td className="p-2 text-right font-mono">{c.piecesPerCarton}</td>
                      <td className="p-2 text-right font-mono font-bold">{(c.cartonCount || 1) * (c.piecesPerCarton || 0)}</td>
                      <td className="p-2 text-right font-mono text-[11px]">{c.lengthCm}×{c.widthCm}×{c.heightCm}</td>
                      <td className="p-2 text-right font-mono">{((c.grossWeightPerCartonKg || 0) * (c.cartonCount || 1)).toFixed(1)} kg</td>
                      <td className="p-2 text-right font-mono font-bold">{lineCbm.toFixed(4)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="flex justify-end p-4 bg-slate-100 rounded-xl text-xs font-mono font-bold space-x-6">
              <div>Total Cartons: {viewingList.totals?.totalPackages}</div>
              <div>Total Pcs: {viewingList.totals?.totalPieces}</div>
              <div>Total Gross: {viewingList.totals?.totalGrossWeightKg} kg</div>
              <div className="text-purple-700 text-sm">Total Volume: {viewingList.totals?.totalCbm} CBM</div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-200 flex justify-between items-end text-xs text-slate-600">
              <div>
                <p className="font-bold">Packed & Inspected By</p>
                <p className="text-[10px] text-slate-400 mt-6">Quality & Packing Dept</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-xs"
                >
                  Print Packing List
                </button>
                <button
                  onClick={() => setViewingList(null)}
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
