import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getBOMs,
  createBOM,
  updateDraftBOM,
  activateBOM,
  cloneBOM,
  deleteBOM,
  calculateProductionBatchRequirements,
  calculateBOMCostTotals
} from '../services/bomService';
import { getProducts } from '../services/productService';
import { getRawMaterials } from '../services/rawMaterialService';
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function BOMManagement() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canEdit = ['Owner', 'Admin', 'Manager', 'Production'].includes(role);

  const [boms, setBoms] = useState([]);
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedProductFilter, setSelectedProductFilter] = useState('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBOM, setEditingBOM] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // MRP Batch Calculator Modal State
  const [mrpModalBOM, setMrpModalBOM] = useState(null);
  const [batchQuantity, setBatchQuantity] = useState(50);

  // Form State
  const initialForm = {
    productId: '',
    version: 'v1.0',
    labourCost: '',
    overheadCost: '',
    notes: '',
    items: []
  };
  const [formData, setFormData] = useState(initialForm);

  // Item line input
  const [selectedMatId, setSelectedMatId] = useState('');
  const [itemQty, setItemQty] = useState('');
  const [itemWastage, setItemWastage] = useState('5');

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const [bomList, prods, mats] = await Promise.all([
        getBOMs(tenantId),
        getProducts(tenantId),
        getRawMaterials(tenantId)
      ]);
      setBoms(bomList);
      setProducts(prods);
      setRawMaterials(mats);
    } catch (err) {
      console.error("Error loading BOM data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  const handleOpenCreate = () => {
    setEditingBOM(null);
    setFormData({
      ...initialForm,
      productId: products[0]?.id || ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (bom) => {
    if (bom.status !== 'DRAFT') {
      alert(`BOM ${bom.version} is ${bom.status}. Active and Archived BOMs are strictly immutable. Clone this BOM to create an editable new draft.`);
      return;
    }
    setEditingBOM(bom);
    setFormData({
      productId: bom.productId,
      version: bom.version,
      labourCost: bom.totalLabourCost || '',
      overheadCost: bom.totalOverheadCost || '',
      notes: bom.notes || '',
      items: bom.items || []
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    if (!selectedMatId || !itemQty || Number(itemQty) <= 0) return;
    const mat = rawMaterials.find(m => m.id === selectedMatId);
    if (!mat) return;

    const newItem = {
      materialId: mat.id,
      materialName: mat.name,
      materialCode: mat.code,
      category: mat.category,
      uom: mat.stockUnit || mat.uom,
      unitCost: mat.standardUnitCost || 0,
      quantityPerUnit: Number(itemQty),
      expectedWastagePercent: Number(itemWastage) || 0
    };

    setFormData(prev => ({
      ...prev,
      items: [...prev.items, newItem]
    }));

    setItemQty('');
    setItemWastage('5');
  };

  const handleRemoveItem = (index) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.productId) {
      setFormError('Please select a finished product for this BOM.');
      return;
    }
    if (formData.items.length === 0) {
      setFormError('A Bill of Materials must include at least one raw material line item.');
      return;
    }

    const prod = products.find(p => p.id === formData.productId);

    setSaving(true);
    try {
      const payload = {
        productId: formData.productId,
        productName: prod ? prod.name : '',
        sku: prod ? prod.sku : '',
        version: formData.version,
        labourCost: Number(formData.labourCost) || 0,
        overheadCost: Number(formData.overheadCost) || 0,
        notes: formData.notes,
        items: formData.items
      };

      if (editingBOM) {
        await updateDraftBOM(tenantId, editingBOM.id, payload);
      } else {
        await createBOM(tenantId, payload, user?.uid);
      }

      setIsModalOpen(false);
      setSuccessToast("BOM draft saved successfully.");
      await loadData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setFormError(err.message || 'Failed to save BOM.');
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (bom) => {
    if (!window.confirm(`Activate BOM ${bom.version} for ${bom.productName}? This will lock this version as immutable, archive the previous active BOM, and update the product manufacturing cost.`)) return;
    try {
      await activateBOM(bom.id, bom.productId);
      setSuccessToast(`BOM ${bom.version} activated and locked as official recipe.`);
      await loadData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      alert(err.message || 'Failed to activate BOM.');
    }
  };

  const handleClone = async (bom) => {
    try {
      await cloneBOM(tenantId, bom.id, null, user?.uid);
      setSuccessToast(`Created new draft version cloned from ${bom.version}.`);
      await loadData();
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      alert(err.message || 'Failed to clone BOM.');
    }
  };

  const handleDelete = async (bom) => {
    if (bom.status !== 'DRAFT') {
      alert("Only DRAFT BOMs can be deleted. Active and Archived versions are permanent cost records.");
      return;
    }
    if (!window.confirm(`Delete draft BOM version ${bom.version}?`)) return;
    try {
      await deleteBOM(tenantId, bom.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete BOM.');
    }
  };

  // Live Cost Calculations in Form
  const liveCost = calculateBOMCostTotals(
    formData.items,
    formData.labourCost,
    formData.overheadCost
  );

  // Filtered BOMs
  const filteredBoms = boms.filter(b => {
    const matchesProd = selectedProductFilter === 'All' || b.productId === selectedProductFilter;
    const matchesStatus = selectedStatusFilter === 'All' || b.status === selectedStatusFilter;
    return matchesProd && matchesStatus;
  });

  // Calculate MRP Batch Requirements for the selected BOM in modal
  const mrpResults = mrpModalBOM
    ? calculateProductionBatchRequirements(mrpModalBOM, batchQuantity)
    : null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Toast */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 p-4 rounded-2xl bg-purple-600 text-white font-bold text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 border border-purple-500">
          <span>✓</span> {successToast}
        </div>
      )}

      {/* ── Standardized Header */}
      <PageHeader
        category="Manufacturing"
        title="Bill of Materials (BOM) & MRP"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
            {filteredBoms.length} Specifications
          </span>
        }
        subtitle="Versioned manufacturing recipes, raw material consumption ratios, expected wastage %, and batch requirement planning."
        primaryAction={
          canEdit ? {
            label: "Create BOM Recipe",
            variant: "primary",
            size: "sm",
            icon: <span>➕</span>,
            onClick: handleOpenCreate
          } : null
        }
      />

      {/* ── Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm max-w-xl">
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Product</label>
          <select
            value={selectedProductFilter}
            onChange={(e) => setSelectedProductFilter(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Finished Products</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Version Status</label>
          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Statuses</option>
            <option value="ACTIVE">ACTIVE (Official / Locked)</option>
            <option value="DRAFT">DRAFT (In Revision)</option>
            <option value="ARCHIVED">ARCHIVED (Historical)</option>
          </select>
        </div>
      </div>

      {/* ── BOM List */}
      {loading ? (
        <LoadingSkeleton type="cards" count={3} />
      ) : filteredBoms.length === 0 ? (
        <EmptyState
          icon="📐"
          title="No Bill of Materials Configured"
          description="Build precise raw material formulas for timber carving, brass casting, and packaging to enable accurate costing and MRP batch planning."
          actionLabel={canEdit ? "Build First BOM" : null}
          onAction={canEdit ? handleOpenCreate : null}
        />
      ) : (
        <div className="space-y-4">
          {filteredBoms.map((bom) => {
            const matPct = bom.totalEstimatedCost > 0
              ? Math.round(((bom.totalMaterialCost || 0) / bom.totalEstimatedCost) * 100)
              : 0;
            const labPct = bom.totalEstimatedCost > 0
              ? Math.round(((bom.totalLabourCost || 0) / bom.totalEstimatedCost) * 100)
              : 0;
            const ovhPct = 100 - matPct - labPct;

            return (
              <div
                key={bom.id}
                className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition space-y-4"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center text-lg font-bold">
                      📦
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-white text-base">{bom.productName || 'Handicraft Item'}</h3>
                        <span className="font-mono text-xs font-bold text-orange-400">({bom.sku})</span>
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[11px] font-mono font-bold">
                          {bom.version}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {bom.items?.length || 0} Raw Materials • Created {new Date(bom.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                      bom.status === 'ACTIVE'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : bom.status === 'DRAFT'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {bom.status === 'ACTIVE' ? '🔒 ACTIVE (Locked)' : bom.status}
                    </span>

                    <button
                      onClick={() => {
                        setMrpModalBOM(bom);
                        setBatchQuantity(50);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition flex items-center gap-1 shadow-md shadow-indigo-600/20"
                    >
                      <span>🧮</span> MRP Batch Plan
                    </button>

                    {canEdit && (
                      <>
                        {bom.status === 'DRAFT' && (
                          <button
                            onClick={() => handleActivate(bom)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs transition"
                          >
                            ✓ Activate
                          </button>
                        )}
                        <button
                          onClick={() => handleClone(bom)}
                          title="Clone to new version"
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition border border-slate-700"
                        >
                          📋 Clone
                        </button>
                        {bom.status === 'DRAFT' && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(bom)}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-xs transition border border-slate-700"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              onClick={() => handleDelete(bom)}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/30 text-rose-400 font-bold text-xs transition border border-slate-700"
                            >
                              🗑️
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Cost Breakdown Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400">Estimated Unit Manufacturing Cost:</span>
                    <span className="text-base text-emerald-400 font-mono">
                      ₹{Number(bom.totalEstimatedCost || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden flex bg-slate-950 border border-slate-800">
                    <div style={{ width: `${matPct}%` }} className="bg-amber-500 h-full" title={`Materials: ${matPct}%`} />
                    <div style={{ width: `${labPct}%` }} className="bg-blue-500 h-full" title={`Labour: ${labPct}%`} />
                    <div style={{ width: `${ovhPct}%` }} className="bg-purple-500 h-full" title={`Overhead: ${ovhPct}%`} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                      Materials: ₹{bom.totalMaterialCost || 0} ({matPct}%)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                      Labour: ₹{bom.totalLabourCost || 0} ({labPct}%)
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-purple-500 inline-block" />
                      Overhead: ₹{bom.totalOverheadCost || 0} ({ovhPct}%)
                    </span>
                  </div>
                </div>

                {/* Items Accordion/Preview */}
                <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-950/40">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-500 font-bold uppercase text-[9px]">
                        <th className="py-2 px-3">Material</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3 text-right">Net Qty / Unit</th>
                        <th className="py-2 px-3 text-right">Wastage %</th>
                        <th className="py-2 px-3 text-right">Gross Qty (w/ Wastage)</th>
                        <th className="py-2 px-3 text-right">Standard Unit Cost</th>
                        <th className="py-2 px-3 text-right">Line Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {bom.items?.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/40">
                          <td className="py-2 px-3 font-semibold text-white">
                            {item.materialName}
                            <span className="text-[10px] text-slate-500 font-mono block">{item.materialCode}</span>
                          </td>
                          <td className="py-2 px-3 text-slate-400 text-[11px]">{item.category}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-300">
                            {item.quantityPerUnit} {item.uom}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-amber-400">
                            +{item.expectedWastagePercent || 0}%
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-200">
                            {item.effectiveQuantityPerUnit || item.quantityPerUnit} {item.uom}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-400">
                            ₹{item.unitCost}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-400">
                            ₹{item.itemCost}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Add / Edit BOM Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 text-slate-200 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <span>{editingBOM ? `✏️ Edit BOM (${editingBOM.version})` : '➕ Create Bill of Materials'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Define raw materials, expected wastage allowance, labour, and factory overhead.
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Target Product *</label>
                  <select
                    value={formData.productId}
                    onChange={(e) => setFormData({ ...formData, productId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">BOM Version Tag *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. v1.0 or v1.1-Export-Finish"
                    value={formData.version}
                    onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-purple-400 font-bold focus:outline-none"
                  />
                </div>
              </div>

              {/* Raw Material Items Line Builder */}
              <div className="p-4 bg-slate-950/70 rounded-2xl border border-slate-800 space-y-3">
                <div className="text-[11px] font-extrabold text-amber-400 uppercase tracking-wider">
                  Raw Materials & Wastage Buffers
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Select Raw Material</label>
                    <select
                      value={selectedMatId}
                      onChange={(e) => setSelectedMatId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="">-- Choose Material --</option>
                      {rawMaterials.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.code}) — ₹{m.standardUnitCost}/{m.stockUnit}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Net Quantity / Unit</label>
                    <input
                      type="number"
                      step="0.0001"
                      placeholder="0.00"
                      value={itemQty}
                      onChange={(e) => setItemQty(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Wastage %</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="5"
                        value={itemWastage}
                        onChange={(e) => setItemWastage(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs"
                      >
                        +Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* Items List */}
                {formData.items.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-900 text-slate-400 font-bold uppercase text-[9px]">
                          <th className="py-2 px-3">Material</th>
                          <th className="py-2 px-3 text-right">Net Qty</th>
                          <th className="py-2 px-3 text-right">Wastage %</th>
                          <th className="py-2 px-3 text-right">Gross Qty</th>
                          <th className="py-2 px-3 text-right">Cost</th>
                          <th className="py-2 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {formData.items.map((item, i) => {
                          const gross = Number((item.quantityPerUnit * (1 + (item.expectedWastagePercent || 0) / 100)).toFixed(4));
                          const cost = Number((gross * item.unitCost).toFixed(2));
                          return (
                            <tr key={i}>
                              <td className="py-2 px-3 font-semibold text-white">
                                {item.materialName} ({item.uom})
                              </td>
                              <td className="py-2 px-3 text-right font-mono">{item.quantityPerUnit}</td>
                              <td className="py-2 px-3 text-right font-mono text-amber-400">+{item.expectedWastagePercent}%</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-white">{gross} {item.uom}</td>
                              <td className="py-2 px-3 text-right font-mono text-emerald-400">₹{cost}</td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(i)}
                                  className="text-rose-400 hover:text-rose-300 font-bold"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-3 text-slate-500 text-xs">
                    No raw materials added yet. Add wood, metal, finishes, or hardware above.
                  </div>
                )}
              </div>

              {/* Labour & Overhead Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Estimated Labour Cost / Unit (INR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 850 (Artisan carving & polishing)"
                    value={formData.labourCost}
                    onChange={(e) => setFormData({ ...formData, labourCost: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-blue-400 font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Estimated Overhead Cost / Unit (INR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 250 (Kiln electricity, tool wear)"
                    value={formData.overheadCost}
                    onChange={(e) => setFormData({ ...formData, overheadCost: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-purple-400 font-bold focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Cost Summary */}
              <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">Total Calculated Recipe Cost:</span>
                <span className="text-emerald-400 font-mono text-base">
                  ₹{liveCost.totalEstimatedCost}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Revision Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Switched to export-grade polyurethane lacquer"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingBOM ? 'Update Draft' : 'Save BOM Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MRP Batch Production Planning Modal */}
      {mrpModalBOM && mrpResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 text-slate-200 shadow-2xl my-8 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-indigo-400 flex items-center gap-2">
                  <span>🧮 Material Requirement Planning (MRP)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Production batch requirement calculator for {mrpModalBOM.productName} ({mrpModalBOM.version}).
                </p>
              </div>
              <button onClick={() => setMrpModalBOM(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {/* Batch Size Selector */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-white block">Production Order Quantity</span>
                <span className="text-[10px] text-slate-400">Select planned manufacturing lot size</span>
              </div>
              <div className="flex items-center gap-2">
                {[10, 50, 100, 250, 500].map(qty => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setBatchQuantity(qty)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                      batchQuantity === qty
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {qty}
                  </button>
                ))}
                <input
                  type="number"
                  min="1"
                  value={batchQuantity}
                  onChange={(e) => setBatchQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono text-center font-bold"
                />
              </div>
            </div>

            {/* Batch Totals KPI */}
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Batch Materials</span>
                <span className="text-amber-400 font-bold font-mono text-sm">
                  ₹{mrpResults.batchTotals.batchMaterialCost.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Batch Labour</span>
                <span className="text-blue-400 font-bold font-mono text-sm">
                  ₹{mrpResults.batchTotals.batchLabourCost.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Batch Cost</span>
                <span className="text-emerald-400 font-bold font-mono text-sm">
                  ₹{mrpResults.batchTotals.batchGrandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Required Materials Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/60 max-h-64 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900 text-slate-400 font-extrabold uppercase text-[9px]">
                    <th className="py-2.5 px-3">Required Raw Material</th>
                    <th className="py-2.5 px-3 text-right">Net Material</th>
                    <th className="py-2.5 px-3 text-right">Wastage Buffer</th>
                    <th className="py-2.5 px-3 text-right">Total Procurement Qty</th>
                    <th className="py-2.5 px-3 text-right">Estimated Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {mrpResults.items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-slate-900/40">
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-white block">{it.materialName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{it.category}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">
                        {it.netMaterialWithoutWastage} {it.uom}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-400">
                        +{it.expectedWastageQty} {it.uom} ({it.expectedWastagePercent}%)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                        {it.totalRequiredQty} {it.uom}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">
                        ₹{it.totalItemCost.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setMrpModalBOM(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
              >
                Close MRP Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
