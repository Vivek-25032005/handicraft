import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getProductionStages,
  createProductionStage,
  getProductionTasks,
  createProductionTask,
  updateProductionTask,
  getProductionOrders
} from "../services/productionService";
import { getArtisans } from "../services/artisanService";
import { PageHeader, Button, Select, StatusBadge, EmptyState, LoadingSkeleton } from "../components/ui";

export default function ShopFloorBoard() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Production"].includes(role);

  const [loading, setLoading] = useState(true);
  const [stages, setStages] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [artisans, setArtisans] = useState([]);

  // Filter
  const [selectedOrderFilter, setSelectedOrderFilter] = useState("All");

  // Notifications
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Task Modal
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    orderId: "",
    stageId: "",
    artisanId: "",
    plannedQuantity: 10,
    notes: ""
  });
  const [creatingTask, setCreatingTask] = useState(false);

  // Add Custom Stage Modal
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [newStage, setNewStage] = useState({
    name: "",
    sequence: 10,
    department: "Workshop",
    color: "#8b5cf6"
  });
  const [creatingStage, setCreatingStage] = useState(false);

  // Update Progress / Task Modal
  const [editingTask, setEditingTask] = useState(null);
  const [progressUpdates, setProgressUpdates] = useState({
    wipPercent: 50,
    actualQuantity: 0,
    reworkQuantity: 0,
    rejectedQuantity: 0,
    status: "IN_PROGRESS",
    notes: ""
  });
  const [updatingTask, setUpdatingTask] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    loadShopFloorData();
  }, [tenantId]);

  const loadShopFloorData = async () => {
    setLoading(true);
    try {
      const [stagesData, tasksData, ordersData, artisansData] = await Promise.all([
        getProductionStages(tenantId),
        getProductionTasks(tenantId),
        getProductionOrders(tenantId),
        getArtisans(tenantId)
      ]);

      setStages(stagesData);
      setTasks(tasksData);
      setOrders(ordersData);
      setArtisans(artisansData);
    } catch (err) {
      console.error("Error loading shop floor board data:", err);
      setErrorToast("Failed to load shop floor tasks.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setCreatingTask(true);
    setErrorToast("");

    try {
      const order = orders.find(o => o.id === newTask.orderId);
      const stage = stages.find(s => s.id === newTask.stageId);
      const artisan = artisans.find(a => a.id === newTask.artisanId);

      await createProductionTask(tenantId, {
        orderId: newTask.orderId,
        orderNumber: order?.orderNumber || "",
        productName: order?.productName || "",
        stageId: newTask.stageId,
        stageName: stage?.name || "Manufacturing Stage",
        artisanId: newTask.artisanId || "",
        artisanName: artisan?.name || "Unassigned",
        plannedQuantity: Number(newTask.plannedQuantity) || 1,
        status: "IN_PROGRESS",
        wipPercent: 10,
        notes: newTask.notes
      });

      setSuccessToast("New production stage task assigned to shop floor.");
      setIsTaskModalOpen(false);
      setNewTask({
        orderId: "",
        stageId: "",
        artisanId: "",
        plannedQuantity: 10,
        notes: ""
      });
      loadShopFloorData();
    } catch (err) {
      console.error("Error creating production task:", err);
      setErrorToast(err.message || "Failed to create task.");
    } finally {
      setCreatingTask(false);
    }
  };

  const handleCreateStage = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setCreatingStage(true);
    setErrorToast("");

    try {
      await createProductionStage(tenantId, newStage);
      setSuccessToast(`Manufacturing stage '${newStage.name}' configured.`);
      setIsStageModalOpen(false);
      setNewStage({
        name: "",
        sequence: stages.length + 1,
        department: "Workshop",
        color: "#8b5cf6"
      });
      loadShopFloorData();
    } catch (err) {
      console.error("Error creating stage:", err);
      setErrorToast(err.message || "Failed to create stage.");
    } finally {
      setCreatingStage(false);
    }
  };

  const openUpdateModal = (task) => {
    setEditingTask(task);
    setProgressUpdates({
      wipPercent: task.wipPercent || 50,
      actualQuantity: task.actualQuantity || 0,
      reworkQuantity: task.reworkQuantity || 0,
      rejectedQuantity: task.rejectedQuantity || 0,
      status: task.status || "IN_PROGRESS",
      notes: task.notes || ""
    });
  };

  const handleUpdateProgress = async (e) => {
    e.preventDefault();
    if (!canManage || !editingTask) return;
    setUpdatingTask(true);
    setErrorToast("");

    try {
      const updates = {
        wipPercent: Number(progressUpdates.wipPercent),
        actualQuantity: Number(progressUpdates.actualQuantity),
        reworkQuantity: Number(progressUpdates.reworkQuantity),
        rejectedQuantity: Number(progressUpdates.rejectedQuantity),
        status: progressUpdates.status,
        notes: progressUpdates.notes
      };

      if (updates.wipPercent >= 100) {
        updates.status = "COMPLETED";
      }

      await updateProductionTask(tenantId, editingTask.id, updates);
      setSuccessToast("Stage task progress recorded.");
      setEditingTask(null);
      loadShopFloorData();
    } catch (err) {
      console.error("Error updating task progress:", err);
      setErrorToast(err.message || "Failed to update progress.");
    } finally {
      setUpdatingTask(false);
    }
  };

  const moveTaskToNextStage = async (task) => {
    const currentStageIndex = stages.findIndex(s => s.id === task.stageId);
    if (currentStageIndex === -1 || currentStageIndex >= stages.length - 1) {
      setErrorToast("Task is already in the final manufacturing stage.");
      return;
    }

    const nextStage = stages[currentStageIndex + 1];
    try {
      await updateProductionTask(tenantId, task.id, {
        stageId: nextStage.id,
        stageName: nextStage.name,
        wipPercent: 0,
        status: "IN_PROGRESS"
      });
      setSuccessToast(`Task moved forward to '${nextStage.name}'.`);
      loadShopFloorData();
    } catch (err) {
      console.error("Error transitioning stage:", err);
      setErrorToast("Failed to transition task.");
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter(t => {
    if (selectedOrderFilter !== "All" && t.orderId !== selectedOrderFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Manufacturing"
        title="Shop Floor Kanban Board"
        subtitle="Visual stage-level tracking, artisan assignments & rework quantities"
        secondaryActions={
          canManage ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsStageModalOpen(true)}
            >
              + Add Stage
            </Button>
          ) : null
        }
        primaryAction={
          canManage ? {
            label: "Assign Stage Task",
            variant: "primary",
            size: "sm",
            icon: <span>+</span>,
            onClick: () => setIsTaskModalOpen(true)
          } : null
        }
      />

      {/* ── Alerts */}
      {errorToast && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex justify-between items-center">
          <span>⚠️ {errorToast}</span>
          <button onClick={() => setErrorToast("")} className="font-bold hover:text-rose-700">✕</button>
        </div>
      )}
      {successToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex justify-between items-center">
          <span>✅ {successToast}</span>
          <button onClick={() => setSuccessToast("")} className="font-bold hover:text-emerald-700">✕</button>
        </div>
      )}

      {/* ── Filter Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-wider">Filter by Order:</label>
          <select
            value={selectedOrderFilter}
            onChange={(e) => setSelectedOrderFilter(e.target.value)}
            className="rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Production Runs</option>
            {orders.map(o => (
              <option key={o.id} value={o.id}>
                #{o.orderNumber} - {o.productName} ({o.status})
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-[var(--text-secondary)] font-medium">
          Showing <span className="text-[var(--text-primary)] font-bold">{filteredTasks.length}</span> active tasks across{" "}
          <span className="text-[var(--text-primary)] font-bold">{stages.length}</span> stages
        </div>
      </div>

      {/* ── Horizontal Scrollable Kanban Columns */}
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-[1200px]">
          {stages.map((stage) => {
            const stageTasks = filteredTasks.filter(t => t.stageId === stage.id);
            return (
              <div
                key={stage.id}
                className="w-80 flex-shrink-0 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col shadow-sm"
              >
                {/* Stage Header */}
                <div
                  className="p-3.5 border-b border-slate-800 flex items-center justify-between rounded-t-2xl"
                  style={{ borderTop: `4px solid ${stage.color || "#f97316"}` }}
                >
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Stage {stage.sequence}
                    </div>
                    <h3 className="text-xs font-black text-white truncate max-w-[190px]">
                      {stage.name}
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-800 text-slate-300">
                    {stageTasks.length}
                  </span>
                </div>

                {/* Stage Task Cards Container */}
                <div className="p-3 space-y-3 flex-1 overflow-y-auto max-h-[600px] min-h-[200px]">
                  {stageTasks.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-slate-600 font-medium border border-dashed border-slate-800 rounded-xl">
                      No units in this stage
                    </div>
                  ) : (
                    stageTasks.map((t) => (
                      <div
                        key={t.id}
                        className="bg-slate-950 border border-slate-800/80 rounded-xl p-3.5 space-y-2.5 shadow-sm hover:border-slate-700 transition group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold text-orange-400">
                            #{t.orderNumber}
                          </span>
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                            t.status === "COMPLETED"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-amber-500/20 text-amber-400"
                          }`}>
                            {t.status}
                          </span>
                        </div>

                        <div>
                          <div className="text-xs font-bold text-white group-hover:text-orange-400 transition">
                            {t.productName}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <span>🔨</span>
                            <span>{t.artisanName || "Unassigned"}</span>
                          </div>
                        </div>

                        {/* WIP Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                            <span>Stage WIP</span>
                            <span className="text-white font-mono">{t.wipPercent || 0}%</span>
                          </div>
                          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, t.wipPercent || 0)}%` }}
                            />
                          </div>
                        </div>

                        {/* Quantity Stats */}
                        <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-900 text-center text-[10px]">
                          <div>
                            <span className="text-slate-500 block">Plan</span>
                            <span className="text-slate-200 font-bold">{t.plannedQuantity}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Act</span>
                            <span className="text-emerald-400 font-bold">{t.actualQuantity || 0}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Rework</span>
                            <span className="text-amber-400 font-bold">{t.reworkQuantity || 0}</span>
                          </div>
                        </div>

                        {/* Action buttons */}
                        {canManage && (
                          <div className="flex items-center justify-between pt-1 gap-1">
                            <button
                              onClick={() => openUpdateModal(t)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition flex-1"
                            >
                              Log Progress
                            </button>
                            <button
                              onClick={() => moveTaskToNextStage(t)}
                              title="Advance to next production stage"
                              className="px-2 py-1 rounded bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 text-[10px] font-bold transition border border-orange-500/30"
                            >
                              Next →
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Modal: Assign Stage Task */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>➕</span> Assign Shop Floor Task
              </h2>
              <button
                onClick={() => setIsTaskModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Production Run *</label>
                <select
                  required
                  value={newTask.orderId}
                  onChange={(e) => setNewTask({ ...newTask, orderId: e.target.value })}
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
                <label className="block text-slate-300 font-bold mb-1">Target Stage *</label>
                <select
                  required
                  value={newTask.stageId}
                  onChange={(e) => setNewTask({ ...newTask, stageId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">Select stage...</option>
                  {stages.map(s => (
                    <option key={s.id} value={s.id}>
                      Stage {s.sequence}: {s.name} ({s.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Assigned Artisan / Team</label>
                <select
                  value={newTask.artisanId}
                  onChange={(e) => setNewTask({ ...newTask, artisanId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">Unassigned</option>
                  {artisans.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.skills?.slice(0, 1).join("") || "Artisan"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Planned Quantity *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={newTask.plannedQuantity}
                  onChange={(e) => setNewTask({ ...newTask, plannedQuantity: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Stage Work Notes</label>
                <textarea
                  rows={2}
                  value={newTask.notes}
                  onChange={(e) => setNewTask({ ...newTask, notes: e.target.value })}
                  placeholder="Dimensional tolerances, lathe speed..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTask}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition shadow-lg shadow-orange-500/20"
                >
                  {creatingTask ? "Assigning..." : "Assign Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Add Custom Stage */}
      {isStageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>⚙️</span> Configure Manufacturing Stage
              </h2>
              <button
                onClick={() => setIsStageModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateStage} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Stage Name *</label>
                <input
                  type="text"
                  required
                  value={newStage.name}
                  onChange={(e) => setNewStage({ ...newStage, name: e.target.value })}
                  placeholder="e.g. Natural Dyeing / Upholstery"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Sequence #</label>
                  <input
                    type="number"
                    min="1"
                    value={newStage.sequence}
                    onChange={(e) => setNewStage({ ...newStage, sequence: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">Department</label>
                  <input
                    type="text"
                    value={newStage.department}
                    onChange={(e) => setNewStage({ ...newStage, department: e.target.value })}
                    placeholder="Workshop"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsStageModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingStage}
                  className="px-5 py-2 rounded-xl bg-purple-500 hover:bg-purple-600 text-white font-bold transition shadow-lg shadow-purple-500/20"
                >
                  {creatingStage ? "Saving..." : "Add Stage"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Update Task Progress */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>📝</span> Record Stage Progress (#{editingTask.orderNumber})
              </h2>
              <button
                onClick={() => setEditingTask(null)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateProgress} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Stage Completion WIP %: <span className="text-orange-400 font-mono">{progressUpdates.wipPercent}%</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progressUpdates.wipPercent}
                  onChange={(e) => setProgressUpdates({ ...progressUpdates, wipPercent: e.target.value })}
                  className="w-full accent-orange-500 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Actual Completed</label>
                  <input
                    type="number"
                    min="0"
                    value={progressUpdates.actualQuantity}
                    onChange={(e) => setProgressUpdates({ ...progressUpdates, actualQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Rework Count</label>
                  <input
                    type="number"
                    min="0"
                    value={progressUpdates.reworkQuantity}
                    onChange={(e) => setProgressUpdates({ ...progressUpdates, reworkQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Scrap / Rejected</label>
                  <input
                    type="number"
                    min="0"
                    value={progressUpdates.rejectedQuantity}
                    onChange={(e) => setProgressUpdates({ ...progressUpdates, rejectedQuantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Task Status</label>
                <select
                  value={progressUpdates.status}
                  onChange={(e) => setProgressUpdates({ ...progressUpdates, status: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                >
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="ON_HOLD">ON_HOLD</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Progress Notes</label>
                <textarea
                  rows={2}
                  value={progressUpdates.notes}
                  onChange={(e) => setProgressUpdates({ ...progressUpdates, notes: e.target.value })}
                  placeholder="Surface grain inspection results..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingTask}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition shadow-lg shadow-orange-500/20"
                >
                  {updatingTask ? "Saving..." : "Update Progress"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
