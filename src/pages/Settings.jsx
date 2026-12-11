import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { db } from "../services/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import ThemeToggle from "../components/ThemeToggle";
import {
  PageHeader,
  Button,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

const SETTINGS_TABS = [
  { id: "profile", label: "Company Profile", icon: "🏢" },
  { id: "appearance", label: "Appearance & Theme", icon: "🎨" },
  { id: "tax", label: "GST & Tax Compliance", icon: "📋" },
  { id: "export", label: "Export & Customs (LUT/IEC)", icon: "🚢" },
  { id: "banking", label: "Bank & Invoice Details", icon: "🏦" },
  { id: "subscription", label: "Tenant & Plan Details", icon: "🔐" }
];

const BUSINESS_TYPES = [
  "Domestic Solid Wood & Inlay Furniture",
  "Handcrafted Metalware & Decorative Export Artefacts",
  "Marble Inlay & Stone Architecture",
  "Handloom, Block Print & Textile Crafts",
  "Leather Goods & Traditional Footwear",
  "Pottery, Terracotta & Ceramic Art",
  "Multi-Craft Integrated Manufacturing"
];

const CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee (Domestic)" },
  { code: "EUR", symbol: "€", name: "Euro (European Union)" },
  { code: "USD", symbol: "$", name: "US Dollar (North America / Global)" },
  { code: "GBP", symbol: "£", name: "British Pound (United Kingdom)" }
];

export default function Settings() {
  const { tenant, tenantId, role } = useAuth();
  const canEdit = ["Owner", "Admin"].includes(role);

  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  const [formData, setFormData] = useState({
    // Profile
    companyName: "",
    businessType: BUSINESS_TYPES[0],
    ownerEmail: "",
    phone: "",
    address: "",
    city: "",
    state: "Rajasthan",
    stateCode: "08",
    pincode: "",
    country: "India",

    // Tax
    gstin: "",
    panNumber: "",
    enableRcm: false,

    // Export & Customs
    iecCode: "",
    lutNumber: "",
    lutExpiryDate: "",
    portOfExport: "INMUN1 (Mundra Port, Gujarat)",
    currency: "INR",

    // Banking
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    swiftBicCode: "",
    paymentTerms: "30_DAYS_NET",
    invoiceFooterNote: "Thank you for supporting traditional Indian artisans and authentic craftsmanship."
  });

  useEffect(() => {
    if (!tenantId) return;
    loadCompanySettings();
  }, [tenantId]);

  const loadCompanySettings = async () => {
    setLoading(true);
    try {
      const docRef = doc(db, "tenants", tenantId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        setFormData(prev => ({
          ...prev,
          companyName: data.companyName || tenant?.companyName || "",
          businessType: data.businessType || prev.businessType,
          ownerEmail: data.ownerEmail || tenant?.ownerEmail || "",
          phone: data.phone || "",
          address: data.address || "",
          city: data.city || "",
          state: data.state || prev.state,
          stateCode: data.stateCode || prev.stateCode,
          pincode: data.pincode || "",
          country: data.country || prev.country,
          gstin: data.gstin || "",
          panNumber: data.panNumber || "",
          enableRcm: Boolean(data.enableRcm),
          iecCode: data.iecCode || data.iec || "",
          lutNumber: data.lutNumber || "",
          lutExpiryDate: data.lutExpiryDate || "",
          portOfExport: data.portOfExport || prev.portOfExport,
          currency: data.currency || prev.currency,
          bankName: data.bankName || "",
          accountHolderName: data.accountHolderName || "",
          accountNumber: data.accountNumber || "",
          ifscCode: data.ifscCode || "",
          swiftBicCode: data.swiftBicCode || "",
          paymentTerms: data.paymentTerms || prev.paymentTerms,
          invoiceFooterNote: data.invoiceFooterNote || prev.invoiceFooterNote
        }));
      } else if (tenant) {
        setFormData(prev => ({
          ...prev,
          companyName: tenant.companyName || "",
          businessType: tenant.businessType || BUSINESS_TYPES[0],
          gstin: tenant.gstin || "",
          state: tenant.state || "Rajasthan",
          stateCode: tenant.stateCode || "08",
          currency: tenant.currency || "INR",
          ownerEmail: tenant.ownerEmail || ""
        }));
      }
    } catch (err) {
      console.error("Failed to load company settings:", err);
      setErrorToast("Could not load company settings: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canEdit) {
      setErrorToast("You do not have permission to modify company settings.");
      return;
    }

    setSaving(true);
    setErrorToast("");
    setSuccessToast("");

    try {
      const docRef = doc(db, "tenants", tenantId);
      const payload = {
        companyName: formData.companyName,
        businessType: formData.businessType,
        ownerEmail: formData.ownerEmail,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        stateCode: formData.stateCode,
        pincode: formData.pincode,
        country: formData.country,
        gstin: formData.gstin,
        panNumber: formData.panNumber,
        enableRcm: Boolean(formData.enableRcm),
        iecCode: formData.iecCode,
        lutNumber: formData.lutNumber,
        lutExpiryDate: formData.lutExpiryDate,
        portOfExport: formData.portOfExport,
        currency: formData.currency,
        bankName: formData.bankName,
        accountHolderName: formData.accountHolderName,
        accountNumber: formData.accountNumber,
        ifscCode: formData.ifscCode,
        swiftBicCode: formData.swiftBicCode,
        paymentTerms: formData.paymentTerms,
        invoiceFooterNote: formData.invoiceFooterNote,
        updatedAt: new Date().toISOString()
      };
      await updateDoc(docRef, payload);
      setSuccessToast("Company settings saved successfully!");
    } catch (err) {
      console.error("Error saving settings:", err);
      setErrorToast(err.message || "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
          <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest">
            Loading Company Settings...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast Notifications */}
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

      {/* Header */}
      <PageHeader
        title="Company & Compliance Settings"
        description="Manage your legal entity, GST/LUT compliance, export declarations, and invoicing presets."
        actions={
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-right">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Tenant Partition</div>
              <div className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400">{tenantId}</div>
            </div>
            {canEdit && (
              <Button
                variant="primary"
                onClick={handleSave}
                disabled={saving}
                className="text-xs font-bold"
              >
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </div>
        }
      />

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {SETTINGS_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === tab.id
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        {/* ── 1. Company Profile */}
        {activeTab === "profile" && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Entity Identity & Factory Address
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Company / Entity Name</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => handleInputChange("companyName", e.target.value)}
                  disabled={!canEdit}
                  required
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Business Craft Specialization</label>
                <select
                  value={formData.businessType}
                  onChange={(e) => handleInputChange("businessType", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                >
                  {BUSINESS_TYPES.map(bt => (
                    <option key={bt} value={bt}>{bt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Official Contact Email</label>
                <input
                  type="email"
                  value={formData.ownerEmail}
                  onChange={(e) => handleInputChange("ownerEmail", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Factory / Office Phone</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => handleInputChange("phone", e.target.value)}
                  disabled={!canEdit}
                  placeholder="+91 98290 12345"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Factory / Registered Workshop Address</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => handleInputChange("address", e.target.value)}
                  disabled={!canEdit}
                  placeholder="Plot No. 42, Heavy Industrial Area, Boranada, Jodhpur"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">City</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => handleInputChange("city", e.target.value)}
                  disabled={!canEdit}
                  placeholder="Jodhpur"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">State / Province</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => handleInputChange("state", e.target.value)}
                  disabled={!canEdit}
                  placeholder="Rajasthan"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">State Code (GST)</label>
                <input
                  type="text"
                  value={formData.stateCode}
                  onChange={(e) => handleInputChange("stateCode", e.target.value)}
                  disabled={!canEdit}
                  placeholder="08"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Pincode</label>
                <input
                  type="text"
                  value={formData.pincode}
                  onChange={(e) => handleInputChange("pincode", e.target.value)}
                  disabled={!canEdit}
                  placeholder="342012"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        )}

        {/* ── 2. GST & Tax Compliance */}
        {activeTab === "tax" && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Indian Goods & Services Tax (GST) Compliance
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">GSTIN (15-digit)</label>
                <input
                  type="text"
                  value={formData.gstin}
                  onChange={(e) => handleInputChange("gstin", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="08AAACM1234F1Z5"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">First 2 digits represent your Home State Code (e.g. 08 for Rajasthan).</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">PAN Number (Permanent Account Number)</label>
                <input
                  type="text"
                  value={formData.panNumber}
                  onChange={(e) => handleInputChange("panNumber", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="AAACM1234F"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="md:col-span-2 p-4 rounded-xl bg-slate-950 border border-slate-800/80">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="rcmToggle"
                    checked={formData.enableRcm}
                    onChange={(e) => handleInputChange("enableRcm", e.target.checked)}
                    disabled={!canEdit}
                    className="w-4 h-4 rounded text-orange-500 focus:ring-0 bg-slate-900 border-slate-700"
                  />
                  <label htmlFor="rcmToggle" className="text-xs font-bold text-slate-300">
                    Enable Reverse Charge Mechanism (RCM) applicability flags for unregistered Karigar / Job Work services
                  </label>
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 ml-7">
                  Section 9(3) / 9(4) of the CGST Act requires the recipient manufacturer to pay GST on reverse charge when procuring notified goods/services from unregistered artisans.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── 3. Export & Customs */}
        {activeTab === "export" && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Cross-Border Trade & Customs Parameters
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">IEC (Import Export Code)</label>
                <input
                  type="text"
                  value={formData.iecCode}
                  onChange={(e) => handleInputChange("iecCode", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="0819001234"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">Mandatory 10-digit code issued by DGFT for export clearance.</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Primary Operating Currency</label>
                <select
                  value={formData.currency}
                  onChange={(e) => handleInputChange("currency", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                >
                  {CURRENCIES.map(c => (
                    <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">LUT (Letter of Undertaking) ARN / Number</label>
                <input
                  type="text"
                  value={formData.lutNumber}
                  onChange={(e) => handleInputChange("lutNumber", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="AD080326001245P"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">Allows zero-rated exports without upfront payment of IGST.</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">LUT Validity / Expiry Date</label>
                <input
                  type="date"
                  value={formData.lutExpiryDate}
                  onChange={(e) => handleInputChange("lutExpiryDate", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Default Port of Export (Customs Sea/Air Port)</label>
                <input
                  type="text"
                  value={formData.portOfExport}
                  onChange={(e) => handleInputChange("portOfExport", e.target.value)}
                  disabled={!canEdit}
                  placeholder="INMUN1 (Mundra Port, Gujarat) or INNSA1 (Nhava Sheva)"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        )}

        {/* ── 4. Banking & Invoice Details */}
        {activeTab === "banking" && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Bank Account for Invoice Receipts & Wire Transfers
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Bank Name</label>
                <input
                  type="text"
                  value={formData.bankName}
                  onChange={(e) => handleInputChange("bankName", e.target.value)}
                  disabled={!canEdit}
                  placeholder="State Bank of India / HDFC Bank"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Account Beneficiary Name</label>
                <input
                  type="text"
                  value={formData.accountHolderName}
                  onChange={(e) => handleInputChange("accountHolderName", e.target.value)}
                  disabled={!canEdit}
                  placeholder="Marwar Woodcrafts Pvt Ltd"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Account Number</label>
                <input
                  type="text"
                  value={formData.accountNumber}
                  onChange={(e) => handleInputChange("accountNumber", e.target.value)}
                  disabled={!canEdit}
                  placeholder="50200012345678"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">IFSC Code (Domestic NEFT/RTGS)</label>
                <input
                  type="text"
                  value={formData.ifscCode}
                  onChange={(e) => handleInputChange("ifscCode", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="HDFC0001234"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">SWIFT / BIC Code (Overseas Forex Transfers)</label>
                <input
                  type="text"
                  value={formData.swiftBicCode}
                  onChange={(e) => handleInputChange("swiftBicCode", e.target.value.toUpperCase())}
                  disabled={!canEdit}
                  placeholder="HDFCINBBXXX"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono font-bold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Default Invoicing Payment Terms</label>
                <select
                  value={formData.paymentTerms}
                  onChange={(e) => handleInputChange("paymentTerms", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                >
                  <option value="IMMEDIATE">Immediate / Cash on Delivery</option>
                  <option value="15_DAYS_NET">Net 15 Days</option>
                  <option value="30_DAYS_NET">Net 30 Days</option>
                  <option value="50_ADVANCE_BALANCE_DISPATCH">50% Advance, Balance Before Dispatch</option>
                  <option value="LC_AT_SIGHT">Letter of Credit (LC) at Sight</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Invoice Footer / Legal Declaration</label>
                <textarea
                  rows={2}
                  value={formData.invoiceFooterNote}
                  onChange={(e) => handleInputChange("invoiceFooterNote", e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:border-orange-500 focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        )}

        {/* ── 5. Subscription & Platform */}
        {activeTab === "subscription" && (
          <div className="space-y-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">
              Tenant Architecture & Isolation Metadata
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Company Tenant ID</span>
                <span className="text-sm font-mono font-black text-orange-400">{tenantId}</span>
                <p className="text-[10px] text-slate-500 mt-2">
                  All database documents, security rules, and background Cloud Functions are strictly scoped to this partition.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Active Plan & Status</span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                    {formData.plan || tenant?.plan || "Growth"} Tier
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30 text-xs font-bold">
                    {formData.subscriptionStatus || tenant?.subscriptionStatus || "Active"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Appearance & Global Theme System ── */}
        {activeTab === "appearance" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
              <div>
                <h3 className="text-base font-black text-[var(--text-primary)]">
                  Display Appearance & Color Theme
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Choose your interface theme. System mode automatically matches your operating system preference.
                </p>
              </div>
              <ThemeToggle />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Light Mode Preview Card */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg">☀️</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">Light Mode</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900">Daytime High Contrast</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Clean, bright surface designed for high-ambient-light factory offices and daytime operations.
                  </p>
                  <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono space-y-1">
                    <div className="flex justify-between text-slate-700"><span>Surface:</span><span className="font-bold">#FFFFFF</span></div>
                    <div className="flex justify-between text-slate-700"><span>Primary:</span><span className="font-bold text-blue-600">#2563EB</span></div>
                    <div className="flex justify-between text-slate-700"><span>Text:</span><span className="font-bold">#0F172A</span></div>
                  </div>
                </div>
              </div>

              {/* Dark Mode Preview Card */}
              <div className="p-5 rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg">🌙</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">Dark Mode</span>
                  </div>
                  <h4 className="text-sm font-black text-white">Sleek Low-Glare</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Deep navy and charcoal surfaces reducing eye fatigue during evening shifts and shop-floor terminals.
                  </p>
                  <div className="mt-4 p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono space-y-1">
                    <div className="flex justify-between text-slate-300"><span>Surface:</span><span className="font-bold">#172033</span></div>
                    <div className="flex justify-between text-slate-300"><span>Primary:</span><span className="font-bold text-blue-400">#60A5FA</span></div>
                    <div className="flex justify-between text-slate-300"><span>Text:</span><span className="font-bold">#F8FAFC</span></div>
                  </div>
                </div>
              </div>

              {/* System Mode Preview Card */}
              <div className="p-5 rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/10 to-blue-500/5 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg">💻</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400">Automatic Sync</span>
                  </div>
                  <h4 className="text-sm font-black text-[var(--text-primary)]">System Follower</h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    Seamlessly follows your Windows or Mac system-wide dark/light schedule in real-time without refreshing.
                  </p>
                  <div className="mt-4 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[11px] font-mono space-y-1">
                    <div className="flex justify-between text-[var(--text-secondary)]"><span>OS Listener:</span><span className="font-bold text-emerald-500">Active</span></div>
                    <div className="flex justify-between text-[var(--text-secondary)]"><span>Contrast:</span><span className="font-bold text-emerald-500">WCAG AA 4.5:1</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Save Bar */}
        {canEdit && (
          <div className="mt-8 pt-4 border-t border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-orange-600/20 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving Changes..." : "Save Settings"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}