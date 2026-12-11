import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getStockBalances,
  getStockMovements,
  getStockAdjustments,
  postInwardStock,
  postOutwardStock,
  postWarehouseTransfer,
  postStockAdjustment
} from '../services/inventoryService';
import { getRawMaterials } from '../services/rawMaterialService';
import { getWarehouses } from '../services/warehouseService';
import { PageHeader, StatCard, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function Inventory() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canPostStock = ['Owner', 'Admin', 'Manager', 'Inventory', 'Production'].includes(role);
  const canAdjust = ['Owner', 'Admin', 'Manager', 'Inventory'].includes(role);

  const [activeTab, setActiveTab] = useState('balances'); // 'balances' | 'movements' | 'adjustments'
  const [balances, setBalances] = useState([]);
  const [movements, setMovements] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState('All');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Modals
  const [activeModal, setActiveModal] = useState(null); // 'inward' | 'outward' | 'transfer' | 'adjust'
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Transaction form states
  const [inwardForm, setInwardForm] = useState({
    materialId: '',
    warehouseId: '',
    quantity: '',
    unitCost: '',
    referenceId: '',
    notes: ''
  });

  const [outwardForm, setOutwardForm] = useState({
    materialId: '',
    warehouseId: '',
    quantity: '',
    referenceId: '',
    notes: ''
  });

  const [transferForm, setTransferForm] = useState({
    materialId: '',
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    quantity: '',
    referenceId: '',
    notes: ''
  });

  const [adjustForm, setAdjustForm] = useState({
    materialId: '',
    warehouseId: '',
    newQuantity: '',
    reason: ''
  });

  const loadAllData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const [bals, mats, whs, mvs] = await Promise.all([
        getStockBalances(tenantId),
        getRawMaterials(tenantId),
        getWarehouses(tenantId),
        getStockMovements(tenantId, 100)
      ]);
      setBalances(bals);
      setRawMaterials(mats);
      setWarehouses(whs);
      setMovements(mvs);
    } catch (err) {
      console.error("Error loading inventory ledger:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, [tenantId]);

  const loadAdjustments = async () => {
    if (!tenantId) return;
    try {
      const adjs = await getStockAdjustments(tenantId, 50);
      setAdjustments(adjs);
    } catch (err) {
      console.error("Error loading adjustments:", err);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'adjustments' && adjustments.length === 0) {
      loadAdjustments();
    }
  };

  // Open Inward Modal
  const handleOpenInward = (prefillMaterial = null, prefillWh = null) => {
    setModalError('');
    setInwardForm({
      materialId: prefillMaterial?.id || rawMaterials[0]?.id || '',
      warehouseId: prefillWh || warehouses[0]?.id || '',
      quantity: '',
      unitCost: prefillMaterial?.standardUnitCost || '',
      referenceId: '',
      notes: ''
    });
    setActiveModal('inward');
  };

  // Open Outward Modal
  const handleOpenOutward = (prefillBal = null) => {
    setModalError('');
    setOutwardForm({
      materialId: prefillBal?.materialId || rawMaterials[0]?.id || '',
      warehouseId: prefillBal?.warehouseId || warehouses[0]?.id || '',
      quantity: '',
      referenceId: '',
      notes: ''
    });
    setActiveModal('outward');
  };

  // Open Transfer Modal
  const handleOpenTransfer = (prefillBal = null) => {
    setModalError('');
    const srcWh = prefillBal?.warehouseId || warehouses[0]?.id || '';
    const otherWh = warehouses.find(w => w.id !== srcWh)?.id || '';
    setTransferForm({
      materialId: prefillBal?.materialId || rawMaterials[0]?.id || '',
      sourceWarehouseId: srcWh,
      destinationWarehouseId: otherWh,
      quantity: '',
      referenceId: '',
      notes: ''
    });
    setActiveModal('transfer');
  };

  // Open Adjust Modal
  const handleOpenAdjust = (prefillBal = null) => {
    setModalError('');
    setAdjustForm({
      materialId: prefillBal?.materialId || rawMaterials[0]?.id || '',
      warehouseId: prefillBal?.warehouseId || warehouses[0]?.id || '',
      newQuantity: prefillBal ? prefillBal.quantityOnHand : '',
      reason: ''
    });
    setActiveModal('adjust');
  };

  // Submit Inward
  const handleSubmitInward = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await postInwardStock({
        materialId: inwardForm.materialId,
        warehouseId: inwardForm.warehouseId,
        quantity: inwardForm.quantity,
        unitCost: inwardForm.unitCost,
        referenceId: inwardForm.referenceId,
        notes: inwardForm.notes
      });
      setActiveModal(null);
      setSuccessToast("Stock inward transaction recorded successfully.");
      await loadAllData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to process stock inward.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Outward
  const handleSubmitOutward = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await postOutwardStock({
        materialId: outwardForm.materialId,
        warehouseId: outwardForm.warehouseId,
        quantity: outwardForm.quantity,
        referenceId: outwardForm.referenceId,
        notes: outwardForm.notes
      });
      setActiveModal(null);
      setSuccessToast("Stock outward issue recorded successfully.");
      await loadAllData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to process stock outward.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Transfer
  const handleSubmitTransfer = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await postWarehouseTransfer({
        materialId: transferForm.materialId,
        sourceWarehouseId: transferForm.sourceWarehouseId,
        destinationWarehouseId: transferForm.destinationWarehouseId,
        quantity: transferForm.quantity,
        referenceId: transferForm.referenceId,
        notes: transferForm.notes
      });
      setActiveModal(null);
      setSuccessToast("Warehouse stock transfer completed atomically.");
      await loadAllData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to process warehouse transfer.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Adjust
  const handleSubmitAdjust = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await postStockAdjustment({
        materialId: adjustForm.materialId,
        warehouseId: adjustForm.warehouseId,
        newQuantity: adjustForm.newQuantity,
        reason: adjustForm.reason
      });
      setActiveModal(null);
      setSuccessToast("Physical inventory adjustment posted and audited.");
      await loadAllData();
      await loadAdjustments();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to adjust stock balance.");
    } finally {
      setSubmitting(false);
    }
  };

  // Calculated Metrics
  const totalValuation = balances.reduce((sum, b) => sum + (b.totalValuation || 0), 0);
  const totalStockItems = balances.reduce((sum, b) => sum + (b.quantityOnHand || 0), 0);

  // Identify low-stock items
  const lowStockBalances = balances.filter(b => {
    const mat = rawMaterials.find(m => m.id === b.materialId);
    const minLevel = mat ? Number(mat.minimumStockLevel || 0) : 0;
    return minLevel > 0 && b.quantityOnHand <= minLevel;
  });

  // Filtered Balances
  const filteredBalances = balances.filter(b => {
    const matchesSearch = !searchQuery ||
      (b.materialName && b.materialName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.materialCode && b.materialCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.warehouseName && b.warehouseName.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesWh = selectedWarehouseFilter === 'All' || b.warehouseId === selectedWarehouseFilter;
    const matchesCat = selectedCategoryFilter === 'All' || b.category === selectedCategoryFilter;

    const matchesLowStock = !showLowStockOnly || lowStockBalances.some(lb => lb.id === b.id);

    return matchesSearch && matchesWh && matchesCat && matchesLowStock;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Toast */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 p-4 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 border border-emerald-500">
          <span>✓</span> {successToast}
        </div>
      )}

      {/* ── Standardized Header */}
      <PageHeader
        category="Inventory & Warehouse"
        title="Inventory & Stock Engine"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            Transactional Ledger
          </span>
        }
        subtitle="ACID Cloud Functions transactions, idempotency safety, and zero-tolerance negative stock protection."
        secondaryActions={
          canPostStock ? (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                icon={<span>📥</span>}
                onClick={() => handleOpenInward()}
              >
                Inward Stock
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={<span>📤</span>}
                onClick={() => handleOpenOutward()}
              >
                Outward Issue
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={<span>🔁</span>}
                onClick={() => handleOpenTransfer()}
              >
                Transfer WH
              </Button>
              {canAdjust && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<span>⚖️</span>}
                  onClick={() => handleOpenAdjust()}
                >
                  Reconcile Count
                </Button>
              )}
            </div>
          ) : null
        }
      />

      {/* ── KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Valuation"
          value={`₹${totalValuation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          subtitle="Live standard cost basis"
          color="emerald"
          icon="📦"
        />

        <StatCard
          title="Stock Locations"
          value={`${warehouses.length} Facilities`}
          subtitle="Yards & factory units"
          color="blue"
          icon="🏢"
        />

        <StatCard
          title="Low Stock Alerts"
          value={`${lowStockBalances.length} Items`}
          subtitle={lowStockBalances.length > 0 ? "Requires purchase order" : "All levels healthy"}
          color={lowStockBalances.length > 0 ? "rose" : "emerald"}
          icon="⚠️"
        />

        <StatCard
          title="Ledger Movements"
          value={`${movements.length} Records`}
          subtitle="Immutable audit trail"
          color="amber"
          icon="📜"
        />
      </div>

      {/* ── Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2 flex-wrap">
        <button
          onClick={() => handleTabChange('balances')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'balances'
              ? 'bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm'
              : 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          📊 Real-Time Balances ({filteredBalances.length})
        </button>
        <button
          onClick={() => handleTabChange('movements')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'movements'
              ? 'bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm'
              : 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          📜 Stock Movements Ledger ({movements.length})
        </button>
        <button
          onClick={() => handleTabChange('adjustments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'adjustments'
              ? 'bg-[var(--primary)] text-[var(--primary-fg)] shadow-sm'
              : 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          ⚖️ Physical Reconciliations
        </button>
      </div>

      {/* ── TAB 1: Balances View */}
      {activeTab === 'balances' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">Search</label>
              <input
                type="text"
                placeholder="Search material, code, warehouse..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">Warehouse</label>
              <select
                value={selectedWarehouseFilter}
                onChange={(e) => setSelectedWarehouseFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="All">All Warehouses</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">Low Stock Filter</label>
              <button
                type="button"
                onClick={() => setShowLowStockOnly(!showLowStockOnly)}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition border ${
                  showLowStockOnly
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {showLowStockOnly ? '⚠️ Showing Low Stock Only' : 'Show All Items'}
              </button>
            </div>
            <div className="flex items-end">
              <span className="text-[11px] text-slate-500 pb-2">
                Showing {filteredBalances.length} stock line items
              </span>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-slate-500">
              <div className="animate-spin text-3xl mb-2">⚙️</div>
              <p className="text-xs font-bold uppercase tracking-widest">Querying Balances...</p>
            </div>
          ) : filteredBalances.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-slate-800 rounded-2xl bg-slate-900/30">
              <div className="text-4xl mb-3">📦</div>
              <h3 className="text-base font-bold text-slate-300">No Stock Balances Found</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                No stock has been recorded yet. Click "Inward Stock" to post your initial opening or purchased material balances.
              </p>
              {canPostStock && (
                <button
                  onClick={() => handleOpenInward()}
                  className="mt-4 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-600 transition"
                >
                  Inward First Batch
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/40">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                    <th className="py-3.5 px-4">Material / Code</th>
                    <th className="py-3.5 px-4">Warehouse</th>
                    <th className="py-3.5 px-4 text-right">On Hand</th>
                    <th className="py-3.5 px-4 text-right">Reserved</th>
                    <th className="py-3.5 px-4 text-right">Available Stock</th>
                    <th className="py-3.5 px-4 text-right">Standard Cost</th>
                    <th className="py-3.5 px-4 text-right">Total Valuation</th>
                    <th className="py-3.5 px-4 text-center">Reorder Status</th>
                    <th className="py-3.5 px-4 text-right">Fast Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {filteredBalances.map((bal) => {
                    const mat = rawMaterials.find(m => m.id === bal.materialId);
                    const minLevel = mat ? Number(mat.minimumStockLevel || 0) : 0;
                    const isLow = minLevel > 0 && bal.quantityOnHand <= minLevel;

                    return (
                      <tr key={bal.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-white">{bal.materialName}</div>
                          <div className="text-[10px] font-mono text-slate-500">{bal.materialCode}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-300 text-[11px] font-semibold border border-blue-500/20">
                            {bal.warehouseName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-200">
                          {bal.quantityOnHand} {bal.uom}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-amber-400">
                          {bal.quantityReserved || 0} {bal.uom}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                          {bal.quantityAvailable} {bal.uom}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                          ₹{Number(bal.standardCost || 0).toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                          ₹{Number(bal.totalValuation || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {isLow ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-bold">
                              ⚠️ Low Stock (&le;{minLevel})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                              ✓ Normal
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {canPostStock && (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleOpenInward(mat, bal.warehouseId)}
                                title="Inward More"
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs"
                              >
                                📥
                              </button>
                              <button
                                onClick={() => handleOpenOutward(bal)}
                                title="Issue Outward"
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs"
                              >
                                📤
                              </button>
                              <button
                                onClick={() => handleOpenTransfer(bal)}
                                title="Transfer Warehouse"
                                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-blue-400 text-xs"
                              >
                                🔁
                              </button>
                              {canAdjust && (
                                <button
                                  onClick={() => handleOpenAdjust(bal)}
                                  title="Physical Adjustment"
                                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-purple-400 text-xs"
                                >
                                  ⚖️
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: Movements Ledger */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/40">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Movement Type</th>
                  <th className="py-3.5 px-4">Material</th>
                  <th className="py-3.5 px-4">From / To Warehouse</th>
                  <th className="py-3.5 px-4 text-right">Quantity</th>
                  <th className="py-3.5 px-4 text-right">Cost (INR)</th>
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Performed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {movements.map((mv) => (
                  <tr key={mv.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(mv.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        mv.type === 'INWARD' || mv.type === 'OPENING_STOCK'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : mv.type === 'OUTWARD'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                          : mv.type === 'TRANSFER'
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                          : 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                      }`}>
                        {mv.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-white">{mv.materialName}</td>
                    <td className="py-3 px-4 text-slate-300">
                      {mv.warehouseName}
                      {mv.toWarehouseName && (
                        <span className="text-blue-400 font-bold"> &rarr; {mv.toWarehouseName}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-200">
                      {mv.quantity} {mv.uom}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-400">
                      ₹{mv.totalCost || 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                      {mv.referenceType}: {mv.referenceId || 'N/A'}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {mv.performedByName || mv.performedByUid}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── TAB 3: Adjustments History */}
      {activeTab === 'adjustments' && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/40">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Material</th>
                  <th className="py-3.5 px-4">Warehouse</th>
                  <th className="py-3.5 px-4 text-right">Previous Qty</th>
                  <th className="py-3.5 px-4 text-right">Adjusted Qty</th>
                  <th className="py-3.5 px-4 text-right">Difference</th>
                  <th className="py-3.5 px-4">Mandatory Audit Reason</th>
                  <th className="py-3.5 px-4">Audited By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {adjustments.map((adj) => (
                  <tr key={adj.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(adj.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">{adj.materialName}</td>
                    <td className="py-3 px-4 text-slate-300">{adj.warehouseName}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-400">{adj.previousQuantity}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white">{adj.newQuantity}</td>
                    <td className={`py-3 px-4 text-right font-mono font-bold ${adj.difference > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {adj.difference > 0 ? `+${adj.difference}` : adj.difference}
                    </td>
                    <td className="py-3 px-4 text-slate-300">{adj.reason}</td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">{adj.performedByName || adj.performedByUid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── MODAL: Inward Stock */}
      {activeModal === 'inward' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                <span>📥 Stock Inward Transaction</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                ⚠️ {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitInward} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Select Raw Material *</label>
                <select
                  value={inwardForm.materialId}
                  onChange={(e) => {
                    const m = rawMaterials.find(x => x.id === e.target.value);
                    setInwardForm({
                      ...inwardForm,
                      materialId: e.target.value,
                      unitCost: m?.standardUnitCost || inwardForm.unitCost
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {rawMaterials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code}) — {m.stockUnit}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Receiving Warehouse *</label>
                <select
                  value={inwardForm.warehouseId}
                  onChange={(e) => setInwardForm({ ...inwardForm, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Inward Quantity *</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    placeholder="0.00"
                    value={inwardForm.quantity}
                    onChange={(e) => setInwardForm({ ...inwardForm, quantity: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Unit Cost (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={inwardForm.unitCost}
                    onChange={(e) => setInwardForm({ ...inwardForm, unitCost: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Reference (PO / Invoice #)</label>
                <input
                  type="text"
                  placeholder="e.g. PO-2026-0042"
                  value={inwardForm.referenceId}
                  onChange={(e) => setInwardForm({ ...inwardForm, referenceId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Audit Notes</label>
                <input
                  type="text"
                  placeholder="Supplier delivery notes, vehicle #"
                  value={inwardForm.notes}
                  onChange={(e) => setInwardForm({ ...inwardForm, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs disabled:opacity-50"
                >
                  {submitting ? 'Executing Transaction...' : 'Confirm Inward'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Outward Stock */}
      {activeModal === 'outward' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-amber-400 flex items-center gap-2">
                <span>📤 Issue Stock Outward</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                ⚠️ {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitOutward} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Select Raw Material *</label>
                <select
                  value={outwardForm.materialId}
                  onChange={(e) => setOutwardForm({ ...outwardForm, materialId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {rawMaterials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code}) — {m.stockUnit}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Source Warehouse *</label>
                <select
                  value={outwardForm.warehouseId}
                  onChange={(e) => setOutwardForm({ ...outwardForm, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Quantity to Issue *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  placeholder="0.00"
                  value={outwardForm.quantity}
                  onChange={(e) => setOutwardForm({ ...outwardForm, quantity: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-400 font-bold"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Server transaction verifies available stock. Negative stock is rejected.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Job / Production Order Ref</label>
                <input
                  type="text"
                  placeholder="e.g. JO-2026-901"
                  value={outwardForm.referenceId}
                  onChange={(e) => setOutwardForm({ ...outwardForm, referenceId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs disabled:opacity-50"
                >
                  {submitting ? 'Executing...' : 'Confirm Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Warehouse Transfer */}
      {activeModal === 'transfer' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-blue-400 flex items-center gap-2">
                <span>🔁 Warehouse Stock Transfer</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                ⚠️ {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitTransfer} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Select Material *</label>
                <select
                  value={transferForm.materialId}
                  onChange={(e) => setTransferForm({ ...transferForm, materialId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {rawMaterials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Source WH *</label>
                  <select
                    value={transferForm.sourceWarehouseId}
                    onChange={(e) => setTransferForm({ ...transferForm, sourceWarehouseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Destination WH *</label>
                  <select
                    value={transferForm.destinationWarehouseId}
                    onChange={(e) => setTransferForm({ ...transferForm, destinationWarehouseId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Transfer Quantity *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  placeholder="0.00"
                  value={transferForm.quantity}
                  onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-blue-400 font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-black text-xs disabled:opacity-50"
                >
                  {submitting ? 'Executing Transfer...' : 'Execute Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: Physical Adjustment */}
      {activeModal === 'adjust' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-purple-400 flex items-center gap-2">
                <span>⚖️ Physical Stock Count Reconciliation</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                ⚠️ {modalError}
              </div>
            )}

            <form onSubmit={handleSubmitAdjust} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Select Material *</label>
                <select
                  value={adjustForm.materialId}
                  onChange={(e) => setAdjustForm({ ...adjustForm, materialId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {rawMaterials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Warehouse *</label>
                <select
                  value={adjustForm.warehouseId}
                  onChange={(e) => setAdjustForm({ ...adjustForm, warehouseId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Verified Physical Quantity *</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  placeholder="0.00"
                  value={adjustForm.newQuantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, newQuantity: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-purple-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Mandatory Audit Reason *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Annual audit count variance, moisture weight shrinkage, damaged in transit..."
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs disabled:opacity-50"
                >
                  {submitting ? 'Auditing...' : 'Post Reconciliation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
