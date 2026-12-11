import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getProducts,
  getProductCategories,
  createProduct,
  updateProduct,
  archiveProduct,
  createProductCategory,
  uploadProductImage,
  isSkuUnique,
  PRODUCT_TYPES,
  MATERIAL_TYPES,
  FINISHES,
  DIMENSION_UNITS,
  WEIGHT_UNITS
} from '../services/productService';
import { PageHeader, Button, SearchField, StatusBadge, EmptyState, LoadingSkeleton } from '../components/ui';

export default function Products() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canEdit = ['Owner', 'Admin', 'Manager', 'Production', 'Inventory'].includes(role);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [skuCheckLoading, setSkuCheckLoading] = useState(false);
  const [skuAvailable, setSkuAvailable] = useState(null);

  // Form State
  const initialForm = {
    name: '',
    sku: '',
    category: '',
    subcategory: '',
    productType: 'Finished Goods',
    materialType: 'Wood / Timber',
    dimensions: { length: '', width: '', height: '', unit: 'cm' },
    weight: { value: '', unit: 'kg' },
    finish: 'Natural Raw',
    hsnCode: '',
    sellingPrice: '',
    estimatedManufacturingCost: '',
    status: 'Active',
    description: '',
    photos: [],
    variants: []
  };
  const [formData, setFormData] = useState(initialForm);
  const [uploadingImage, setUploadingImage] = useState(false);

  // New Category State
  const [newCatName, setNewCatName] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');

  // Variant input
  const [variantName, setVariantName] = useState('');
  const [variantSku, setVariantSku] = useState('');
  const [variantPrice, setVariantPrice] = useState('');

  const loadData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const [prods, cats] = await Promise.all([
        getProducts(tenantId),
        getProductCategories(tenantId)
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      console.error("Failed to load products data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [tenantId]);

  // SKU Live Validation
  const handleSkuBlur = async () => {
    const sku = formData.sku.trim();
    if (!sku || !tenantId) {
      setSkuAvailable(null);
      return;
    }
    setSkuCheckLoading(true);
    try {
      const isUnique = await isSkuUnique(tenantId, sku, editingProduct?.id);
      setSkuAvailable(isUnique);
    } catch (err) {
      console.error("SKU check error:", err);
    } finally {
      setSkuCheckLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormData({
      ...initialForm,
      category: categories[0]?.name || 'Home Decor'
    });
    setSkuAvailable(null);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setEditingProduct(prod);
    setFormData({
      name: prod.name || '',
      sku: prod.sku || '',
      category: prod.category || '',
      subcategory: prod.subcategory || '',
      productType: prod.productType || 'Finished Goods',
      materialType: prod.materialType || 'Wood / Timber',
      dimensions: {
        length: prod.dimensions?.length || '',
        width: prod.dimensions?.width || '',
        height: prod.dimensions?.height || '',
        unit: prod.dimensions?.unit || 'cm'
      },
      weight: {
        value: prod.weight?.value || '',
        unit: prod.weight?.unit || 'kg'
      },
      finish: prod.finish || 'Natural Raw',
      hsnCode: prod.hsnCode || '',
      sellingPrice: prod.sellingPrice || '',
      estimatedManufacturingCost: prod.estimatedManufacturingCost || '',
      status: prod.status || 'Active',
      description: prod.description || '',
      photos: prod.photos || [],
      variants: prod.variants || []
    });
    setSkuAvailable(true);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !tenantId) return;
    setUploadingImage(true);
    setFormError('');
    try {
      const uploaded = await uploadProductImage(tenantId, file, editingProduct?.id || 'new');
      setFormData(prev => ({
        ...prev,
        photos: [...prev.photos, uploaded.url]
      }));
    } catch (err) {
      setFormError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleRemovePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index)
    }));
  };

  const handleAddVariant = () => {
    if (!variantName.trim() || !variantSku.trim()) return;
    setFormData(prev => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          name: variantName.trim(),
          sku: variantSku.trim().toUpperCase(),
          price: Number(variantPrice) || prev.sellingPrice
        }
      ]
    }));
    setVariantName('');
    setVariantSku('');
    setVariantPrice('');
  };

  const handleRemoveVariant = (index) => {
    setFormData(prev => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Product Name is required.');
      return;
    }
    if (!formData.sku.trim()) {
      setFormError('Product SKU is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingProduct) {
        await updateProduct(tenantId, editingProduct.id, formData);
      } else {
        await createProduct(tenantId, formData);
      }
      setIsFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (prod) => {
    if (!window.confirm(`Are you sure you want to archive product "${prod.name}" (${prod.sku})?`)) return;
    try {
      await archiveProduct(tenantId, prod.id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to archive product.');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const subs = newCatSubs
        ? newCatSubs.split(',').map(s => s.trim()).filter(Boolean)
        : [];
      await createProductCategory(tenantId, { name: newCatName, subcategories: subs });
      setNewCatName('');
      setNewCatSubs('');
      setIsCategoryModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to create category.');
    }
  };

  // Filtered Products
  const filteredProducts = products.filter(p => {
    const matchesSearch = !searchTerm ||
      (p.name && p.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.hsnCode && p.hsnCode.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesType = selectedType === 'All' || p.productType === selectedType;
    const matchesStatus = selectedStatus === 'All' || p.status === selectedStatus;

    return matchesSearch && matchesCat && matchesType && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Standardized Header */}
      <PageHeader
        category="Masters"
        title="Product Master"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-secondary)]">
            {filteredProducts.length} Items
          </span>
        }
        subtitle="Manage manufactured handicraft articles, SKUs, dimensions, finishes, and variants."
        secondaryActions={
          canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              icon={<span>📁</span>}
              onClick={() => setIsCategoryModalOpen(true)}
            >
              Categories
            </Button>
          ) : null
        }
        primaryAction={
          canEdit ? {
            label: "Add Product",
            variant: "primary",
            size: "sm",
            icon: <span>➕</span>,
            onClick: handleOpenCreate
          } : null
        }
      />

      {/* ── Themed Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 sm:p-4 rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">
            Search
          </label>
          <SearchField
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, SKU, HSN..."
            className="w-full"
          />
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">
            Category
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">
            Product Type
          </label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Types</option>
            {PRODUCT_TYPES.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-black text-[var(--text-secondary)] mb-1 uppercase tracking-wider">
            Status
          </label>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full rounded-xl px-3 py-2 text-xs font-medium border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>
        </div>
      </div>

      {/* ── Product List Table / Grid */}
      {loading ? (
        <LoadingSkeleton type="table" rows={6} />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon="📦"
          title="No Products Found"
          description={
            searchTerm || selectedCategory !== 'All'
              ? 'No products matched your active search or filter criteria.'
              : 'Your product catalog is empty. Click "Add Product" to create your first article.'
          }
          actionLabel={canEdit && !searchTerm ? "Add First Product" : null}
          onAction={canEdit && !searchTerm ? handleOpenCreate : null}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-[var(--bg-surface)] border-[var(--border-color)] shadow-sm">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-extrabold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">Article</th>
                <th className="py-3 px-4">SKU / HSN</th>
                <th className="py-3 px-4">Category & Material</th>
                <th className="py-3 px-4">Dimensions & Weight</th>
                <th className="py-3 px-4">Finish</th>
                <th className="py-3 px-4 text-right">Selling Price</th>
                <th className="py-3 px-4 text-right">Est. Mfg Cost</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
              {filteredProducts.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-800/40 transition group">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700/80 overflow-hidden flex items-center justify-center flex-shrink-0 text-base">
                        {prod.photos && prod.photos[0] ? (
                          <img src={prod.photos[0]} alt={prod.name} className="w-full h-full object-cover" />
                        ) : (
                          '🏺'
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-white group-hover:text-orange-400 transition">
                          {prod.name}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                            {prod.productType}
                          </span>
                          {prod.variants && prod.variants.length > 0 && (
                            <span className="text-amber-400 font-semibold">
                              +{prod.variants.length} Variants
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-mono font-bold text-orange-400">{prod.sku}</div>
                    <div className="text-[10px] text-slate-500 font-mono">HSN: {prod.hsnCode || '—'}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-slate-300 font-semibold">{prod.category}</div>
                    <div className="text-[10px] text-slate-500">{prod.materialType}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-slate-300">
                      {prod.dimensions?.length || 0} × {prod.dimensions?.width || 0} × {prod.dimensions?.height || 0} {prod.dimensions?.unit || 'cm'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {prod.weight?.value || 0} {prod.weight?.unit || 'kg'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px]">
                      {prod.finish || 'Standard'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                    ₹{Number(prod.sellingPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-amber-400">
                    ₹{Number(prod.estimatedManufacturingCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <StatusBadge status={prod.status || "Active"} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setViewingProduct(prod)}
                        title="View Details"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition border border-slate-700"
                      >
                        👁️
                      </button>
                      {canEdit && (
                        <>
                          <button
                            onClick={() => handleOpenEdit(prod)}
                            title="Edit Product"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs transition border border-slate-700"
                          >
                            ✏️
                          </button>
                          {prod.status !== 'Archived' && (
                            <button
                              onClick={() => handleArchive(prod)}
                              title="Archive Product"
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/30 text-rose-400 text-xs transition border border-slate-700"
                            >
                              🗄️
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Product Add/Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 text-slate-200 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
              <div>
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <span>{editingProduct ? '✏️ Edit Product' : '➕ Add Handicraft Product'}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Complete technical specification, SKU, and dimensions.
                </p>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-white p-1 text-lg rounded-lg"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                <span>⚠️</span> {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Row 1: Name and SKU */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Product / Article Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Carved Sheesham Coffee Table"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                    <span>Unique SKU *</span>
                    {skuCheckLoading && <span className="text-[10px] text-slate-400">Checking uniqueness...</span>}
                    {skuAvailable === true && <span className="text-[10px] text-emerald-400">✓ SKU Available</span>}
                    {skuAvailable === false && <span className="text-[10px] text-rose-400">✗ Duplicate SKU!</span>}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. WD-TBL-001"
                    value={formData.sku}
                    onBlur={handleSkuBlur}
                    onChange={(e) => {
                      setFormData({ ...formData, sku: e.target.value.toUpperCase() });
                      setSkuAvailable(null);
                    }}
                    className={`w-full bg-slate-950 border rounded-xl px-3 py-2 text-xs font-mono uppercase focus:outline-none ${
                      skuAvailable === false
                        ? 'border-rose-500 text-rose-300'
                        : skuAvailable === true
                        ? 'border-emerald-500 text-emerald-300'
                        : 'border-slate-800 text-white focus:border-orange-500'
                    }`}
                  />
                </div>
              </div>

              {/* Row 2: Category, Subcategory, Product Type */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Subcategory</label>
                  <input
                    type="text"
                    placeholder="e.g. Center Tables"
                    value={formData.subcategory}
                    onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Product Type *</label>
                  <select
                    value={formData.productType}
                    onChange={(e) => setFormData({ ...formData, productType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {PRODUCT_TYPES.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 3: Material Type, Finish, HSN Code */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Material Medium</label>
                  <select
                    value={formData.materialType}
                    onChange={(e) => setFormData({ ...formData, materialType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {MATERIAL_TYPES.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Surface Finish / Color</label>
                  <select
                    value={formData.finish}
                    onChange={(e) => setFormData({ ...formData, finish: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {FINISHES.map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">HSN / Tariff Code</label>
                  <input
                    type="text"
                    placeholder="e.g. 9403.60"
                    value={formData.hsnCode}
                    onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Row 4: Dimensions (L, W, H, Unit) & Weight */}
              <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="text-[11px] font-extrabold text-orange-400 uppercase tracking-wider">
                  Physical Specifications
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Length</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="L"
                      value={formData.dimensions.length}
                      onChange={(e) => setFormData({
                        ...formData,
                        dimensions: { ...formData.dimensions, length: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Width</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="W"
                      value={formData.dimensions.width}
                      onChange={(e) => setFormData({
                        ...formData,
                        dimensions: { ...formData.dimensions, width: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Height</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="H"
                      value={formData.dimensions.height}
                      onChange={(e) => setFormData({
                        ...formData,
                        dimensions: { ...formData.dimensions, height: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Dimension Unit</label>
                    <select
                      value={formData.dimensions.unit}
                      onChange={(e) => setFormData({
                        ...formData,
                        dimensions: { ...formData.dimensions, unit: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      {DIMENSION_UNITS.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-900">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Weight Value</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 14.5"
                      value={formData.weight.value}
                      onChange={(e) => setFormData({
                        ...formData,
                        weight: { ...formData.weight, value: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">Weight Unit</label>
                    <select
                      value={formData.weight.unit}
                      onChange={(e) => setFormData({
                        ...formData,
                        weight: { ...formData.weight, unit: e.target.value }
                      })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      {WEIGHT_UNITS.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Row 5: Pricing & Costing */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Selling Price (INR) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.sellingPrice}
                    onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Est. Manufacturing Cost (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Auto-synced from active BOM"
                    value={formData.estimatedManufacturingCost}
                    onChange={(e) => setFormData({ ...formData, estimatedManufacturingCost: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-400 font-bold focus:outline-none focus:border-amber-500"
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
                    <option value="Draft">Draft</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* Photos & Storage Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Product Photos (Tenant-Isolated Cloud Storage)
                </label>
                <div className="flex items-center gap-3 flex-wrap">
                  {formData.photos.map((url, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                      <img src={url} alt={`Upload ${idx}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <label className="cursor-pointer w-16 h-16 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 hover:bg-slate-800/50 flex flex-col items-center justify-center text-slate-400 hover:text-white transition">
                    <span className="text-sm">{uploadingImage ? '⏳' : '📷'}</span>
                    <span className="text-[9px] font-bold mt-0.5">{uploadingImage ? 'Uploading' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingImage}
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Variants Section */}
              <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Product Variants (Size / Finish Options)</span>
                  <span className="text-[10px] text-slate-500">{formData.variants.length} Defined</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Variant name (e.g. Small / Walnut)"
                    value={variantName}
                    onChange={(e) => setVariantName(e.target.value)}
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="Variant SKU"
                    value={variantSku}
                    onChange={(e) => setVariantSku(e.target.value.toUpperCase())}
                    className="w-32 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-mono uppercase text-white"
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    value={variantPrice}
                    onChange={(e) => setVariantPrice(e.target.value)}
                    className="w-24 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddVariant}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
                  >
                    + Add
                  </button>
                </div>

                {formData.variants.length > 0 && (
                  <div className="space-y-1.5">
                    {formData.variants.map((v, i) => (
                      <div key={i} className="flex items-center justify-between px-3 py-1.5 bg-slate-900 rounded-lg text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{v.name}</span>
                          <span className="font-mono text-orange-400 text-[11px]">({v.sku})</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-emerald-400 font-bold">₹{v.price}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveVariant(i)}
                            className="text-rose-400 hover:text-rose-300 font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Description & Artisan Notes</label>
                <textarea
                  rows={2}
                  placeholder="Material provenance, carving tradition, packaging guidelines..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || skuAvailable === false}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white text-xs font-black transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Category Management Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <h3 className="text-base font-bold text-white">📁 Manage Product Categories</h3>
              <button onClick={() => setIsCategoryModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-3 mb-5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Marble Inlay Art"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Subcategories (comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Coasters, Tabletops, Idols"
                  value={newCatSubs}
                  onChange={(e) => setNewCatSubs(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition"
              >
                + Add Category
              </button>
            </form>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Existing Categories</div>
              {categories.map((c) => (
                <div key={c.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                  <div className="font-bold text-white">{c.name}</div>
                  {c.subcategories && c.subcategories.length > 0 && (
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {c.subcategories.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Product View Modal */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏺</span>
                <h3 className="text-base font-bold text-white">{viewingProduct.name}</h3>
              </div>
              <button onClick={() => setViewingProduct(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {viewingProduct.photos && viewingProduct.photos[0] && (
              <div className="w-full h-48 rounded-2xl overflow-hidden bg-black/40 border border-slate-800">
                <img src={viewingProduct.photos[0]} alt={viewingProduct.name} className="w-full h-full object-contain" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">SKU</span>
                <span className="font-mono font-bold text-orange-400">{viewingProduct.sku}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">HSN Code</span>
                <span className="font-mono text-slate-300">{viewingProduct.hsnCode || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Category</span>
                <span className="text-slate-300">{viewingProduct.category}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Material</span>
                <span className="text-slate-300">{viewingProduct.materialType}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Dimensions</span>
                <span className="text-slate-300">
                  {viewingProduct.dimensions?.length} × {viewingProduct.dimensions?.width} × {viewingProduct.dimensions?.height} {viewingProduct.dimensions?.unit}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Weight</span>
                <span className="text-slate-300">{viewingProduct.weight?.value} {viewingProduct.weight?.unit}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Selling Price</span>
                <span className="text-emerald-400 font-bold">₹{viewingProduct.sellingPrice}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Est. Mfg Cost</span>
                <span className="text-amber-400 font-bold">₹{viewingProduct.estimatedManufacturingCost || 0}</span>
              </div>
            </div>

            {viewingProduct.description && (
              <p className="text-xs text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                {viewingProduct.description}
              </p>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => setViewingProduct(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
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
