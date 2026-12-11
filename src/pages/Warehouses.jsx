import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  WAREHOUSE_TYPES
} from '../services/warehouseService';
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function Warehouses() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canEdit = ['Owner', 'Admin', 'Manager', 'Inventory'].includes(role);

  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Locations tag input
  const [newLocationTag, setNewLocationTag] = useState('');

  const initialForm = {
    code: '',
    name: '',
    type: 'Main Factory / Shop Floor',
    factoryAssociation: 'Unit 1',
    address: '',
    city: '',
    state: '',
    capacityNote: '',
    storageLocations: ['Aisle A', 'Aisle B', 'Rack 1', 'Rack 2', 'Bay 1'],
    status: 'Active'
  };
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const data = await getWarehouses(tenantId);
      setWarehouses(data);
    } catch (err) {
      console.error("Error loading warehouses:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  const handleOpenCreate = () => {
    setEditingWh(null);
    setFormData(initialForm);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (wh) => {
    setEditingWh(wh);
    setFormData({
      code: wh.code || '',
      name: wh.name || '',
      type: wh.type || 'Main Factory / Shop Floor',
      factoryAssociation: wh.factoryAssociation || 'Unit 1',
      address: wh.address || '',
      city: wh.city || '',
      state: wh.state || '',
      capacityNote: wh.capacityNote || '',
      storageLocations: wh.storageLocations || [],
      status: wh.status || 'Active'
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleAddLocationTag = () => {
    if (!newLocationTag.trim()) return;
    setFormData(prev => ({
      ...prev,
      storageLocations: [...(prev.storageLocations || []), newLocationTag.trim()]
    }));
    setNewLocationTag('');
  };

  const handleRemoveLocationTag = (index) => {
    setFormData(prev => ({
      ...prev,
      storageLocations: prev.storageLocations.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim() || !formData.code.trim()) {
      setFormError('Both Warehouse Name and Code are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingWh) {
        await updateWarehouse(tenantId, editingWh.id, formData);
      } else {
        await createWarehouse(tenantId, formData);
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save warehouse.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (wh) => {
    if (!window.confirm(`Delete warehouse "${wh.name}" (${wh.code})? Note: ensure no live stock is residing in this location.`)) return;
    try {
      await deleteWarehouse(tenantId, wh.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete warehouse.');
    }
  };

  const filteredWarehouses = warehouses.filter(w =>
    !searchTerm ||
    (w.name && w.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (w.code && w.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (w.factoryAssociation && w.factoryAssociation.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Masters"
        title="Warehouses & Factory Hubs"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
            {filteredWarehouses.length} Locations
          </span>
        }
        subtitle="Multi-facility tracking across timber yards, seasoning kilns, carving units, and central dispatch warehouses."
        primaryAction={
          canEdit ? {
            label: "Add Warehouse",
            variant: "primary",
            size: "sm",
            icon: <span>➕</span>,
            onClick: handleOpenCreate
          } : null
        }
      />

      {/* ── Search Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm max-w-md">
        <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Search</label>
        <SearchField
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search warehouse code, name, factory unit..."
          className="w-full"
        />
      </div>

      {/* ── Warehouses Grid */}
      {loading ? (
        <LoadingSkeleton type="cards" count={3} />
      ) : filteredWarehouses.length === 0 ? (
        <EmptyState
          icon="🏭"
          title="No Warehouses Configured"
          description="Create distinct physical warehouses (e.g. Sawmill Yard, Main Assembly Floor, Finished Goods Depot) for multi-location inventory."
          actionLabel={canEdit ? "Add First Warehouse" : null}
          onAction={canEdit ? handleOpenCreate : null}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredWarehouses.map((wh) => (
            <div
              key={wh.id}
              className="p-5 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm hover:border-[var(--primary)] transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500 flex items-center justify-center text-lg font-bold">
                      🏢
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--text-primary)] text-sm">{wh.name}</h3>
                      <span className="font-mono text-[11px] font-bold text-[var(--primary)]">{wh.code}</span>
                    </div>
                  </div>
                  <StatusBadge status={wh.status || "Active"} />
                </div>

                <div className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] font-medium">Facility Type</span>
                    <span className="font-semibold text-[var(--text-primary)]">{wh.type}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)] font-medium">Factory Unit</span>
                    <span className="font-semibold text-[var(--text-primary)]">{wh.factoryAssociation}</span>
                  </div>
                  {wh.city && (
                    <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-500">Location</span>
                      <span className="font-semibold text-slate-200">{wh.city}{wh.state ? `, ${wh.state}` : ''}</span>
                    </div>
                  )}
                  {wh.capacityNote && (
                    <div className="py-1 text-slate-400 text-[11px]">
                      <span className="text-slate-500 block text-[10px] uppercase font-bold">Capacity Specs</span>
                      {wh.capacityNote}
                    </div>
                  )}
                </div>

                {wh.storageLocations && wh.storageLocations.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-slate-800/80">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Racks, Bins & Aisles
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {wh.storageLocations.map((loc, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300">
                          {loc}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleOpenEdit(wh)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold transition border border-slate-700 flex items-center gap-1"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    onClick={() => handleDelete(wh)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/30 text-rose-400 text-xs font-bold transition border border-slate-700 flex items-center gap-1"
                  >
                    🗑️
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 text-slate-200 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <span>{editingWh ? '✏️ Edit Warehouse Location' : '➕ Register Warehouse'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure stock storage hubs, rack identifiers, and factory assignments.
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
                  <label className="block text-xs font-bold text-slate-300 mb-1">Warehouse Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Main Timber Yard & Seasoning"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Warehouse Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. WH-TIMBER-01"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono uppercase text-blue-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Facility Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    {WAREHOUSE_TYPES.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Factory Unit Association</label>
                  <input
                    type="text"
                    placeholder="e.g. Plant 1 / Sawmill Division"
                    value={formData.factoryAssociation}
                    onChange={(e) => setFormData({ ...formData, factoryAssociation: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">City / Industrial Area</label>
                  <input
                    type="text"
                    placeholder="e.g. Saharanpur Industrial Area"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">State / Province</label>
                  <input
                    type="text"
                    placeholder="e.g. Uttar Pradesh"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Racks / Bins / Aisles tags */}
              <div className="p-3.5 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-2.5">
                <label className="block text-xs font-bold text-slate-300">
                  Stock Storage References (Racks, Bins, Bays, Aisles)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Rack C-04 or Bay 12"
                    value={newLocationTag}
                    onChange={(e) => setNewLocationTag(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddLocationTag}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
                  >
                    + Add Reference
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {formData.storageLocations.map((loc, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300 flex items-center gap-1.5">
                      {loc}
                      <button
                        type="button"
                        onClick={() => handleRemoveLocationTag(i)}
                        className="text-rose-400 hover:text-rose-300 font-bold"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Storage Capacity & Floor Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. 5,000 CFT timber log capacity, fork-lift accessible, weather-sealed..."
                  value={formData.capacityNote}
                  onChange={(e) => setFormData({ ...formData, capacityNote: e.target.value })}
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
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs font-black transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingWh ? 'Update Warehouse' : 'Register Warehouse'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
