import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import {
  getQuotations,
  createQuotation,
  convertQuotationToSalesOrder,
  INCOTERMS
} from "../services/quotationService";
import { getCustomers } from "../services/crmService";
import { getProducts } from "../services/productService";
import {
  PageHeader,
  Button,
  SearchField,
  Select,
  StatusBadge,
  LoadingSkeleton,
  EmptyState
} from "../components/ui";

export default function Quotations() {
  const { tenant, role, user } = useAuth();
  const tenantId = tenant?.id;

  const canManage = ["Owner", "Admin", "Manager", "Sales"].includes(role);

  const [quotations, setQuotations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("All");

  const [errorToast, setErrorToast] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [convertingId, setConvertingId] = useState(null);

  // Proforma View Modal
  const [viewingQuote, setViewingQuote] = useState(null);

  const [newQuote, setNewQuote] = useState({
    customerId: "",
    currency: "INR",
    exchangeRate: 1.0,
    incoterm: "FOB (Free On Board)",
    portOfLoading: "INIXY1 - Mundra Port",
    portOfDischarge: "",
    validUntil: "",
    deliveryTerms: "Ex-factory 30 days lead time",
    paymentTerms: "30% advance, 70% against BL scan",
    notes: "",
    items: [
      { productId: "", quantity: 10, unitPrice: 500, discountPercent: 0, taxRate: 12 }
    ]
  });

  useEffect(() => {
    if (!tenantId) return;
    loadData();
  }, [tenantId, filterStatus]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [quoteData, custData, prodData] = await Promise.all([
        getQuotations(tenantId, { status: filterStatus }),
        getCustomers(tenantId),
        getProducts(tenantId)
      ]);
      setQuotations(quoteData);
      setCustomers(custData);
      setProducts(prodData);
    } catch (err) {
      console.error("Error loading quotations:", err);
      setErrorToast("Failed to load quotations.");
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerChange = (customerId) => {
    const cust = customers.find(c => c.id === customerId);
    setNewQuote(prev => ({
      ...prev,
      customerId,
      currency: cust?.currency || "INR",
      exchangeRate: cust?.currency === "USD" ? 86.5 : cust?.currency === "EUR" ? 92.0 : cust?.currency === "GBP" ? 110.0 : 1.0,
      paymentTerms: cust?.paymentTerms?.replace(/_/g, " ") || prev.paymentTerms
    }));
  };

  const addLineItem = () => {
    setNewQuote(prev => ({
      ...prev,
      items: [
        ...prev.items,
        { productId: "", quantity: 10, unitPrice: 500, discountPercent: 0, taxRate: 12 }
      ]
    }));
  };

  const removeLineItem = (index) => {
    setNewQuote(prev => {
      const updated = [...prev.items];
      updated.splice(index, 1);
      return { ...prev, items: updated };
    });
  };

  const updateLineItem = (index, field, value) => {
    setNewQuote(prev => {
      const updated = [...prev.items];
      updated[index][field] = value;

      if (field === "productId") {
        const prod = products.find(p => p.id === value);
        if (prod) {
          updated[index].unitPrice = prod.price || prod.costPrice || 500;
          updated[index].taxRate = prod.gstRate || 12;
        }
      }
      return { ...prev, items: updated };
    });
  };

  const calculateFormTotals = () => {
    let sub = 0;
    let tax = 0;
    for (const item of newQuote.items) {
      const q = Number(item.quantity) || 0;
      const p = Number(item.unitPrice) || 0;
      const disc = Number(item.discountPercent) || 0;
      const lineDisc = q * p * (1 - disc / 100);
      const lineTax = lineDisc * ((Number(item.taxRate) || 0) / 100);
      sub += lineDisc;
      tax += lineTax;
    }
    return {
      subtotal: Number(sub.toFixed(2)),
      taxAmount: Number(tax.toFixed(2)),
      grandTotal: Number((sub + tax).toFixed(2))
    };
  };

  const handleCreateQuote = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setErrorToast("");

    try {
      const cust = customers.find(c => c.id === newQuote.customerId);
      const itemsPayload = newQuote.items.map(i => {
        const prod = products.find(p => p.id === i.productId);
        return {
          ...i,
          productName: prod?.name || "Handicraft Item",
          sku: prod?.sku || "SKU-AUTO"
        };
      });

      await createQuotation(tenantId, {
        ...newQuote,
        customerName: cust?.companyName || "Buyer",
        customerType: cust?.customerType || "DOMESTIC",
        items: itemsPayload
      }, user);

      setSuccessToast("Quotation & Proforma generated.");
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      console.error("Error creating quote:", err);
      setErrorToast(err.message || "Failed to create quotation.");
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async (quote) => {
    if (!window.confirm(`Convert Quotation ${quote.quoteNumber} into a confirmed Sales Order?`)) return;
    setConvertingId(quote.id);
    setErrorToast("");

    try {
      const so = await convertQuotationToSalesOrder(tenantId, quote.id, user);
      setSuccessToast(`Sales Order ${so.orderNumber} successfully generated from Quote.`);
      loadData();
    } catch (err) {
      console.error("Error converting quote:", err);
      setErrorToast(err.message || "Failed to convert quote.");
    } finally {
      setConvertingId(null);
    }
  };

  const totals = calculateFormTotals();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ── Top Header */}
      <PageHeader
        title="Quotations & Proforma Invoices"
        description="Price estimates, export proforma invoices, Incoterms, currency rate snapshots and Sales Order conversion."
        actions={
          canManage && (
            <Button
              variant="primary"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold"
            >
              + New Quotation / Proforma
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

      {/* ── Filter Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 text-xs font-bold uppercase tracking-wider overflow-x-auto">
        {["All", "SENT", "CONVERTED_TO_SO", "ACCEPTED"].map(st => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className={`pb-3 transition border-b-2 flex items-center gap-2 whitespace-nowrap ${
              filterStatus === st
                ? "border-amber-600 text-amber-700 dark:text-amber-400 font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            {st === "CONVERTED_TO_SO" ? "Converted to SO" : st}
          </button>
        ))}
      </div>

      {/* ── Quotation List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : quotations.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No quotations found"
              description="Create your first quotation or export proforma invoice to send to buyers."
              action={
                canManage && (
                  <Button variant="primary" onClick={() => setIsModalOpen(true)}>
                    + New Quotation / Proforma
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
                  <th className="py-3 px-4">Quote Number</th>
                  <th className="py-3 px-4">Buyer / Customer</th>
                  <th className="py-3 px-4">Type & Incoterm</th>
                  <th className="py-3 px-4">Valid Until</th>
                  <th className="py-3 px-4 text-right">Items</th>
                  <th className="py-3 px-4 text-right">Total Amount</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {quotations.map(q => (
                  <tr key={q.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-slate-100">
                      {q.quoteNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-200">{q.customerName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{q.customerType}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-amber-400 font-bold">{q.incoterm || "EXW"}</div>
                      <div className="text-[10px] text-slate-400">{q.portOfLoading}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                      {q.validUntil || "Open Validity"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      {q.items?.length || 0} lines
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                      {q.currency} {Number(q.totalAmount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        q.status === "CONVERTED_TO_SO"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                      }`}>
                        {q.status === "CONVERTED_TO_SO" ? "Converted SO" : q.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setViewingQuote(q)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold"
                        >
                          View / Print
                        </button>

                        {canManage && q.status !== "CONVERTED_TO_SO" && (
                          <button
                            onClick={() => handleConvert(q)}
                            disabled={convertingId === q.id}
                            className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider"
                          >
                            {convertingId === q.id ? "Converting..." : "→ Sales Order"}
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

      {/* ── Create Quotation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-4xl shadow-2xl my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-800">
              <h2 className="text-base font-black text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <span>📑 Create Quotation & Proforma Invoice</span>
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateQuote} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Select Buyer *</label>
                  <select
                    required
                    value={newQuote.customerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    <option value="">-- Choose Buyer --</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.customerType} - {c.country})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Billing Currency</label>
                  <select
                    value={newQuote.currency}
                    onChange={(e) => setNewQuote({ ...newQuote, currency: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono font-bold"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Exchange Rate (1 {newQuote.currency} = INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={newQuote.exchangeRate}
                    onChange={(e) => setNewQuote({ ...newQuote, exchangeRate: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Incoterm</label>
                  <select
                    value={newQuote.incoterm}
                    onChange={(e) => setNewQuote({ ...newQuote, incoterm: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold"
                  >
                    {INCOTERMS.map(inc => (
                      <option key={inc} value={inc}>{inc}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Port of Loading</label>
                  <input
                    type="text"
                    value={newQuote.portOfLoading}
                    onChange={(e) => setNewQuote({ ...newQuote, portOfLoading: e.target.value })}
                    placeholder="e.g. Mundra or Nhava Sheva"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Valid Until Date</label>
                  <input
                    type="date"
                    value={newQuote.validUntil}
                    onChange={(e) => setNewQuote({ ...newQuote, validUntil: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs"
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="pt-2">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider">Product Line Items</h3>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold"
                  >
                    + Add Product Line
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {newQuote.items.map((line, idx) => (
                    <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 grid grid-cols-12 gap-2 items-center text-xs">
                      <div className="col-span-5">
                        <select
                          required
                          value={line.productId}
                          onChange={(e) => updateLineItem(idx, "productId", e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold"
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Qty"
                          min="1"
                          value={line.quantity}
                          onChange={(e) => updateLineItem(idx, "quantity", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono text-right"
                        />
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Price"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateLineItem(idx, "unitPrice", Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono text-right"
                        />
                      </div>

                      <div className="col-span-2 text-right font-mono font-bold text-slate-200">
                        {newQuote.currency} {((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0)).toFixed(2)}
                      </div>

                      <div className="col-span-1 text-center">
                        {newQuote.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeLineItem(idx)}
                            className="text-rose-400 hover:text-rose-300 font-bold"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Subtotals & Grand Total */}
                <div className="p-3 mt-3 bg-slate-950/80 rounded-xl border border-slate-800 flex justify-end gap-6 text-xs font-mono">
                  <div>
                    <span className="text-slate-400">Subtotal: </span>
                    <span className="font-bold text-slate-200">{newQuote.currency} {totals.subtotal.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Est. Tax: </span>
                    <span className="font-bold text-slate-200">{newQuote.currency} {totals.taxAmount.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-amber-400 font-bold">Grand Total: </span>
                    <span className="text-base font-black text-amber-400">{newQuote.currency} {totals.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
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
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                >
                  {saving ? "Creating..." : "Issue Quotation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── View / Print Proforma Modal */}
      {viewingQuote && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-3xl p-8 w-full max-w-3xl shadow-2xl my-8 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-black uppercase tracking-wider text-slate-900">PROFORMA INVOICE</h2>
                <p className="text-xs text-slate-500 mt-0.5">Ref: {viewingQuote.quoteNumber}</p>
                <p className="text-[11px] text-slate-500">Date: {new Date(viewingQuote.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="text-right">
                <h3 className="text-sm font-bold text-slate-800">{tenant?.name || "Handicraft Manufacturing Pvt Ltd"}</h3>
                <p className="text-[10px] text-slate-500">Export House & Handicraft Artisans Hub</p>
                <p className="text-[10px] text-slate-500">GSTIN / IEC: 08AAACH9928D1ZQ</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 my-4 p-3 bg-slate-50 rounded-xl text-xs">
              <div>
                <p className="font-bold text-slate-700 uppercase text-[10px]">Buyer Details:</p>
                <p className="font-bold text-slate-900">{viewingQuote.customerName}</p>
                <p className="text-[11px] text-slate-600">Type: {viewingQuote.customerType}</p>
                <p className="text-[11px] text-slate-600">Currency: {viewingQuote.currency}</p>
              </div>
              <div>
                <p className="font-bold text-slate-700 uppercase text-[10px]">Shipping & Terms:</p>
                <p className="text-[11px] text-slate-700">Incoterm: <strong>{viewingQuote.incoterm}</strong></p>
                <p className="text-[11px] text-slate-700">Port of Loading: <strong>{viewingQuote.portOfLoading}</strong></p>
                <p className="text-[11px] text-slate-700">Payment: <strong>{viewingQuote.paymentTerms}</strong></p>
                <p className="text-[11px] text-slate-700">Validity: <strong>{viewingQuote.validUntil || "30 Days"}</strong></p>
              </div>
            </div>

            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden my-4">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-2 border-b">#</th>
                  <th className="p-2 border-b">Product Description</th>
                  <th className="p-2 border-b text-right">Quantity</th>
                  <th className="p-2 border-b text-right">Rate</th>
                  <th className="p-2 border-b text-right">Total ({viewingQuote.currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewingQuote.items?.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2 text-slate-500">{idx + 1}</td>
                    <td className="p-2 font-bold text-slate-800">{it.productName} ({it.sku})</td>
                    <td className="p-2 text-right">{it.quantity}</td>
                    <td className="p-2 text-right">{it.unitPrice}</td>
                    <td className="p-2 text-right font-bold">{it.lineTotal}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end p-3 bg-slate-100 rounded-xl text-xs font-mono font-bold">
              <div className="text-right">
                <p className="text-sm">Total Value: {viewingQuote.currency} {viewingQuote.totalAmount?.toLocaleString()}</p>
              </div>
            </div>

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
                  Print Proforma
                </button>
                <button
                  onClick={() => setViewingQuote(null)}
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
