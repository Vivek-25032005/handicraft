import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getInvoices,
  generateTaxInvoice,
  getCreditNotes,
  createCreditNote,
  getDebitNotes,
  createDebitNote
} from "../services/invoiceService";
import { getSalesOrders } from "../services/salesOrderService";
import { getCustomers } from "../services/crmService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function Invoices() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Sales", "Accounts"].includes(role);

  const [invoices, setInvoices] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [debitNotes, setDebitNotes] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("invoices"); // 'invoices' | 'creditNotes' | 'debitNotes'
  const [filterType, setFilterType] = useState("All");

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Generate Invoice Modal
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedSoId, setSelectedSoId] = useState("");
  const [invoiceType, setInvoiceType] = useState("TAX_INVOICE");
  const [placeOfSupply, setPlaceOfSupply] = useState("");
  const [exportMethod, setExportMethod] = useState("LUT_BOND");
  const [lutNumber, setLutNumber] = useState(tenant?.lutNumber || "");
  const [generating, setGenerating] = useState(false);

  // Credit Note Modal
  const [isCnModalOpen, setIsCnModalOpen] = useState(false);
  const [newCn, setNewCn] = useState({ invoiceId: "", amount: 0, reason: "" });
  const [savingCn, setSavingCn] = useState(false);

  // Printable Modal
  const [viewingInvoice, setViewingInvoice] = useState(null);

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId, filterType]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invData, cnData, dnData, soData, custData] = await Promise.all([
        getInvoices(tenantId, { invoiceType: filterType }),
        getCreditNotes(tenantId),
        getDebitNotes(tenantId),
        getSalesOrders(tenantId),
        getCustomers(tenantId)
      ]);
      setInvoices(invData);
      setCreditNotes(cnData);
      setDebitNotes(dnData);
      setSalesOrders(soData);
      setCustomers(custData);
    } catch (err) {
      console.error("Error loading invoice data:", err);
      setErrorToast("Failed to load invoice records.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateInvoice = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setGenerating(true);
    setErrorToast("");

    try {
      const so = salesOrders.find(s => s.id === selectedSoId);
      const isExport = so?.orderType === "EXPORT" || invoiceType === "EXPORT_INVOICE";

      const exportDetails = isExport ? {
        exportMethod,
        lutNumber: exportMethod === "LUT_BOND" ? (lutNumber || tenant?.lutNumber || "") : "",
        iecNumber: tenant?.iecCode || tenant?.iec || "",
        portOfLoading: so?.portOfLoading || tenant?.portOfExport || "Mundra Port",
        portOfDischarge: so?.portOfDischarge || "",
        buyerCountry: so?.buyerCountry || "Overseas"
      } : null;

      const res = await generateTaxInvoice({
        salesOrderId: selectedSoId,
        invoiceType: isExport ? "EXPORT_INVOICE" : "TAX_INVOICE",
        placeOfSupply: placeOfSupply || so?.placeOfSupply || "Rajasthan",
        exportDetails
      });

      setSuccessToast(`Invoice ${res.invoiceNumber} successfully generated.`);
      setIsInvoiceModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error generating invoice:", err);
      setErrorToast(err.message || "Failed to generate invoice.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateCreditNote = async (e) => {
    e.preventDefault();
    setSavingCn(true);
    setErrorToast("");

    try {
      const inv = invoices.find(i => i.id === newCn.invoiceId);
      await createCreditNote(tenantId, {
        ...newCn,
        invoiceNumber: inv?.invoiceNumber || "",
        customerId: inv?.customerId || "",
        customerName: inv?.customerName || ""
      }, user);

      setSuccessToast("Credit Note issued successfully.");
      setIsCnModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating credit note:", err);
      setErrorToast(err.message || "Failed to create credit note.");
    } finally {
      setSavingCn(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Domestic GST & Export Invoicing"
        description="Compliant Indian GST invoices, sequential FY numbers, export commercial invoices under LUT/Bond and Credit Notes."
        actions={
          canManage && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setIsCnModalOpen(true)}
                className="text-xs font-bold"
              >
                + Issue Credit Note
              </Button>
              <Button
                variant="primary"
                onClick={() => setIsInvoiceModalOpen(true)}
                className="text-xs font-bold"
              >
                + Generate Tax Invoice
              </Button>
            </div>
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

      {/* ── Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-xs font-bold uppercase tracking-wider overflow-x-auto">
        <button
          onClick={() => setActiveTab("invoices")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "invoices"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>🧾</span> Invoices ({invoices.length})
        </button>
        <button
          onClick={() => setActiveTab("creditNotes")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "creditNotes"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📄</span> Credit Notes ({creditNotes.length})
        </button>
        <button
          onClick={() => setActiveTab("debitNotes")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "debitNotes"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📝</span> Debit Notes ({debitNotes.length})
        </button>
      </div>

      {/* ── Invoice List */}
      {activeTab === "invoices" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-6">
              <LoadingSkeleton rows={5} />
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No invoices issued yet"
                description="Select confirmed sales orders to generate sequential tax invoices."
                action={
                  canManage && (
                    <Button variant="primary" onClick={() => setIsInvoiceModalOpen(true)}>
                      + Generate First Invoice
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
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Customer / Buyer</th>
                    <th className="py-3 px-4 text-right">Taxable</th>
                    <th className="py-3 px-4 text-right">Tax (GST)</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-center">Payment</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {invoices.map(inv => (
                    <tr key={inv.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {new Date(inv.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          inv.invoiceType === "EXPORT_INVOICE"
                            ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                            : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                        }`}>
                          {inv.invoiceType?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-200">{inv.customerName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{inv.buyerGstin || "Overseas Client"}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {inv.currency} {Number(inv.taxableAmount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {inv.currency} {Number(inv.totalTax || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                        {inv.currency} {Number(inv.grandTotal || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          inv.paymentStatus === "PAID"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}>
                          {inv.paymentStatus || "UNPAID"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setViewingInvoice(inv)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                        >
                          View / Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Credit Notes List */}
      {activeTab === "creditNotes" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
          {creditNotes.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">No credit notes issued.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Note #</th>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4 text-right">Adjustment Amount</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {creditNotes.map(cn => (
                    <tr key={cn.id}>
                      <td className="py-3 px-4 font-mono font-bold text-slate-100">{cn.noteNumber}</td>
                      <td className="py-3 px-4 font-mono text-amber-400">{cn.invoiceNumber}</td>
                      <td className="py-3 px-4">{cn.customerName}</td>
                      <td className="py-3 px-4 text-slate-400">{cn.reason}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-rose-400">
                        ₹{Number(cn.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 uppercase">
                          {cn.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Debit Notes List */}
      {activeTab === "debitNotes" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
          {debitNotes.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">No debit notes issued.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Note #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4 text-right">Debit Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {debitNotes.map(dn => (
                    <tr key={dn.id}>
                      <td className="py-3 px-4 font-mono font-bold text-slate-100">{dn.noteNumber}</td>
                      <td className="py-3 px-4">{dn.supplierName}</td>
                      <td className="py-3 px-4 text-slate-400">{dn.reason}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                        ₹{Number(dn.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Generate Invoice Modal */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>🧾 Generate Tax Invoice</span>
              </h2>
              <button onClick={() => setIsInvoiceModalOpen(false)} className="text-slate-400 hover:text-white font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleGenerateInvoice} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select Sales Order *</label>
                <select
                  required
                  value={selectedSoId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedSoId(id);
                    const so = salesOrders.find(s => s.id === id);
                    if (so) {
                      setInvoiceType(so.orderType === "EXPORT" ? "EXPORT_INVOICE" : "TAX_INVOICE");
                      setPlaceOfSupply(so.placeOfSupply || "Rajasthan");
                    }
                  }}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Sales Order --</option>
                  {salesOrders
                    .filter(s => !["DRAFT", "CANCELLED"].includes(s.status))
                    .map(s => (
                    <option key={s.id} value={s.id}>
                      {s.orderNumber} - {s.customerName} ({s.orderType} / {s.currency} {s.totalAmount})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Invoice Type</label>
                <select
                  value={invoiceType}
                  onChange={(e) => setInvoiceType(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="TAX_INVOICE">Domestic GST Tax Invoice</option>
                  <option value="EXPORT_INVOICE">Export Commercial Invoice</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Place of Supply (State / Country)</label>
                <input
                  type="text"
                  value={placeOfSupply}
                  onChange={(e) => setPlaceOfSupply(e.target.value)}
                  placeholder="e.g. Rajasthan, Maharashtra or USA"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                />
              </div>

              {invoiceType === "EXPORT_INVOICE" && (
                <div className="p-3 bg-slate-950 rounded-xl border border-purple-500/30 space-y-3">
                  <div className="text-[10px] font-black uppercase text-purple-400">Export Customs Declarations</div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Export Tax Treatment</label>
                    <select
                      value={exportMethod}
                      onChange={(e) => setExportMethod(e.target.value)}
                      className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs"
                    >
                      <option value="LUT_BOND">Supply Under LUT / Bond Without Payment of IGST</option>
                      <option value="IGST_PAID">Supply With Payment of Integrated Tax (IGST)</option>
                    </select>
                  </div>

                  {exportMethod === "LUT_BOND" && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 uppercase">LUT Reference ARN</label>
                      <input
                        type="text"
                        value={lutNumber}
                        onChange={(e) => setLutNumber(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating || !selectedSoId}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {generating ? "Sequencing..." : "Issue Tax Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Credit Note Modal */}
      {isCnModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
                📄 Issue Credit Note
              </h2>
              <button onClick={() => setIsCnModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleCreateCreditNote} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Against Tax Invoice *</label>
                <select
                  required
                  value={newCn.invoiceId}
                  onChange={(e) => setNewCn({ ...newCn, invoiceId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Invoice --</option>
                  {invoices.map(inv => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} - {inv.customerName} ({inv.currency} {inv.grandTotal})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Credit Adjustment Amount *</label>
                <input
                  type="number"
                  required
                  value={newCn.amount}
                  onChange={(e) => setNewCn({ ...newCn, amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Reason for Credit Note</label>
                <input
                  type="text"
                  required
                  value={newCn.reason}
                  onChange={(e) => setNewCn({ ...newCn, reason: e.target.value })}
                  placeholder="e.g. Broken pottery during transit / Discount adjustment"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCnModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCn}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase"
                >
                  {savingCn ? "Issuing..." : "Issue Credit Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Printable A4 GST Tax Invoice Preview Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-3xl p-8 w-full max-w-3xl shadow-2xl my-8 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-2xl font-black uppercase tracking-wider text-slate-900">
                  {viewingInvoice.invoiceType === "EXPORT_INVOICE" ? "COMMERCIAL EXPORT INVOICE" : "TAX INVOICE"}
                </h2>
                <p className="text-xs text-slate-500 font-mono font-bold mt-1">Invoice No: {viewingInvoice.invoiceNumber}</p>
                <p className="text-[11px] text-slate-500">Date: {new Date(viewingInvoice.createdAt).toLocaleDateString()}</p>
                <p className="text-[11px] text-slate-500 font-bold">Place of Supply: {viewingInvoice.placeOfSupply}</p>
              </div>
              <div className="text-right">
                <h3 className="text-sm font-bold text-slate-900">{tenant?.name || "Handicraft Creations Hub"}</h3>
                <p className="text-[10px] text-slate-600">GSTIN: 08AAACH9928D1ZQ</p>
                <p className="text-[10px] text-slate-600">State: Rajasthan (Code: 08)</p>
                {viewingInvoice.exportDetails && (
                  <div className="mt-1 p-1.5 bg-purple-50 rounded text-[9px] text-purple-900 font-mono">
                    LUT Ref: {viewingInvoice.exportDetails.lutNumber || "NONE"}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 my-4 p-3 bg-slate-50 rounded-xl text-xs">
              <div>
                <p className="font-bold text-slate-700 uppercase text-[10px]">Billed To (Recipient):</p>
                <p className="font-bold text-slate-900">{viewingInvoice.customerName}</p>
                <p className="text-[11px] text-slate-600">GSTIN: {viewingInvoice.buyerGstin || "Unregistered / Export"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-700 uppercase text-[10px]">Order & Payment Details:</p>
                <p className="text-[11px] text-slate-700">Sales Order: {viewingInvoice.salesOrderNumber || "Direct"}</p>
                <p className="text-[11px] text-slate-700">Currency: <strong>{viewingInvoice.currency}</strong></p>
                <p className="text-[11px] text-slate-700">Payment Status: <strong className="text-emerald-700">{viewingInvoice.paymentStatus}</strong></p>
              </div>
            </div>

            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden my-4">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-2 border-b">#</th>
                  <th className="p-2 border-b">Item Description</th>
                  <th className="p-2 border-b text-right">Qty</th>
                  <th className="p-2 border-b text-right">Rate</th>
                  <th className="p-2 border-b text-right">Taxable</th>
                  <th className="p-2 border-b text-right">Tax</th>
                  <th className="p-2 border-b text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingInvoice.items?.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2 text-slate-500">{idx + 1}</td>
                    <td className="p-2 font-bold text-slate-800">{it.productName} ({it.sku})</td>
                    <td className="p-2 text-right">{it.quantity}</td>
                    <td className="p-2 text-right">{it.unitPrice}</td>
                    <td className="p-2 text-right">{it.lineTaxable}</td>
                    <td className="p-2 text-right">{it.taxAmount}</td>
                    <td className="p-2 text-right font-bold">{it.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end p-3 bg-slate-50 rounded-xl text-xs font-mono space-y-1">
              <div className="text-right space-y-1">
                <p>Taxable Value: {viewingInvoice.currency} {viewingInvoice.taxableAmount?.toLocaleString()}</p>
                <p>GST Total: {viewingInvoice.currency} {viewingInvoice.totalTax?.toLocaleString()}</p>
                <p className="text-sm font-black text-slate-900 border-t border-slate-300 pt-1">
                  Invoice Total: {viewingInvoice.currency} {viewingInvoice.grandTotal?.toLocaleString()}
                </p>
              </div>
            </div>

            {viewingInvoice.invoiceType === "EXPORT_INVOICE" && viewingInvoice.exportDetails?.exportMethod === "LUT_BOND" && (
              <div className="mt-4 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[10px] text-amber-900">
                <strong>Statutory Declaration:</strong> Supply meant for export under Letter of Undertaking (LUT) without payment of integrated tax (IGST) as per Section 16 of the IGST Act, 2017.
              </div>
            )}

            <div className="mt-8 pt-4 border-t border-slate-200 flex justify-between items-end text-xs text-slate-600">
              <div>
                <p className="font-bold">Authorized Signatory</p>
                <p className="text-[10px] text-slate-400 mt-6">For {tenant?.name || "Company"}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-xs"
                >
                  Print Invoice
                </button>
                <button
                  onClick={() => setViewingInvoice(null)}
                  className="px-4 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
