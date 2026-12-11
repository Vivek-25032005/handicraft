import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  orderBy
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "./firebase.js";
import { generateIdempotencyKey } from "./inventoryService.js";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Financial Receivables, Payables & Payments Service
 * ─────────────────────────────────────────────────────────────────────────────
 */

const fnRecordCustomerPayment = httpsCallable(functions, "recordCustomerPayment");
const fnRecordSupplierPayment = httpsCallable(functions, "recordSupplierPayment");
const fnReversePayment = httpsCallable(functions, "reversePayment");
const fnRecordCustomerAdvance = httpsCallable(functions, "recordCustomerAdvance");
const fnRecordSupplierAdvance = httpsCallable(functions, "recordSupplierAdvance");

// ── Receivables (Customer Outstandings)
export async function getReceivables(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "receivables");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching receivables:", err);
    return [];
  }
}

// ── Payables (Supplier Outstandings)
export async function getPayables(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "payables");
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching payables:", err);
    return [];
  }
}

// ── Payments Audit Ledger
export async function getPayments(tenantId) {
  try {
    const ref = collection(db, "tenants", tenantId, "payments");
    const q = query(ref, orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error("Error fetching payments:", err);
    return [];
  }
}

export async function recordCustomerPayment({
  customerId,
  amount,
  paymentMode = "BANK_TRANSFER",
  referenceNumber = "",
  allocations = []
}) {
  const key = generateIdempotencyKey("cpm");
  const response = await fnRecordCustomerPayment({
    customerId,
    amount,
    paymentMode,
    referenceNumber,
    allocations,
    idempotencyKey: key
  });
  return response.data;
}

export async function recordSupplierPayment({
  supplierId,
  amount,
  paymentMode = "BANK_TRANSFER",
  referenceNumber = "",
  allocations = []
}) {
  const key = generateIdempotencyKey("spm");
  const response = await fnRecordSupplierPayment({
    supplierId,
    amount,
    paymentMode,
    referenceNumber,
    allocations,
    idempotencyKey: key
  });
  return response.data;
}

export async function reversePayment({ paymentId, reason }) {
  const response = await fnReversePayment({ paymentId, reason });
  return response.data;
}

export async function recordCustomerAdvance({
  customerId,
  amount,
  paymentMode = "BANK_TRANSFER",
  referenceNumber = ""
}) {
  const key = generateIdempotencyKey("adv_cust");
  const response = await fnRecordCustomerAdvance({
    customerId,
    amount,
    paymentMode,
    referenceNumber,
    idempotencyKey: key
  });
  return response.data;
}

export async function recordSupplierAdvance({
  supplierId,
  amount,
  paymentMode = "BANK_TRANSFER",
  referenceNumber = ""
}) {
  const key = generateIdempotencyKey("adv_supp");
  const response = await fnRecordSupplierAdvance({
    supplierId,
    amount,
    paymentMode,
    referenceNumber,
    idempotencyKey: key
  });
  return response.data;
}

/**
 * Foreign Currency Exchange Difference Calculator (Forex Gain / Loss)
 */
export function calculateFxDifference({ foreignAmount, bookedRate, realizedRate, currency = "USD" }) {
  const fAmt = Number(foreignAmount) || 0;
  const bRate = Number(bookedRate) || 83.5;
  const rRate = Number(realizedRate) || bRate;

  const bookedInr = Number((fAmt * bRate).toFixed(2));
  const realizedInr = Number((fAmt * rRate).toFixed(2));
  const gainLossInr = Number((realizedInr - bookedInr).toFixed(2));

  return {
    foreignAmount: fAmt,
    currency,
    bookedRate: bRate,
    realizedRate: rRate,
    bookedInr,
    realizedInr,
    gainLossInr,
    type: gainLossInr >= 0 ? "FOREX_GAIN" : "FOREX_LOSS"
  };
}

/**
 * General Ledger Double-Entry Preview Boundary
 * Derives balanced double-entry journals for sub-ledger transactions.
 */
export function generateGeneralLedgerPreview(payment) {
  const amount = Number(payment.amount) || 0;
  const now = payment.timestamp || new Date().toISOString();
  const voucher = payment.voucherNumber || payment.id;

  if (payment.direction === "INWARD") {
    // Inward receipt from customer: Debit Bank/Cash, Credit Accounts Receivable
    return {
      voucherNumber: voucher,
      date: now,
      transactionType: payment.isAdvance ? "CUSTOMER_ADVANCE" : "CUSTOMER_RECEIPT",
      entries: [
        { account: "Current Assets - Bank Account", debit: amount, credit: 0 },
        { account: payment.isAdvance ? "Current Liabilities - Unearned Customer Advances" : "Current Assets - Accounts Receivable", debit: 0, credit: amount }
      ],
      totalDebit: amount,
      totalCredit: amount,
      isBalanced: true
    };
  } else {
    // Outward payout to vendor: Debit Accounts Payable, Credit Bank/Cash
    return {
      voucherNumber: voucher,
      date: now,
      transactionType: payment.isAdvance ? "SUPPLIER_ADVANCE" : "VENDOR_DISBURSAL",
      entries: [
        { account: payment.isAdvance ? "Current Assets - Supplier Advance Paid" : "Current Liabilities - Accounts Payable", debit: amount, credit: 0 },
        { account: "Current Assets - Bank Account", debit: 0, credit: amount }
      ],
      totalDebit: amount,
      totalCredit: amount,
      isBalanced: true
    };
  }
}

/**
 * Calculates Outstanding Aging Buckets:
 * 0-30 days, 31-60 days, 61-90 days, and 90+ days past due.
 * Supports both outstandingAmount and amountRemaining fields for bulletproof backward compatibility.
 */
export function calculateOutstandingAging(receivables = []) {
  const now = new Date();
  const buckets = {
    current0To30: { label: "0-30 Days", count: 0, amount: 0 },
    due31To60: { label: "31-60 Days", count: 0, amount: 0 },
    due61To90: { label: "61-90 Days", count: 0, amount: 0 },
    due90Plus: { label: "90+ Days (High Risk)", count: 0, amount: 0 },
    totalOutstanding: 0
  };

  for (const r of receivables) {
    const dueAmount = Number(r.outstandingAmount ?? r.amountRemaining ?? 0);
    if (dueAmount <= 0) continue;

    buckets.totalOutstanding += dueAmount;
    const createdDate = r.createdAt ? new Date(r.createdAt) : now;
    const diffDays = Math.floor((now - createdDate) / (1000 * 60 * 60 * 24));

    if (diffDays <= 30) {
      buckets.current0To30.count++;
      buckets.current0To30.amount += dueAmount;
    } else if (diffDays <= 60) {
      buckets.due31To60.count++;
      buckets.due31To60.amount += dueAmount;
    } else if (diffDays <= 90) {
      buckets.due61To90.count++;
      buckets.due61To90.amount += dueAmount;
    } else {
      buckets.due90Plus.count++;
      buckets.due90Plus.amount += dueAmount;
    }
  }

  buckets.current0To30.amount = Number(buckets.current0To30.amount.toFixed(2));
  buckets.due31To60.amount = Number(buckets.due31To60.amount.toFixed(2));
  buckets.due61To90.amount = Number(buckets.due61To90.amount.toFixed(2));
  buckets.due90Plus.amount = Number(buckets.due90Plus.amount.toFixed(2));
  buckets.totalOutstanding = Number(buckets.totalOutstanding.toFixed(2));

  return buckets;
}
