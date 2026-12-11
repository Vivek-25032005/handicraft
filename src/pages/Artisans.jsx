import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getArtisans,
  createArtisan,
  updateArtisan,
  logArtisanWork,
  getArtisanWorkLogs,
  recordArtisanSettlement,
  getArtisanSettlements,
  ARTISAN_SKILLS,
  EMPLOYMENT_TYPES
} from "../services/artisanService";
import { getProductionOrders, DEFAULT_PRODUCTION_STAGES } from "../services/productionService";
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

export default function Artisans() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Production"].includes(role);
  const canSettle = ["Owner", "Admin", "Manager", "Accounts"].includes(role);

  const [loading, setLoading] = useState(true);
  const [artisans, setArtisans] = useState([]);
  const [orders, setOrders] = useState([]);
  const [workLogs, setWorkLogs] = useState([]);
  const [settlements, setSettlements] = useState([]);

  // Search & Filter
  const [searchFilter, setSearchFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("All");

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Register Artisan Modal
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [newArtisan, setNewArtisan] = useState({
    name: "",
    phone: "",
    aadhaarOrId: "",
    skills: ["Master Wood Carving"],
    employmentType: "PIECE_RATE",
    pieceRate: 150,
    dailyRate: 600,
    assignedFactory: "Unit 1",
    notes: ""
  });
  const [savingArtisan, setSavingArtisan] = useState(false);

  // Log Work Modal
  const [isLogWorkModalOpen, setIsLogWorkModalOpen] = useState(false);
  const [selectedArtisanForWork, setSelectedArtisanForWork] = useState(null);
  const [workLogData, setWorkLogData] = useState({
    orderId: "",
    stageId: "stage-carving",
    stageName: "Hand Carving & Artisanal Turning",
    piecesCompleted: 10,
    piecesAccepted: 10,
    piecesRejected: 0,
    reworkNotes: ""
  });
  const [submittingWork, setSubmittingWork] = useState(false);

  // Settlement / Advance Modal
  const [isSettlementModalOpen, setIsSettlementModalOpen] = useState(false);
  const [selectedArtisanForSettlement, setSelectedArtisanForSettlement] = useState(null);
  const [settlementData, setSettlementData] = useState({
    type: "SETTLEMENT",
    amount: "",
    paymentMode: "CASH",
    referenceNotes: ""
  });
  const [submittingSettlement, setSubmittingSettlement] = useState(false);

  // View Work & Payment History Drawer
  const [inspectingArtisan, setInspectingArtisan] = useState(null);

  useEffect(() => {
    if (!tenantId) return;
    loadArtisanData();
  }, [tenantId]);

  const loadArtisanData = async () => {
    setLoading(true);
    try {
      const [artData, ordData, logsData, settsData] = await Promise.all([
        getArtisans(tenantId),
        getProductionOrders(tenantId),
        getArtisanWorkLogs(tenantId),
        getArtisanSettlements(tenantId)
      ]);

      setArtisans(artData);
      setOrders(ordData);
      setWorkLogs(logsData);
      setSettlements(settsData);
    } catch (err) {
      console.error("Error loading artisan management data:", err);
      setErrorToast("Failed to load artisans.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterArtisan = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingArtisan(true);
    setErrorToast("");

    try {
      await createArtisan(tenantId, newArtisan);
      setSuccessToast(`Karigar '${newArtisan.name}' registered.`);
      setIsRegisterModalOpen(false);
      setNewArtisan({
        name: "",
        phone: "",
        aadhaarOrId: "",
        skills: ["Master Wood Carving"],
        employmentType: "PIECE_RATE",
        pieceRate: 150,
        dailyRate: 600,
        assignedFactory: "Unit 1",
        notes: ""
      });
      loadArtisanData();
    } catch (err) {
      console.error("Error registering artisan:", err);
      setErrorToast(err.message || "Failed to register artisan.");
    } finally {
      setSavingArtisan(false);
    }
  };

  const openLogWork = (artisan) => {
    setSelectedArtisanForWork(artisan);
    setWorkLogData({
      orderId: orders[0]?.id || "",
      stageId: "stage-carving",
      stageName: "Hand Carving & Artisanal Turning",
      piecesCompleted: 10,
      piecesAccepted: 10,
      piecesRejected: 0,
      reworkNotes: ""
    });
    setIsLogWorkModalOpen(true);
  };

  const handleLogWork = async (e) => {
    e.preventDefault();
    if (!canManage || !selectedArtisanForWork) return;
    setSubmittingWork(true);
    setErrorToast("");

    try {
      const result = await logArtisanWork({
        orderId: workLogData.orderId,
        artisanId: selectedArtisanForWork.id,
        stageId: workLogData.stageId,
        stageName: workLogData.stageName,
        piecesCompleted: Number(workLogData.piecesCompleted),
        piecesAccepted: Number(workLogData.piecesAccepted),
        piecesRejected: Number(workLogData.piecesRejected),
        reworkNotes: workLogData.reworkNotes
      });

      setSuccessToast(
        `Work logged: ${result.piecesAccepted} accepted pieces @ ₹${result.pieceRate} = ₹${result.earnedWages} credited.`
      );
      setIsLogWorkModalOpen(false);
      loadArtisanData();
    } catch (err) {
      console.error("Error logging artisan work:", err);
      setErrorToast(err.message || "Failed to log work.");
    } finally {
      setSubmittingWork(false);
    }
  };

  const openSettlement = (artisan) => {
    setSelectedArtisanForSettlement(artisan);
    setSettlementData({
      type: "SETTLEMENT",
      amount: artisan.outstandingBalance > 0 ? artisan.outstandingBalance : "",
      paymentMode: "CASH",
      referenceNotes: ""
    });
    setIsSettlementModalOpen(true);
  };

  const handleRecordSettlement = async (e) => {
    e.preventDefault();
    if (!canSettle || !selectedArtisanForSettlement) return;
    setSubmittingSettlement(true);
    setErrorToast("");

    try {
      await recordArtisanSettlement(
        tenantId,
        selectedArtisanForSettlement.id,
        settlementData,
        user?.uid
      );

      setSuccessToast(`Payment transaction of ₹${settlementData.amount} recorded.`);
      setIsSettlementModalOpen(false);
      loadArtisanData();
    } catch (err) {
      console.error("Error recording settlement:", err);
      setErrorToast(err.message || "Failed to record payment.");
    } finally {
      setSubmittingSettlement(false);
    }
  };

  // Filtered list
  const filteredArtisans = artisans.filter(a => {
    if (skillFilter !== "All" && !a.skills?.includes(skillFilter)) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const match =
        (a.name && a.name.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q)) ||
        (a.assignedFactory && a.assignedFactory.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Artisans & Karigars"
        description="Piece-rate wage calculations, work completion ledgers, advances and payouts"
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsRegisterModalOpen(true)}
              className="text-xs font-bold"
            >
              + Register New Karigar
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

      {/* ── Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="w-full md:w-80">
          <SearchField
            placeholder="Search Artisan Name, Phone, Factory..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            onClear={() => setSearchFilter("")}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <Select
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            className="w-full md:w-48 text-xs"
          >
            <option value="All">All Craft Skills</option>
            {ARTISAN_SKILLS.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* ── Artisans Directory Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : filteredArtisans.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No karigars registered yet"
              description="Add your master artisans, wood carvers, lathe turners, and polishers to track wages and piece work."
              action={
                canManage && (
                  <Button variant="primary" onClick={() => setIsRegisterModalOpen(true)}>
                    + Register First Karigar
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Artisan Name</th>
                  <th className="py-3 px-4">Primary Skills</th>
                  <th className="py-3 px-4">Rate Structure</th>
                  <th className="py-3 px-4">Total Output</th>
                  <th className="py-3 px-4">Earned Wages</th>
                  <th className="py-3 px-4">Outstanding Bal</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {filteredArtisans.map((art) => (
                  <tr key={art.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-white flex items-center gap-2">
                        <span>{art.name}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-normal">
                          {art.assignedFactory}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        📞 {art.phone || "No phone"} {art.aadhaarOrId ? `• ID: ${art.aadhaarOrId}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {art.skills?.slice(0, 2).map((sk, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-400 text-[10px] font-semibold border border-cyan-500/20">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">
                        {art.employmentType === "PIECE_RATE" ? (
                          <span className="text-emerald-400">₹{art.pieceRate || 0} / piece</span>
                        ) : (
                          <span className="text-blue-400">₹{art.dailyRate || 0} / day</span>
                        )}
                      </div>
                      <div className="text-[9px] text-slate-500 uppercase font-bold">
                        {art.employmentType}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      <div className="font-bold text-slate-300">
                        {art.totalAcceptedPieces || 0} Accepted
                      </div>
                      <div className="text-[10px] text-rose-400">
                        {art.totalRejectedPieces || 0} Rejected / Scrap
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                      ₹{art.totalEarnedWages?.toFixed(2) || "0.00"}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">
                      <span className={art.outstandingBalance > 0 ? "text-amber-400" : "text-slate-400"}>
                        ₹{art.outstandingBalance?.toFixed(2) || "0.00"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setInspectingArtisan(art)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition"
                        >
                          Ledger
                        </button>

                        {canManage && (
                          <button
                            onClick={() => openLogWork(art)}
                            className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Log Work
                          </button>
                        )}

                        {canSettle && (
                          <button
                            onClick={() => openSettlement(art)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Pay / Settle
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

      {/* ── Modal: Register New Artisan */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>➕</span> Register Artisan / Karigar
              </h2>
              <button
                onClick={() => setIsRegisterModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterArtisan} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Karigar Name *</label>
                  <input
                    type="text"
                    required
                    value={newArtisan.name}
                    onChange={(e) => setNewArtisan({ ...newArtisan, name: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={newArtisan.phone}
                    onChange={(e) => setNewArtisan({ ...newArtisan, phone: e.target.value })}
                    placeholder="e.g. +91 9876543210"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Aadhaar / ID Card No.</label>
                  <input
                    type="text"
                    value={newArtisan.aadhaarOrId}
                    onChange={(e) => setNewArtisan({ ...newArtisan, aadhaarOrId: e.target.value })}
                    placeholder="XXXX-XXXX-XXXX"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Assigned Factory / Unit</label>
                  <input
                    type="text"
                    value={newArtisan.assignedFactory}
                    onChange={(e) => setNewArtisan({ ...newArtisan, assignedFactory: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Employment Type</label>
                  <select
                    value={newArtisan.employmentType}
                    onChange={(e) => setNewArtisan({ ...newArtisan, employmentType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  >
                    {EMPLOYMENT_TYPES.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Piece Rate (₹ / unit)</label>
                  <input
                    type="number"
                    min="0"
                    value={newArtisan.pieceRate}
                    onChange={(e) => setNewArtisan({ ...newArtisan, pieceRate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Daily Rate (₹ / day)</label>
                  <input
                    type="number"
                    min="0"
                    value={newArtisan.dailyRate}
                    onChange={(e) => setNewArtisan({ ...newArtisan, dailyRate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Craft Skills (Select Primary)</label>
                <select
                  multiple
                  value={newArtisan.skills}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, option => option.value);
                    setNewArtisan({ ...newArtisan, skills: selected });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 h-24"
                >
                  {ARTISAN_SKILLS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingArtisan}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition shadow-lg shadow-orange-500/20"
                >
                  {savingArtisan ? "Registering..." : "Save Artisan Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Log Work Completed */}
      {isLogWorkModalOpen && selectedArtisanForWork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🔨</span> Log Work: {selectedArtisanForWork.name}
              </h2>
              <button
                onClick={() => setIsLogWorkModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleLogWork} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Production Run *</label>
                <select
                  required
                  value={workLogData.orderId}
                  onChange={(e) => setWorkLogData({ ...workLogData, orderId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">Select order...</option>
                  {orders.map(o => (
                    <option key={o.id} value={o.id}>
                      #{o.orderNumber} - {o.productName} ({o.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Manufacturing Stage *</label>
                <select
                  required
                  value={workLogData.stageId}
                  onChange={(e) => {
                    const stg = DEFAULT_PRODUCTION_STAGES.find(s => s.id === e.target.value);
                    setWorkLogData({
                      ...workLogData,
                      stageId: e.target.value,
                      stageName: stg?.name || "Manufacturing Stage"
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  {DEFAULT_PRODUCTION_STAGES.map(s => (
                    <option key={s.id} value={s.id}>
                      Stage {s.sequence}: {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Accepted Pieces *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={workLogData.piecesAccepted}
                    onChange={(e) => setWorkLogData({ ...workLogData, piecesAccepted: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rejected Pieces</label>
                  <input
                    type="number"
                    min="0"
                    value={workLogData.piecesRejected}
                    onChange={(e) => setWorkLogData({ ...workLogData, piecesRejected: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Earned wage preview banner */}
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 flex justify-between items-center">
                <span>Earned Wage Credit:</span>
                <span className="font-mono font-bold text-sm">
                  ₹{(Number(workLogData.piecesAccepted || 0) * (selectedArtisanForWork.pieceRate || 0)).toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Rework / Quality Notes</label>
                <textarea
                  rows={2}
                  value={workLogData.reworkNotes}
                  onChange={(e) => setWorkLogData({ ...workLogData, reworkNotes: e.target.value })}
                  placeholder="Notes on finish or grain alignment..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLogWorkModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingWork}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white font-bold transition shadow-lg shadow-cyan-500/20"
                >
                  {submittingWork ? "Logging..." : "Confirm & Credit Wages"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Record Settlement / Advance */}
      {isSettlementModalOpen && selectedArtisanForSettlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>💰</span> Payment: {selectedArtisanForSettlement.name}
              </h2>
              <button
                onClick={() => setIsSettlementModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordSettlement} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Transaction Type</label>
                <select
                  value={settlementData.type}
                  onChange={(e) => setSettlementData({ ...settlementData, type: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="SETTLEMENT">SETTLEMENT (Clear outstanding balance)</option>
                  <option value="ADVANCE">ADVANCE (Pre-payment against upcoming work)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Payment Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={settlementData.amount}
                  onChange={(e) => setSettlementData({ ...settlementData, amount: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Payment Mode</label>
                <select
                  value={settlementData.paymentMode}
                  onChange={(e) => setSettlementData({ ...settlementData, paymentMode: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="CASH">Cash in Hand</option>
                  <option value="UPI">UPI / GPay / PhonePe</option>
                  <option value="BANK_TRANSFER">Direct Bank NEFT/IMPS</option>
                  <option value="CHEQUE">Bank Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Reference Notes</label>
                <input
                  type="text"
                  value={settlementData.referenceNotes}
                  onChange={(e) => setSettlementData({ ...settlementData, referenceNotes: e.target.value })}
                  placeholder="e.g. Weekly settlement voucher #42"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSettlementModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSettlement}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold transition shadow-lg shadow-emerald-500/20"
                >
                  {submittingSettlement ? "Processing..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Artisan Ledger Drawer */}
      {inspectingArtisan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                  <span>📜</span> Karigar Ledger: {inspectingArtisan.name}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Audit trail of piece work completions, accepted counts & payment vouchers
                </p>
              </div>
              <button
                onClick={() => setInspectingArtisan(null)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Earned</span>
                <span className="text-emerald-400 font-bold font-mono">
                  ₹{inspectingArtisan.totalEarnedWages?.toFixed(2) || "0.00"}
                </span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Advances Taken</span>
                <span className="text-blue-400 font-bold font-mono">
                  ₹{inspectingArtisan.totalAdvances?.toFixed(2) || "0.00"}
                </span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Outstanding Balance</span>
                <span className="text-amber-400 font-bold font-mono">
                  ₹{inspectingArtisan.outstandingBalance?.toFixed(2) || "0.00"}
                </span>
              </div>
            </div>

            {/* Recent Work Completed */}
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Work Completed Entries
              </h4>
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden text-xs">
                {workLogs.filter(l => l.artisanId === inspectingArtisan.id).length === 0 ? (
                  <p className="p-3 text-slate-500 italic">No work logs recorded yet.</p>
                ) : (
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold">
                        <th className="p-2">Stage</th>
                        <th className="p-2">Accepted</th>
                        <th className="p-2">Rejected</th>
                        <th className="p-2">Earned</th>
                        <th className="p-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {workLogs.filter(l => l.artisanId === inspectingArtisan.id).map(l => (
                        <tr key={l.id}>
                          <td className="p-2 text-slate-300">{l.stageName}</td>
                          <td className="p-2 text-emerald-400 font-bold">{l.piecesAccepted}</td>
                          <td className="p-2 text-rose-400">{l.piecesRejected || 0}</td>
                          <td className="p-2 font-mono font-bold text-emerald-400">₹{l.earnedWages?.toFixed(2)}</td>
                          <td className="p-2 text-slate-500 text-[10px]">{new Date(l.timestamp).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={() => setInspectingArtisan(null)}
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
