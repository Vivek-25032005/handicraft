import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getReceivables,
  getPayables,
  getPayments,
  recordCustomerPayment,
  recordSupplierPayment,
  reversePayment,
  recordCustomerAdvance,
  recordSupplierAdvance,
  calculateFxDifference,
  generateGeneralLedgerPreview
} from "../services/paymentService";
import { getCustomers } from "../services/crmService";
import { getSuppliers } from "../services/supplierService";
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

export default function Payments() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Accounts"].includes(role);

  const [receivables, setReceivables] = useState([]);
  const [payables, setPayables] = useState([]);
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("receivables"); // 'receivables' | 'payables' | 'ledger'

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Customer Payment Modal
  const [isCustPaymentModalOpen, setIsCustPaymentModalOpen] = useState(false);
  const [custPayment, setCustPayment] = useState({
    customerId: "",
    amount: 50000,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: ""
  });
  const [savingCustPayment, setSavingCustPayment] = useState(false);

  // Supplier Payment Modal
  const [isSuppPaymentModalOpen, setIsSuppPaymentModalOpen] = useState(false);
  const [suppPayment, setSuppPayment] = useState({
    supplierId: "",
    amount: 25000,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: ""
  });
  const [savingSuppPayment, setSavingSuppPayment] = useState(false);

  // Customer Advance Modal
  const [isCustAdvanceModalOpen, setIsCustAdvanceModalOpen] = useState(false);
  const [custAdvance, setCustAdvance] = useState({
    customerId: "",
    amount: 20000,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: ""
  });
  const [savingCustAdvance, setSavingCustAdvance] = useState(false);

  // Supplier Advance Modal
  const [isSuppAdvanceModalOpen, setIsSuppAdvanceModalOpen] = useState(false);
  const [suppAdvance, setSuppAdvance] = useState({
    supplierId: "",
    amount: 15000,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: ""
  });
  const [savingSuppAdvance, setSavingSuppAdvance] = useState(false);

  // Reversal Modal
  const [isReverseModalOpen, setIsReverseModalOpen] = useState(false);
  const [paymentToReverse, setPaymentToReverse] = useState(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversing, setReversing] = useState(false);

  // General Ledger Preview Modal
  const [viewingLedgerPreview, setViewingLedgerPreview] = useState(null);

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recData, payData, pmtData, custData, supData] = await Promise.all([
        getReceivables(tenantId),
        getPayables(tenantId),
        getPayments(tenantId),
        getCustomers(tenantId),
        getSuppliers(tenantId)
      ]);
      setReceivables(recData);
      setPayables(payData);
      setPayments(pmtData);
      setCustomers(custData);
      setSuppliers(supData);
    } catch (err) {
      console.error("Error loading payment data:", err);
      setErrorToast("Failed to load financial ledgers.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecordCustPayment = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingCustPayment(true);
    setErrorToast("");

    try {
      await recordCustomerPayment({
        customerId: custPayment.customerId,
        amount: Number(custPayment.amount),
        paymentMode: custPayment.paymentMode,
        referenceNumber: custPayment.referenceNumber
      });

      setSuccessToast("Customer payment recorded and allocated to open invoices.");
      setIsCustPaymentModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error recording customer payment:", err);
      setErrorToast(err.message || "Failed to record customer payment.");
    } finally {
      setSavingCustPayment(false);
    }
  };

  const handleRecordSuppPayment = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingSuppPayment(true);
    setErrorToast("");

    try {
      await recordSupplierPayment({
        supplierId: suppPayment.supplierId,
        amount: Number(suppPayment.amount),
        paymentMode: suppPayment.paymentMode,
        referenceNumber: suppPayment.referenceNumber
      });

      setSuccessToast("Supplier payment recorded and allocated to open GRN payables.");
      setIsSuppPaymentModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error recording supplier payment:", err);
      setErrorToast(err.message || "Failed to record supplier payment.");
    } finally {
      setSavingSuppPayment(false);
    }
  };

  const handleRecordCustAdvance = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingCustAdvance(true);
    setErrorToast("");

    try {
      await recordCustomerAdvance({
        customerId: custAdvance.customerId,
        amount: Number(custAdvance.amount),
        paymentMode: custAdvance.paymentMode,
        referenceNumber: custAdvance.referenceNumber
      });

      setSuccessToast("Customer advance received and liability credited.");
      setIsCustAdvanceModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error recording customer advance:", err);
      setErrorToast(err.message || "Failed to record customer advance.");
    } finally {
      setSavingCustAdvance(false);
    }
  };

  const handleRecordSuppAdvance = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingSuppAdvance(true);
    setErrorToast("");

    try {
      await recordSupplierAdvance({
        supplierId: suppAdvance.supplierId,
        amount: Number(suppAdvance.amount),
        paymentMode: suppAdvance.paymentMode,
        referenceNumber: suppAdvance.referenceNumber
      });

      setSuccessToast("Supplier advance disbursed and supplier balance reduced.");
      setIsSuppAdvanceModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error recording supplier advance:", err);
      setErrorToast(err.message || "Failed to record supplier advance.");
    } finally {
      setSavingSuppAdvance(false);
    }
  };

  const handleExecuteReversal = async (e) => {
    e.preventDefault();
    if (!canManage || !paymentToReverse) return;
    setReversing(true);
    setErrorToast("");

    try {
      await reversePayment({
        paymentId: paymentToReverse.id,
        reason: reversalReason
      });

      setSuccessToast("Payment reversed and original balances restored.");
      setIsReverseModalOpen(false);
      setPaymentToReverse(null);
      setReversalReason("");
      loadData();
    } catch (err) {
      console.error("Error reversing payment:", err);
      setErrorToast(err.message || "Failed to reverse payment.");
    } finally {
      setReversing(false);
    }
  };

  // Metrics
  const totalReceivable = receivables
    .filter(r => r.status !== "PAID")
    .reduce((s, r) => s + (Number(r.amountRemaining) || 0), 0);

  const totalPayable = payables
    .filter(p => p.status !== "PAID")
    .reduce((s, p) => s + (Number(p.amountRemaining) || 0), 0);

  const totalInwardCollections = payments
    .filter(p => p.direction === "INWARD" && p.status !== "REVERSED")
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Receivables & Payables Ledger"
        description="Customer collections, supplier bills from Goods Receipts, payment allocation history, reversals and advances."
        actions={
          canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setIsSuppAdvanceModalOpen(true)}
                className="text-xs font-bold"
              >
                - Supplier Advance
              </Button>
              <Button
                variant="secondary"
                onClick={() => setIsSuppPaymentModalOpen(true)}
                className="text-xs font-bold text-rose-600 dark:text-rose-400"
              >
                - Pay Vendor
              </Button>
              <Button
                variant="secondary"
                onClick={() => setIsCustAdvanceModalOpen(true)}
                className="text-xs font-bold text-teal-600 dark:text-teal-400"
              >
                + Cust Advance
              </Button>
              <Button
                variant="primary"
                onClick={() => setIsCustPaymentModalOpen(true)}
                className="text-xs font-bold"
              >
                + Record Receipt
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

      {/* ── Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Receivables (Due)"
          value={`₹${totalReceivable.toLocaleString("en-IN")}`}
          subtitle="From open customer invoices"
          icon="📥"
          accent="emerald"
        />
        <StatCard
          title="Total Payables (Due)"
          value={`₹${totalPayable.toLocaleString("en-IN")}`}
          subtitle="Pending payments to raw material vendors"
          icon="📤"
          accent="rose"
        />
        <StatCard
          title="Collections Recorded"
          value={`₹${totalInwardCollections.toLocaleString("en-IN")}`}
          subtitle="Lifetime customer receipts"
          icon="💳"
          accent="primary"
        />
      </div>

      {/* ── Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-xs font-bold uppercase tracking-wider overflow-x-auto">
        <button
          onClick={() => setActiveTab("receivables")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "receivables"
              ? "border-emerald-600 text-emerald-700 dark:text-emerald-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📥</span> Customer Receivables ({receivables.length})
        </button>
        <button
          onClick={() => setActiveTab("payables")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "payables"
              ? "border-rose-600 text-rose-700 dark:text-rose-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📤</span> Vendor Payables ({payables.length})
        </button>
        <button
          onClick={() => setActiveTab("ledger")}
          className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
            activeTab === "ledger"
              ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <span>📜</span> Payment Ledger ({payments.length})
        </button>
      </div>

      {/* ── Receivables Tab */}
      {activeTab === "receivables" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-6"><LoadingSkeleton count={5} /></div>
          ) : receivables.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">No open receivables. All invoices settled.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Customer Name</th>
                    <th className="py-3 px-4 text-right">Invoice Amount</th>
                    <th className="py-3 px-4 text-right">Amount Paid</th>
                    <th className="py-3 px-4 text-right">Amount Due</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {receivables.map(r => (
                    <tr key={r.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">{r.invoiceNumber}</td>
                      <td className="py-3 px-4 font-bold text-slate-200">{r.customerName}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                        {r.currency} {Number(r.totalAmount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-400">
                        {r.currency} {Number(r.amountPaid || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-rose-400">
                        {r.currency} {Number(r.amountRemaining || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          r.status === "PAID"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : r.status === "PARTIAL"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}>
                          {r.status}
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

      {/* ── Payables Tab */}
      {activeTab === "payables" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
          {payables.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">No vendor payables. All GRN bills cleared.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">GRN #</th>
                    <th className="py-3 px-4">Vendor / Supplier</th>
                    <th className="py-3 px-4">Vendor Inv Ref</th>
                    <th className="py-3 px-4 text-right">Bill Total</th>
                    <th className="py-3 px-4 text-right">Amount Due</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {payables.map(p => (
                    <tr key={p.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">{p.grnNumber}</td>
                      <td className="py-3 px-4 font-bold text-slate-200">{p.supplierName}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{p.supplierInvoiceRef || "—"}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                        ₹{Number(p.totalAmount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-rose-400">
                        ₹{Number(p.amountRemaining || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          p.status === "PAID"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-rose-500/20 text-rose-300"
                        }`}>
                          {p.status}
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

      {/* ── Payments Audit Ledger Tab */}
      {activeTab === "ledger" && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
          {payments.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">No payment transactions recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-mono text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Receipt / Voucher #</th>
                    <th className="py-3 px-4">Direction</th>
                    <th className="py-3 px-4">Party</th>
                    <th className="py-3 px-4">Mode & Ref</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-center">Status / Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {payments.map(pm => (
                    <tr key={pm.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-100">
                        {pm.voucherNumber || pm.id.slice(0, 10)}
                        {pm.isAdvance && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            ADVANCE
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          pm.direction === "INWARD"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        }`}>
                          {pm.direction === "INWARD" ? "↓ Collection" : "↑ Disbursal"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-200">
                        {pm.customerName || pm.supplierName || "Party"}
                      </td>
                      <td className="py-3 px-4">
                        <div>{pm.paymentMode?.replace(/_/g, " ")}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{pm.referenceNumber || "—"}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-slate-100">
                        ₹{Number(pm.amount || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-[11px]">
                        {pm.status === "REVERSED" ? (
                          <span className="px-2 py-0.5 rounded text-[9px] font-black bg-rose-500/20 text-rose-300">REVERSED</span>
                        ) : (
                          <span className="text-slate-400">{new Date(pm.timestamp).toLocaleDateString()}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingLedgerPreview(generateGeneralLedgerPreview(pm))}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold border border-slate-700"
                            title="Preview Balanced Double-Entry Journal"
                          >
                            📖 GL View
                          </button>
                          {canManage && pm.status !== "REVERSED" && (
                            <button
                              onClick={() => {
                                setPaymentToReverse(pm);
                                setIsReverseModalOpen(true);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-400 text-[10px] font-bold border border-rose-800/40"
                              title="Reverse payment & restore balances"
                            >
                              ↺ Reverse
                            </button>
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
      )}

      {/* ── Record Customer Payment Modal */}
      {isCustPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
                💳 Record Customer Receipt
              </h2>
              <button onClick={() => setIsCustPaymentModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleRecordCustPayment} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select Customer *</label>
                <select
                  required
                  value={custPayment.customerId}
                  onChange={(e) => setCustPayment({ ...custPayment, customerId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} (Due: ₹{(c.currentOutstanding || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Receipt Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={custPayment.amount}
                  onChange={(e) => setCustPayment({ ...custPayment, amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Channel</label>
                <select
                  value={custPayment.paymentMode}
                  onChange={(e) => setCustPayment({ ...custPayment, paymentMode: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS)</option>
                  <option value="SWIFT_WIRE">International SWIFT Wire</option>
                  <option value="CHEQUE">Bank Cheque</option>
                  <option value="UPI">UPI / QR Payment</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Bank UTR / Reference No</label>
                <input
                  type="text"
                  value={custPayment.referenceNumber}
                  onChange={(e) => setCustPayment({ ...custPayment, referenceNumber: e.target.value })}
                  placeholder="e.g. UTR-99881123"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCustPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCustPayment}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black uppercase"
                >
                  {savingCustPayment ? "Processing..." : "Record Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Record Supplier Payment Modal */}
      {isSuppPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
                💸 Record Vendor Disbursal
              </h2>
              <button onClick={() => setIsSuppPaymentModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleRecordSuppPayment} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select Vendor / Supplier *</label>
                <select
                  required
                  value={suppPayment.supplierId}
                  onChange={(e) => setSuppPayment({ ...suppPayment, supplierId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={suppPayment.amount}
                  onChange={(e) => setSuppPayment({ ...suppPayment, amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Channel</label>
                <select
                  value={suppPayment.paymentMode}
                  onChange={(e) => setSuppPayment({ ...suppPayment, paymentMode: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS)</option>
                  <option value="CHEQUE">Bank Cheque</option>
                  <option value="UPI">UPI / QR Payment</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Bank UTR / Transaction No</label>
                <input
                  type="text"
                  value={suppPayment.referenceNumber}
                  onChange={(e) => setSuppPayment({ ...suppPayment, referenceNumber: e.target.value })}
                  placeholder="e.g. UTR-55443322"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSuppPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSuppPayment}
                  className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black uppercase"
                >
                  {savingSuppPayment ? "Processing..." : "Disburse Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── Record Customer Advance Modal */}
      {isCustAdvanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
                📥 Receive Customer Advance
              </h2>
              <button onClick={() => setIsCustAdvanceModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleRecordCustAdvance} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select Customer *</label>
                <select
                  required
                  value={custAdvance.customerId}
                  onChange={(e) => setCustAdvance({ ...custAdvance, customerId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.companyName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Advance Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={custAdvance.amount}
                  onChange={(e) => setCustAdvance({ ...custAdvance, amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Channel</label>
                <select
                  value={custAdvance.paymentMode}
                  onChange={(e) => setCustAdvance({ ...custAdvance, paymentMode: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS)</option>
                  <option value="SWIFT_WIRE">International SWIFT Wire</option>
                  <option value="CHEQUE">Bank Cheque</option>
                  <option value="UPI">UPI / QR Payment</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Bank UTR / Transaction No</label>
                <input
                  type="text"
                  value={custAdvance.referenceNumber}
                  onChange={(e) => setCustAdvance({ ...custAdvance, referenceNumber: e.target.value })}
                  placeholder="e.g. ADV-UTR-1122"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCustAdvanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCustAdvance}
                  className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white text-xs font-black uppercase"
                >
                  {savingCustAdvance ? "Saving..." : "Record Advance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Record Supplier Advance Modal */}
      {isSuppAdvanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider">
                📤 Disburse Supplier Advance
              </h2>
              <button onClick={() => setIsSuppAdvanceModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleRecordSuppAdvance} className="space-y-4 mt-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Select Supplier *</label>
                <select
                  required
                  value={suppAdvance.supplierId}
                  onChange={(e) => setSuppAdvance({ ...suppAdvance, supplierId: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Advance Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={suppAdvance.amount}
                  onChange={(e) => setSuppAdvance({ ...suppAdvance, amount: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Payment Channel</label>
                <select
                  value={suppAdvance.paymentMode}
                  onChange={(e) => setSuppAdvance({ ...suppAdvance, paymentMode: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS)</option>
                  <option value="CHEQUE">Bank Cheque</option>
                  <option value="UPI">UPI / QR Payment</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Bank UTR / Transaction No</label>
                <input
                  type="text"
                  value={suppAdvance.referenceNumber}
                  onChange={(e) => setSuppAdvance({ ...suppAdvance, referenceNumber: e.target.value })}
                  placeholder="e.g. ADV-SUPP-9900"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsSuppAdvanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSuppAdvance}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase"
                >
                  {savingSuppAdvance ? "Saving..." : "Disburse Advance"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Payment Reversal Modal */}
      {isReverseModalOpen && paymentToReverse && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/30 rounded-3xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-rose-400 uppercase tracking-wider flex items-center gap-2">
                <span>⚠️</span> Reverse Payment Voucher
              </h2>
              <button onClick={() => setIsReverseModalOpen(false)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <form onSubmit={handleExecuteReversal} className="space-y-4 mt-4">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Voucher / ID:</span>
                  <span className="font-mono text-slate-200">{paymentToReverse.voucherNumber || paymentToReverse.id.slice(0, 10)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Party:</span>
                  <span className="font-bold text-slate-200">{paymentToReverse.customerName || paymentToReverse.supplierName}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Amount to Reverse:</span>
                  <span className="font-mono font-black text-rose-400">₹{Number(paymentToReverse.amount).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Reason for Reversal *</label>
                <textarea
                  required
                  rows={3}
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="e.g. Cheque dishonoured / Bounced UTR / Entry posted to incorrect ledger"
                  className="w-full mt-1 p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs resize-none"
                />
              </div>

              <p className="text-[11px] text-amber-400/90 bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                Note: Reversing will restore the outstanding balances on linked invoices/bills and record an audit reversal event.
              </p>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReverseModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversing}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase"
                >
                  {reversing ? "Reversing..." : "Confirm Reversal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── General Ledger Double-Entry Preview Modal */}
      {viewingLedgerPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-cyan-500/30 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-base font-black text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                  <span>📖</span> Double-Entry General Ledger Journal
                </h2>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                  Voucher: {viewingLedgerPreview.voucherNumber} • {viewingLedgerPreview.transactionType}
                </p>
              </div>
              <button onClick={() => setViewingLedgerPreview(null)} className="text-slate-400 hover:text-white font-bold">✕</button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase font-mono text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Account Title</th>
                      <th className="py-2.5 px-3 text-right">Debit (₹)</th>
                      <th className="py-2.5 px-3 text-right">Credit (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {viewingLedgerPreview.entries.map((entry, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/50">
                        <td className="py-2.5 px-3 font-semibold text-slate-200">
                          {entry.account}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">
                          {entry.debit > 0 ? `₹${entry.debit.toLocaleString()}` : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-400">
                          {entry.credit > 0 ? `₹${entry.credit.toLocaleString()}` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-slate-700 bg-slate-900/80 font-mono font-black text-xs">
                    <tr>
                      <td className="py-2 px-3 text-slate-300">TOTAL:</td>
                      <td className="py-2 px-3 text-right text-emerald-400">
                        ₹{viewingLedgerPreview.totalDebit.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right text-rose-400">
                        ₹{viewingLedgerPreview.totalCredit.toLocaleString()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs px-2 text-slate-400">
                <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                  <span>✓</span> Balanced Double Entry Verified
                </span>
                <span className="text-[10px] text-slate-400">Sub-ledger sync point</span>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewingLedgerPreview(null)}
                  className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
