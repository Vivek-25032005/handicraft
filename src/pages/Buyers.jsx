import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  CUSTOMER_TYPES,
  CURRENCIES
} from "../services/crmService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatCard,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function Buyers() {
  const { tenant, role } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Sales", "Accounts"].includes(role);

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const initialForm = {
    customerType: "DOMESTIC",
    companyName: "",
    contactPerson: "",
    email: "",
    phone: "",
    country: "India",
    state: "",
    city: "",
    pincode: "",
    billingAddress: "",
    shippingAddress: "",
    gstin: "",
    taxId: "",
    currency: "INR",
    creditLimit: 250000,
    paymentTerms: "30_DAYS_NET",
    status: "ACTIVE",
    notes: ""
  };

  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (!tenantId) return;
    loadCustomers();
  }, [tenantId, filterType]);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const data = await getCustomers(tenantId, {
        customerType: filterType,
        search: searchQuery
      });
      setCustomers(data);
    } catch (err) {
      console.error("Error loading buyers:", err);
      setErrorToast("Failed to load customer profiles.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadCustomers();
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setFormData(initialForm);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (c) => {
    setIsEditing(true);
    setSelectedCustomer(c);
    setFormData({
      customerType: c.customerType || "DOMESTIC",
      companyName: c.companyName || "",
      contactPerson: c.contactPerson || "",
      email: c.email || "",
      phone: c.phone || "",
      country: c.country || "India",
      state: c.state || "",
      city: c.city || "",
      pincode: c.pincode || "",
      billingAddress: c.billingAddress || "",
      shippingAddress: c.shippingAddress || "",
      gstin: c.gstin || "",
      taxId: c.taxId || "",
      currency: c.currency || "INR",
      creditLimit: c.creditLimit || 250000,
      paymentTerms: c.paymentTerms || "30_DAYS_NET",
      status: c.status || "ACTIVE",
      notes: c.notes || ""
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSubmitting(true);
    setErrorToast("");

    try {
      if (isEditing && selectedCustomer) {
        await updateCustomer(tenantId, selectedCustomer.id, formData);
        setSuccessToast(`Customer ${formData.companyName} updated.`);
      } else {
        await createCustomer(tenantId, formData);
        setSuccessToast(`Customer ${formData.companyName} registered.`);
      }
      setIsModalOpen(false);
      loadCustomers();
    } catch (err) {
      console.error("Error saving customer:", err);
      setErrorToast(err.message || "Failed to save customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Are you sure you want to delete customer ${c.companyName}?`)) return;
    try {
      await deleteCustomer(tenantId, c.id);
      setSuccessToast(`Customer ${c.companyName} deleted.`);
      loadCustomers();
    } catch (err) {
      console.error("Error deleting customer:", err);
      setErrorToast("Failed to delete customer.");
    }
  };

  // Stats
  const totalDomestic = customers.filter(c => c.customerType === "DOMESTIC").length;
  const totalExport = customers.filter(c => c.customerType === "EXPORT").length;
  const totalOutstanding = customers.reduce((sum, c) => sum + (c.currentOutstanding || 0), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Customer / Buyer CRM"
        description="B2B accounts directory for domestic retail chains, wholesalers and international export buyers."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={handleOpenAdd}
              className="text-xs font-bold"
            >
              + Register Buyer / Customer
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

      {/* ── Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Accounts"
          value={customers.length}
          subtitle="Active verified buyers"
          icon="🏛️"
          accent="primary"
        />
        <StatCard
          title="Domestic Buyers"
          value={totalDomestic}
          subtitle="GST registered in India"
          icon="🇮🇳"
          accent="cyan"
        />
        <StatCard
          title="Export Buyers"
          value={totalExport}
          subtitle="Overseas import partners"
          icon="🌐"
          accent="purple"
        />
        <StatCard
          title="Total Outstanding"
          value={`₹${totalOutstanding.toLocaleString("en-IN")}`}
          subtitle="Receivables from invoices"
          icon="💳"
          accent="rose"
        />
      </div>

      {/* ── Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex gap-2 w-full md:w-auto">
          {["All", "DOMESTIC", "EXPORT"].map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                filterType === type
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {type === "All" ? "All Types" : type}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full md:w-auto">
          <SearchField
            placeholder="Search by company, person, GSTIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery("")}
            className="w-full md:w-72"
          />
          <Button
            type="submit"
            variant="secondary"
            className="text-xs whitespace-nowrap"
          >
            Search
          </Button>
        </form>
      </div>

      {/* ── Customers Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : customers.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No customers found"
              description="Register domestic or international clients to start generating quotations and sales orders."
              action={
                canManage && (
                  <Button variant="primary" onClick={handleOpenAdd}>
                    + Register First Customer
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
                  <th className="py-3 px-4">Company Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Tax / GSTIN</th>
                  <th className="py-3 px-4">Currency</th>
                  <th className="py-3 px-4 text-right">Credit Limit</th>
                  <th className="py-3 px-4 text-right">Outstanding</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-100">{c.companyName}</div>
                      <div className="text-[10px] text-slate-400">{c.paymentTerms?.replace(/_/g, " ")}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        c.customerType === "EXPORT"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                          : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      }`}>
                        {c.customerType}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div>{c.contactPerson || "—"}</div>
                      <div className="text-[10px] text-slate-400">{c.email || c.phone}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{c.city || c.state || "—"}</div>
                      <div className="text-[10px] text-slate-400">{c.country}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {c.gstin || c.taxId || "—"}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-200">
                      {c.currency}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      ₹{(c.creditLimit || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold">
                      <span className={(c.currentOutstanding || 0) > 0 ? "text-rose-400" : "text-emerald-400"}>
                        ₹{(c.currentOutstanding || 0).toLocaleString("en-IN")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedCustomer(c);
                            setIsDetailModalOpen(true);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold"
                        >
                          View
                        </button>
                        {canManage && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(c)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(c)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-900/50 text-rose-400 text-[10px] font-bold"
                            >
                              ✕
                            </button>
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
      </div>

      {/* ── Create / Edit Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-2xl shadow-2xl my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>{isEditing ? "✏️ Edit Buyer Profile" : "➕ Register New Buyer"}</span>
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Customer Type</label>
                  <select
                    value={formData.customerType}
                    onChange={(e) => {
                      const t = e.target.value;
                      setFormData(prev => ({
                        ...prev,
                        customerType: t,
                        currency: t === "EXPORT" ? "USD" : "INR",
                        country: t === "EXPORT" ? "United States" : "India"
                      }));
                    }}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="DOMESTIC">DOMESTIC (Indian Market)</option>
                    <option value="EXPORT">EXPORT (Overseas Buyer)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    placeholder="e.g. Acme Crafts LLC"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Contact Person</label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="e.g. John Doe"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="buyer@example.com"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Phone Number</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+1 555-0192"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Country</label>
                  <input
                    type="text"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">State / Province</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="e.g. Rajasthan or California"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">City & Pincode</label>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="City"
                      className="w-1/2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                    />
                    <input
                      type="text"
                      value={formData.pincode}
                      onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                      placeholder="Zip / Pin"
                      className="w-1/2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                    />
                  </div>
                </div>

                {formData.customerType === "DOMESTIC" ? (
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase">GSTIN (15 Digits)</label>
                    <input
                      type="text"
                      value={formData.gstin}
                      onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                      placeholder="08AAAAA0000A1Z5"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono uppercase"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Tax ID / VAT / EIN / IEC</label>
                    <input
                      type="text"
                      value={formData.taxId}
                      onChange={(e) => setFormData({ ...formData, taxId: e.target.value.toUpperCase() })}
                      placeholder="Overseas Tax ID or IEC"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                    />
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Preferred Currency</label>
                  <select
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                  >
                    {CURRENCIES.map(curr => (
                      <option key={curr} value={curr}>{curr}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Credit Limit (₹ or Curr Eqv)</label>
                  <input
                    type="number"
                    value={formData.creditLimit}
                    onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Terms</label>
                  <select
                    value={formData.paymentTerms}
                    onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="100_ADVANCE">100% Advance Payment</option>
                    <option value="50_ADVANCE_50_BEFORE_DISPATCH">50% Advance / 50% Before Dispatch</option>
                    <option value="30_DAYS_NET">30 Days Net Credit</option>
                    <option value="60_DAYS_NET">60 Days Net Credit</option>
                    <option value="LC_AT_SIGHT">Letter of Credit (LC at Sight)</option>
                    <option value="AGAINST_BL_SCAN">Against Bill of Lading (BL) Scan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Billing Address</label>
                <textarea
                  rows="2"
                  value={formData.billingAddress}
                  onChange={(e) => setFormData({ ...formData, billingAddress: e.target.value })}
                  placeholder="Official billing address..."
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Shipping Address / Port</label>
                <textarea
                  rows="2"
                  value={formData.shippingAddress}
                  onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                  placeholder="Delivery location or designated export freight forwarder hub..."
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                />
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
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {submitting ? "Saving..." : isEditing ? "Update Buyer" : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Detail View Modal */}
      {isDetailModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-start pb-4 border-b border-slate-800">
              <div>
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase mb-1 ${
                  selectedCustomer.customerType === "EXPORT"
                    ? "bg-purple-500/20 text-purple-300"
                    : "bg-blue-500/20 text-blue-300"
                }`}>
                  {selectedCustomer.customerType} BUYER
                </span>
                <h2 className="text-lg font-black text-slate-100">{selectedCustomer.companyName}</h2>
                <p className="text-xs text-slate-400">{selectedCustomer.contactPerson}</p>
              </div>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Outstanding Balance</span>
                  <span className="font-mono font-bold text-sm text-rose-400">
                    ₹{(selectedCustomer.currentOutstanding || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Credit Limit</span>
                  <span className="font-mono font-bold text-sm text-slate-200">
                    ₹{(selectedCustomer.creditLimit || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Tax ID / GSTIN</span>
                <span className="font-mono text-slate-200">{selectedCustomer.gstin || selectedCustomer.taxId || "Not specified"}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Payment Terms</span>
                <span className="text-slate-200 font-bold">{selectedCustomer.paymentTerms?.replace(/_/g, " ")}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Billing Address</span>
                <p className="text-slate-300 whitespace-pre-wrap">{selectedCustomer.billingAddress || "—"}</p>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Shipping Destination</span>
                <p className="text-slate-300 whitespace-pre-wrap">{selectedCustomer.shippingAddress || "—"}</p>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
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
