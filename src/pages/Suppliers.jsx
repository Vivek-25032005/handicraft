import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  PAYMENT_TERMS
} from '../services/supplierService';
import { MATERIAL_CATEGORIES } from '../services/rawMaterialService';
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function Suppliers() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canEdit = ['Owner', 'Admin', 'Manager', 'Inventory', 'Accounts'].includes(role);

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const initialForm = {
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    materialCategories: [],
    paymentTerms: 'Net 30 Days',
    address: { street: '', city: '', state: '', pincode: '', country: 'India' },
    status: 'Active',
    notes: ''
  };
  const [formData, setFormData] = useState(initialForm);

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const data = await getSuppliers(tenantId);
      setSuppliers(data);
    } catch (err) {
      console.error("Error loading suppliers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  const handleOpenCreate = () => {
    setEditingSupplier(null);
    setFormData(initialForm);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (supp) => {
    setEditingSupplier(supp);
    setFormData({
      name: supp.name || '',
      contactPerson: supp.contactPerson || '',
      phone: supp.phone || '',
      email: supp.email || '',
      gstin: supp.gstin || '',
      pan: supp.pan || '',
      materialCategories: supp.materialCategories || [],
      paymentTerms: supp.paymentTerms || 'Net 30 Days',
      address: {
        street: supp.address?.street || '',
        city: supp.address?.city || '',
        state: supp.address?.state || '',
        pincode: supp.address?.pincode || '',
        country: supp.address?.country || 'India'
      },
      status: supp.status || 'Active',
      notes: supp.notes || ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleToggleCategory = (cat) => {
    const current = formData.materialCategories || [];
    if (current.includes(cat)) {
      setFormData({
        ...formData,
        materialCategories: current.filter(c => c !== cat)
      });
    } else {
      setFormData({
        ...formData,
        materialCategories: [...current, cat]
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Supplier Name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingSupplier) {
        await updateSupplier(tenantId, editingSupplier.id, formData);
      } else {
        await createSupplier(tenantId, formData);
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (supp) => {
    if (!window.confirm(`Delete supplier "${supp.name}"?`)) return;
    try {
      await deleteSupplier(tenantId, supp.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to delete supplier.');
    }
  };

  const filteredSuppliers = suppliers.filter(s => {
    const matchesSearch = !searchTerm ||
      (s.name && s.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.gstin && s.gstin.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (s.contactPerson && s.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesTerm = selectedTerm === 'All' || s.paymentTerms === selectedTerm;
    return matchesSearch && matchesTerm;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Masters"
        title="Suppliers & Vendors"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
            {filteredSuppliers.length} Vendors
          </span>
        }
        subtitle="Vendor directory, GSTIN tax identifiers, contact details, and commercial payment terms."
        primaryAction={
          canEdit ? {
            label: "Add Supplier",
            variant: "primary",
            size: "sm",
            icon: <span>➕</span>,
            onClick: handleOpenCreate
          } : null
        }
      />

      {/* ── Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Search</label>
          <SearchField
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search vendor name, GSTIN, contact person..."
            className="w-full"
          />
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">Payment Terms</label>
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Payment Terms</option>
            {PAYMENT_TERMS.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Table */}
      {loading ? (
        <LoadingSkeleton type="cards" count={3} />
      ) : filteredSuppliers.length === 0 ? (
        <EmptyState
          icon="🤝"
          title="No Suppliers Registered"
          description="Maintain authorized vendor contacts, GSTIN numbers, and payment terms for timber and raw material procurement."
          actionLabel={canEdit ? "Add First Supplier" : null}
          onAction={canEdit ? handleOpenCreate : null}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map((supp) => (
            <div
              key={supp.id}
              className="p-5 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm hover:border-[var(--primary)] transition-all space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[var(--text-primary)] text-sm">{supp.name}</h3>
                    {supp.contactPerson && (
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5 font-medium">Contact: {supp.contactPerson}</div>
                    )}
                  </div>
                  <StatusBadge status={supp.status || "Active"} />
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-mono text-[10px]">GSTIN:</span>
                    <span className="font-mono text-cyan-400 font-bold">{supp.gstin || 'Not Provided'}</span>
                  </div>
                  {supp.phone && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 text-[10px]">📞</span>
                      <span>{supp.phone}</span>
                    </div>
                  )}
                  {supp.email && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 text-[10px]">✉️</span>
                      <span className="truncate">{supp.email}</span>
                    </div>
                  )}
                  {supp.address?.city && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 text-[10px]">📍</span>
                      <span>{supp.address.city}, {supp.address.state || supp.address.country}</span>
                    </div>
                  )}
                </div>

                {supp.materialCategories && supp.materialCategories.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {supp.materialCategories.map((c, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-400 text-[10px]">
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  {supp.paymentTerms}
                </span>
                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEdit(supp)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs transition border border-slate-700"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDelete(supp)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/30 text-rose-400 text-xs transition border border-slate-700"
                    >
                      🗑️
                    </button>
                  </div>
                )}
              </div>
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
                  <span>{editingSupplier ? '✏️ Edit Supplier' : '➕ Register Supplier'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Supplier commercial information, contact, and GSTIN.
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
                  <label className="block text-xs font-bold text-slate-300 mb-1">Company / Vendor Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Saharanpur Timber Mill & Co."
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Primary Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Rajesh Sharma"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="accounts@vendor.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">GSTIN Number</label>
                  <input
                    type="text"
                    placeholder="07AAAAA0000A1Z5"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono uppercase text-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Payment Terms</label>
                  <select
                    value={formData.paymentTerms}
                    onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    {PAYMENT_TERMS.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Material Categories Supplied</label>
                <div className="flex flex-wrap gap-1.5">
                  {MATERIAL_CATEGORIES.map(cat => {
                    const isSelected = formData.materialCategories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => handleToggleCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition border ${
                          isSelected
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {isSelected ? '✓ ' : ''}{cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Saharanpur / Moradabad"
                    value={formData.address.city}
                    onChange={(e) => setFormData({
                      ...formData,
                      address: { ...formData.address, city: e.target.value }
                    })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="e.g. Uttar Pradesh"
                    value={formData.address.state}
                    onChange={(e) => setFormData({
                      ...formData,
                      address: { ...formData.address, state: e.target.value }
                    })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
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
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-white text-xs font-black transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingSupplier ? 'Update Supplier' : 'Register Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
