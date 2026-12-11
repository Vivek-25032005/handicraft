import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getRawMaterials,
  createRawMaterial,
  updateRawMaterial,
  deleteRawMaterial,
  convertUnits,
  MATERIAL_CATEGORIES,
  STANDARD_UOMS
} from '../services/rawMaterialService';
import { getSuppliers } from '../services/supplierService';
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function RawMaterials() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canEdit = ['Owner', 'Admin', 'Manager', 'Inventory'].includes(role);

  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Unit Converter Widget State
  const [calcValue, setCalcValue] = useState('1');
  const [calcFromUom, setCalcFromUom] = useState('CFT');
  const [calcToUom, setCalcToUom] = useState('BF');
  const [calcResult, setCalcResult] = useState('');
  const [calcError, setCalcError] = useState('');

  const initialForm = {
    code: '',
    name: '',
    category: 'Wood / Timber',
    uom: 'CFT',
    purchaseUnit: 'CFT',
    stockUnit: 'CFT',
    conversionRatio: 1,
    standardUnitCost: '',
    minimumStockLevel: '10',
    preferredSupplierId: '',
    preferredSupplierName: '',
    status: 'Active',
    hsnCode: '',
    notes: ''
  };
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const [mats, supps] = await Promise.all([
        getRawMaterials(tenantId),
        getSuppliers(tenantId)
      ]);
      setMaterials(mats);
      setSuppliers(supps);
    } catch (err) {
      console.error("Error loading raw materials:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  // Run Unit Converter
  const handleRunConversion = () => {
    setCalcError('');
    setCalcResult('');
    try {
      const res = convertUnits(calcValue, calcFromUom, calcToUom);
      setCalcResult(`${calcValue} ${calcFromUom} = ${res} ${calcToUom}`);
    } catch (err) {
      setCalcError(err.message || 'Conversion failed.');
    }
  };

  const handleOpenCreate = () => {
    setEditingMaterial(null);
    setFormData(initialForm);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (mat) => {
    setEditingMaterial(mat);
    setFormData({
      code: mat.code || '',
      name: mat.name || '',
      category: mat.category || 'Wood / Timber',
      uom: mat.uom || 'KG',
      purchaseUnit: mat.purchaseUnit || mat.uom || 'KG',
      stockUnit: mat.stockUnit || mat.uom || 'KG',
      conversionRatio: mat.conversionRatio || 1,
      standardUnitCost: mat.standardUnitCost || '',
      minimumStockLevel: mat.minimumStockLevel || '10',
      preferredSupplierId: mat.preferredSupplierId || '',
      preferredSupplierName: mat.preferredSupplierName || '',
      status: mat.status || 'Active',
      hsnCode: mat.hsnCode || '',
      notes: mat.notes || ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSupplierChange = (e) => {
    const suppId = e.target.value;
    const supp = suppliers.find(s => s.id === suppId);
    setFormData({
      ...formData,
      preferredSupplierId: suppId,
      preferredSupplierName: supp ? supp.name : ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim() || !formData.code.trim()) {
      setFormError('Both Material Code and Name are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingMaterial) {
        await updateRawMaterial(tenantId, editingMaterial.id, formData);
      } else {
        await createRawMaterial(tenantId, formData);
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save raw material.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mat) => {
    if (!window.confirm(`Delete raw material "${mat.name}" (${mat.code})? This will permanently remove its catalog reference.`)) return;
    try {
      await deleteRawMaterial(tenantId, mat.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete raw material.');
    }
  };

  // Filtered Materials
  const filteredMaterials = materials.filter(m => {
    const matchesSearch = !searchTerm ||
      (m.name && m.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.code && m.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.category && m.category.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCat = selectedCategory === 'All' || m.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || m.status === selectedStatus;

    return matchesSearch && matchesCat && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Masters"
        title="Raw Material Management"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
            {filteredMaterials.length} Materials
          </span>
        }
        subtitle="Timber (CFT), Brass/Iron (KG), Fabrics (MTR), Paints (LTR), and hardware with explicit unit conversion ratios."
        primaryAction={
          canEdit ? {
            label: "Add Raw Material",
            variant: "primary",
            size: "sm",
            icon: <span>➕</span>,
            onClick: handleOpenCreate
          } : null
        }
      />

      {/* ── Interactive Unit Conversion Calculator Widget */}
      <div className="p-4 sm:p-5 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">📐</span>
            <div>
              <h3 className="text-xs font-black text-[var(--primary)] uppercase tracking-wider">
                Manufacturing Unit Conversion Engine
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-medium mt-0.5">
                Explicit dimensional factors (CFT ⇄ Board Feet, KG ⇄ GMS, MTR ⇄ FT). Prevents illegal cross-dimensional conversions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
            <input
              type="number"
              step="0.01"
              value={calcValue}
              onChange={(e) => setCalcValue(e.target.value)}
              className="w-20 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <select
              value={calcFromUom}
              onChange={(e) => setCalcFromUom(e.target.value)}
              className="rounded-xl px-2.5 py-1.5 text-xs font-bold border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            >
              {STANDARD_UOMS.map(u => (
                <option key={u.code} value={u.code}>{u.code} ({u.name})</option>
              ))}
            </select>
            <span className="text-[var(--text-muted)] font-black">➔</span>
            <select
              value={calcToUom}
              onChange={(e) => setCalcToUom(e.target.value)}
              className="rounded-xl px-2.5 py-1.5 text-xs font-bold border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            >
              {STANDARD_UOMS.map(u => (
                <option key={u.code} value={u.code}>{u.code} ({u.name})</option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRunConversion}
            >
              Convert
            </Button>
          </div>
        </div>

        {(calcResult || calcError) && (
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] text-xs flex items-center justify-between">
            {calcResult && (
              <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold flex items-center gap-1.5">
                <span>✓</span> {calcResult}
              </span>
            )}
            {calcError && (
              <span className="text-rose-500 font-semibold flex items-center gap-1.5">
                <span>⚠️</span> {calcError}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Search</label>
          <SearchField
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search material code, name, category..."
            className="w-full"
          />
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Category</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Categories</option>
            {MATERIAL_CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Status</label>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* ── Materials Table */}
      {loading ? (
        <LoadingSkeleton type="table" rows={6} />
      ) : filteredMaterials.length === 0 ? (
        <EmptyState
          icon="🪵"
          title="No Raw Materials Found"
          description="Add timber logs, brass ingots, hardware, or paints to establish your manufacturing inventory base."
          actionLabel={canEdit ? "Add First Material" : null}
          onAction={canEdit ? handleOpenCreate : null}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-extrabold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">Code / Material</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Stock UOM</th>
                <th className="py-3 px-4">Purchase UOM</th>
                <th className="py-3 px-4">Conversion Ratio</th>
                <th className="py-3 px-4 text-right">Standard Cost</th>
                <th className="py-3 px-4 text-center">Min. Stock Level</th>
                <th className="py-3 px-4">Preferred Supplier</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
              {filteredMaterials.map((mat) => (
                <tr key={mat.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-white">{mat.name}</div>
                    <div className="text-[10px] font-mono text-amber-400 mt-0.5">{mat.code}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-semibold border border-slate-700">
                      {mat.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-slate-200">
                    {mat.stockUnit || mat.uom}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-400">
                    {mat.purchaseUnit || mat.uom}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px]">
                    1 {mat.purchaseUnit} = {mat.conversionRatio} {mat.stockUnit}
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                    ₹{Number(mat.standardUnitCost || 0).toFixed(2)} / {mat.stockUnit || mat.uom}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-mono">
                      {mat.minimumStockLevel || 0} {mat.stockUnit || mat.uom}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-300">
                    {mat.preferredSupplierName || '—'}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <StatusBadge status={mat.status || "Active"} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {canEdit && (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(mat)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs transition border border-slate-700"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(mat)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/30 text-rose-400 text-xs transition border border-slate-700"
                        >
                          🗑️
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 text-slate-200 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <span>{editingMaterial ? '✏️ Edit Raw Material' : '➕ Register Raw Material'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Set standard cost, stock vs purchase UOMs, and reorder levels.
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
                  <label className="block text-xs font-bold text-slate-300 mb-1">Material Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sheesham Timber Log Grade-A"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Material Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RM-WD-SHEESH-01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono uppercase text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Material Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    {MATERIAL_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Preferred Supplier</label>
                  <select
                    value={formData.preferredSupplierId}
                    onChange={handleSupplierChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    <option value="">No Preferred Supplier</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.paymentTerms})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* UOM and Conversion */}
              <div className="p-3.5 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="text-[11px] font-extrabold text-amber-400 uppercase tracking-wider">
                  Units of Measurement & Explicit Conversion
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Stock Keeping Unit (SKU UOM)</label>
                    <select
                      value={formData.stockUnit}
                      onChange={(e) => setFormData({ ...formData, stockUnit: e.target.value, uom: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    >
                      {STANDARD_UOMS.map(u => (
                        <option key={u.code} value={u.code}>{u.code} — {u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Purchase Inward Unit</label>
                    <select
                      value={formData.purchaseUnit}
                      onChange={(e) => setFormData({ ...formData, purchaseUnit: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    >
                      {STANDARD_UOMS.map(u => (
                        <option key={u.code} value={u.code}>{u.code} — {u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">
                      Conversion Ratio (1 Purchase = X Stock)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      required
                      value={formData.conversionRatio}
                      onChange={(e) => setFormData({ ...formData, conversionRatio: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Standard Cost and Min Stock */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Standard Unit Cost (INR / {formData.stockUnit}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.standardUnitCost}
                    onChange={(e) => setFormData({ ...formData, standardUnitCost: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Minimum Reorder Stock Level ({formData.stockUnit})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="10"
                    value={formData.minimumStockLevel}
                    onChange={(e) => setFormData({ ...formData, minimumStockLevel: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-400 font-bold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Technical Notes & Moisture Specs</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Moisture content below 12%, kiln dried, brass alloy CuZn40..."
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
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingMaterial ? 'Update Material' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
