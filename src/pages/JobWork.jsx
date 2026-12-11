import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getJobWorkers,
  createJobWorker,
  getJobWorkOrders,
  issueJobWork,
  receiveJobWork,
  getJobWorkReceipts,
  JOB_WORK_PROCESSES
} from "../services/jobWorkService";
import { getProductionOrders } from "../services/productionService";
import { getRawMaterials } from "../services/rawMaterialService";
import { getWarehouses } from "../services/warehouseService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatusBadge,
  StatCard,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function JobWork() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Production"].includes(role);

  const [loading, setLoading] = useState(true);
  const [jobWorkers, setJobWorkers] = useState([]);
  const [jobWorkOrders, setJobWorkOrders] = useState([]);
  const [productionOrders, setProductionOrders] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [receipts, setReceipts] = useState([]);

  // Active Tab
  const [activeTab, setActiveTab] = useState("orders"); // 'orders' | 'contractors' | 'receipts'

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Subcontractor Modal
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [newWorker, setNewWorker] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    email: "",
    gstin: "",
    processes: ["High Relief Hand Carving"],
    address: "",
    city: "Saharanpur",
    state: "Uttar Pradesh"
  });
  const [savingWorker, setSavingWorker] = useState(false);

  // Issue Job Work Modal
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [issueData, setIssueData] = useState({
    jobWorkerId: "",
    orderId: "",
    processName: "High Relief Hand Carving",
    rawMaterialId: "",
    warehouseId: "WH-MAIN",
    quantityIssued: 50,
    ratePerUnit: 120,
    deliveryChallanNumber: `DC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    expectedCompletionDate: ""
  });
  const [issuing, setIssuing] = useState(false);

  // Receive Job Work Modal
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [selectedJwOrder, setSelectedJwOrder] = useState(null);
  const [receiveData, setReceiveData] = useState({
    receivedQuantity: 10,
    acceptedQuantity: 10,
    rejectedQuantity: 0,
    scrapReturnedQuantity: 0,
    contractorInvoiceNumber: ""
  });
  const [receiving, setReceiving] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    loadJobWorkData();
  }, [tenantId]);

  const loadJobWorkData = async () => {
    setLoading(true);
    try {
      const [workersData, jwOrdersData, prodOrdersData, materialsData, whData, recsData] =
        await Promise.all([
          getJobWorkers(tenantId),
          getJobWorkOrders(tenantId),
          getProductionOrders(tenantId),
          getRawMaterials(tenantId),
          getWarehouses(tenantId),
          getJobWorkReceipts(tenantId)
        ]);

      setJobWorkers(workersData);
      setJobWorkOrders(jwOrdersData);
      setProductionOrders(prodOrdersData);
      setRawMaterials(materialsData);
      setWarehouses(whData);
      setReceipts(recsData);
    } catch (err) {
      console.error("Error loading job work data:", err);
      setErrorToast("Failed to load subcontractor workflows.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWorker = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingWorker(true);
    setErrorToast("");

    try {
      await createJobWorker(tenantId, newWorker);
      setSuccessToast(`Subcontractor workshop '${newWorker.name}' registered.`);
      setIsWorkerModalOpen(false);
      setNewWorker({
        name: "",
        contactPerson: "",
        phone: "",
        email: "",
        gstin: "",
        processes: ["High Relief Hand Carving"],
        address: "",
        city: "Saharanpur",
        state: "Uttar Pradesh"
      });
      loadJobWorkData();
    } catch (err) {
      console.error("Error creating subcontractor:", err);
      setErrorToast(err.message || "Failed to register subcontractor.");
    } finally {
      setSavingWorker(false);
    }
  };

  const handleIssueJobWork = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setIssuing(true);
    setErrorToast("");

    try {
      await issueJobWork({
        jobWorkerId: issueData.jobWorkerId,
        orderId: issueData.orderId,
        processName: issueData.processName,
        rawMaterialId: issueData.rawMaterialId,
        warehouseId: issueData.warehouseId,
        quantityIssued: Number(issueData.quantityIssued),
        deliveryChallanNumber: issueData.deliveryChallanNumber,
        ratePerUnit: Number(issueData.ratePerUnit),
        expectedCompletionDate: issueData.expectedCompletionDate
      });

      setSuccessToast(`Delivery Challan #${issueData.deliveryChallanNumber} issued to contractor.`);
      setIsIssueModalOpen(false);
      loadJobWorkData();
    } catch (err) {
      console.error("Error issuing job work:", err);
      setErrorToast(err.message || "Failed to issue material for job work.");
    } finally {
      setIssuing(false);
    }
  };

  const openReceiveModal = (jwOrder) => {
    setSelectedJwOrder(jwOrder);
    const remaining = (jwOrder.quantityIssued || 0) - (jwOrder.quantityReceived || 0);
    setReceiveData({
      receivedQuantity: remaining > 0 ? remaining : 0,
      acceptedQuantity: remaining > 0 ? remaining : 0,
      rejectedQuantity: 0,
      scrapReturnedQuantity: 0,
      contractorInvoiceNumber: ""
    });
    setIsReceiveModalOpen(true);
  };

  const handleReceiveJobWork = async (e) => {
    e.preventDefault();
    if (!canManage || !selectedJwOrder) return;
    setReceiving(true);
    setErrorToast("");

    try {
      const accepted = Number(receiveData.acceptedQuantity) || 0;
      const rejected = Number(receiveData.rejectedQuantity) || 0;
      const totalReceived = accepted + rejected;
      if (totalReceived <= 0) {
        throw new Error("Accepted or rejected quantity must be greater than 0.");
      }

      const result = await receiveJobWork({
        jobWorkOrderId: selectedJwOrder.id,
        receivedQuantity: totalReceived,
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        scrapReturnedQuantity: Number(receiveData.scrapReturnedQuantity) || 0,
        contractorInvoiceNumber: receiveData.contractorInvoiceNumber
      });

      setSuccessToast(
        `Job work received: ${result.acceptedQuantity ?? accepted} accepted units @ ₹${selectedJwOrder.ratePerUnit ?? 0} = ₹${result.contractorCharges ?? 0} charges recorded.`
      );
      setIsReceiveModalOpen(false);
      loadJobWorkData();
    } catch (err) {
      console.error("Error receiving job work:", err);
      setErrorToast(err.message || "Failed to receive goods from subcontractor.");
    } finally {
      setReceiving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="External Job Work & Subcontractors"
        description="Delivery challans, out-of-plant material tracking, scrap reconciliation & contractor billing"
        actions={
          canManage && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setIsWorkerModalOpen(true)}
                className="text-xs font-bold"
              >
                + Subcontractor Profile
              </Button>
              <Button
                variant="primary"
                onClick={() => setIsIssueModalOpen(true)}
                className="text-xs font-bold"
              >
                + Issue Delivery Challan
              </Button>
            </div>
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

      {/* ── Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-xs font-bold uppercase tracking-wider overflow-x-auto">
        <button
          onClick={() => setActiveTab("orders")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "orders"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📋</span> Active Challans & Orders ({jobWorkOrders.length})
        </button>
        <button
          onClick={() => setActiveTab("contractors")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "contractors"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>🏭</span> Subcontractors ({jobWorkers.length})
        </button>
        <button
          onClick={() => setActiveTab("receipts")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "receipts"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📦</span> Receipt Audit Log ({receipts.length})
        </button>
      </div>

      {/* ── Tab 1: Job Work Orders */}
      {activeTab === "orders" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500 font-bold">
              Loading subcontractor orders...
            </div>
          ) : jobWorkOrders.length === 0 ? (
            <div className="py-16 text-center">
              <span className="text-4xl block mb-2">🚚</span>
              <p className="text-xs font-bold text-slate-300">No external job work orders issued</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Dispatch raw stock to external carvers or electroplaters with delivery challans.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">Challan #</th>
                    <th className="py-3 px-4">Subcontractor</th>
                    <th className="py-3 px-4">Process</th>
                    <th className="py-3 px-4">Material Issued</th>
                    <th className="py-3 px-4">Rate (₹/Unit)</th>
                    <th className="py-3 px-4">Received / Issued</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {jobWorkOrders.map((jw) => (
                    <tr key={jw.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3 px-4 font-mono font-bold text-orange-400">
                        {jw.deliveryChallanNumber || jw.id.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">{jw.jobWorkerName}</div>
                        <div className="text-[10px] text-slate-500">Exp: {jw.expectedCompletionDate || "N/A"}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 text-[10px] font-semibold border border-blue-500/20">
                          {jw.processName}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-200">
                        {jw.quantityIssued} Units
                      </td>
                      <td className="py-3 px-4 font-mono text-emerald-400 font-bold">
                        ₹{jw.ratePerUnit || 0}
                      </td>
                      <td className="py-3 px-4 text-[11px]">
                        <span className="text-emerald-400 font-bold">{jw.quantityAccepted || 0}</span> /{" "}
                        <span className="text-slate-400">{jw.quantityIssued}</span>
                        {jw.quantityRejected > 0 && (
                          <span className="text-rose-400 block text-[10px]">({jw.quantityRejected} rejected)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                          jw.status === "COMPLETED"
                            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                            : jw.status === "PARTIALLY_RECEIVED"
                            ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                            : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                        }`}>
                          {jw.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManage && jw.status !== "COMPLETED" && (
                          <button
                            onClick={() => openReceiveModal(jw)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Receive Goods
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

      {/* ── Tab 2: Subcontractors Directory */}
      {activeTab === "contractors" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobWorkers.map((worker) => (
            <div key={worker.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">{worker.name}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-black">
                  {worker.status}
                </span>
              </div>
              <div className="text-xs text-slate-400 space-y-1">
                <div>👤 {worker.contactPerson || "Proprietor"}</div>
                <div>📞 {worker.phone || "No phone"}</div>
                {worker.gstin && <div className="font-mono text-[11px] text-amber-400">GSTIN: {worker.gstin}</div>}
                <div>📍 {worker.city}, {worker.state}</div>
              </div>
              <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-1">
                {worker.processes?.map((p, idx) => (
                  <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Tab 3: Receipts Audit Log */}
      {activeTab === "receipts" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Subcontractor</th>
                <th className="py-3 px-4">Accepted</th>
                <th className="py-3 px-4">Rejected</th>
                <th className="py-3 px-4">Scrap Returned</th>
                <th className="py-3 px-4">Contractor Charges</th>
                <th className="py-3 px-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {receipts.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-bold text-white">{r.jobWorkerName}</td>
                  <td className="py-3 px-4 text-emerald-400 font-bold">{r.acceptedQuantity}</td>
                  <td className="py-3 px-4 text-rose-400">{r.rejectedQuantity || 0}</td>
                  <td className="py-3 px-4 text-slate-300">{r.scrapReturnedQuantity || 0}</td>
                  <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                    ₹{r.contractorCharges?.toFixed(2) || "0.00"}
                  </td>
                  <td className="py-3 px-4 text-slate-500 text-[10px]">{new Date(r.timestamp).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Modal: Create Subcontractor */}
      {isWorkerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>➕</span> Add Subcontractor Profile
              </h2>
              <button
                onClick={() => setIsWorkerModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateWorker} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Workshop / Firm Name *</label>
                  <input
                    type="text"
                    required
                    value={newWorker.name}
                    onChange={(e) => setNewWorker({ ...newWorker, name: e.target.value })}
                    placeholder="e.g. Royal Woodcrafts Workshop"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={newWorker.contactPerson}
                    onChange={(e) => setNewWorker({ ...newWorker, contactPerson: e.target.value })}
                    placeholder="e.g. Master Ustad"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    value={newWorker.phone}
                    onChange={(e) => setNewWorker({ ...newWorker, phone: e.target.value })}
                    placeholder="e.g. +91 9988776655"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={newWorker.gstin}
                    onChange={(e) => setNewWorker({ ...newWorker, gstin: e.target.value })}
                    placeholder="09AAAAA0000A1Z5"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">City</label>
                  <input
                    type="text"
                    value={newWorker.city}
                    onChange={(e) => setNewWorker({ ...newWorker, city: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">State</label>
                  <input
                    type="text"
                    value={newWorker.state}
                    onChange={(e) => setNewWorker({ ...newWorker, state: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Processes Offered</label>
                <select
                  multiple
                  value={newWorker.processes}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, o => o.value);
                    setNewWorker({ ...newWorker, processes: selected });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 h-24"
                >
                  {JOB_WORK_PROCESSES.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsWorkerModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWorker}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-bold transition shadow-lg shadow-blue-500/20"
                >
                  {savingWorker ? "Saving..." : "Save Subcontractor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Issue Delivery Challan */}
      {isIssueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🚚</span> Issue Delivery Challan for External Work
              </h2>
              <button
                onClick={() => setIsIssueModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssueJobWork} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Subcontractor *</label>
                  <select
                    required
                    value={issueData.jobWorkerId}
                    onChange={(e) => setIssueData({ ...issueData, jobWorkerId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Select contractor...</option>
                    {jobWorkers.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.city})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Linked Production Run</label>
                  <select
                    value={issueData.orderId}
                    onChange={(e) => setIssueData({ ...issueData, orderId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Independent job work</option>
                    {productionOrders.map(o => (
                      <option key={o.id} value={o.id}>
                        #{o.orderNumber} - {o.productName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">External Craft Process *</label>
                  <select
                    value={issueData.processName}
                    onChange={(e) => setIssueData({ ...issueData, processName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    {JOB_WORK_PROCESSES.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Raw Material Issued *</label>
                  <select
                    required
                    value={issueData.rawMaterialId}
                    onChange={(e) => setIssueData({ ...issueData, rawMaterialId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Select stock item...</option>
                    {rawMaterials.map(m => (
                      <option key={m.id} value={m.id}>{m.name} ({m.stockUnit})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Quantity Issued *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={issueData.quantityIssued}
                    onChange={(e) => setIssueData({ ...issueData, quantityIssued: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rate (₹ / unit)</label>
                  <input
                    type="number"
                    min="0"
                    value={issueData.ratePerUnit}
                    onChange={(e) => setIssueData({ ...issueData, ratePerUnit: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Source Warehouse</label>
                  <select
                    value={issueData.warehouseId}
                    onChange={(e) => setIssueData({ ...issueData, warehouseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Delivery Challan No. *</label>
                  <input
                    type="text"
                    required
                    value={issueData.deliveryChallanNumber}
                    onChange={(e) => setIssueData({ ...issueData, deliveryChallanNumber: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Target Return Date</label>
                  <input
                    type="date"
                    value={issueData.expectedCompletionDate}
                    onChange={(e) => setIssueData({ ...issueData, expectedCompletionDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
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
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition shadow-lg shadow-orange-500/20"
                >
                  {issuing ? "Generating Challan..." : "Issue Challan & Dispatch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Receive Job Work Goods */}
      {isReceiveModalOpen && selectedJwOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>📦</span> Receive Goods: Challan #{selectedJwOrder.deliveryChallanNumber}
              </h2>
              <button
                onClick={() => setIsReceiveModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReceiveJobWork} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Accepted Units *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={receiveData.acceptedQuantity}
                    onChange={(e) => setReceiveData({ ...receiveData, acceptedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rejected Units</label>
                  <input
                    type="number"
                    min="0"
                    value={receiveData.rejectedQuantity}
                    onChange={(e) => setReceiveData({ ...receiveData, rejectedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Scrap Returned (kg/pcs)</label>
                  <input
                    type="number"
                    min="0"
                    value={receiveData.scrapReturnedQuantity}
                    onChange={(e) => setReceiveData({ ...receiveData, scrapReturnedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Contractor Bill #</label>
                  <input
                    type="text"
                    value={receiveData.contractorInvoiceNumber}
                    onChange={(e) => setReceiveData({ ...receiveData, contractorInvoiceNumber: e.target.value })}
                    placeholder="INV-9988"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-blue-300 flex justify-between items-center">
                <span>Calculated Contractor Bill:</span>
                <span className="font-mono font-bold text-sm">
                  ₹{(Number(receiveData.acceptedQuantity || 0) * (selectedJwOrder.ratePerUnit || 0)).toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReceiveModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={receiving}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {receiving ? "Processing..." : "Confirm Receipt & Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
