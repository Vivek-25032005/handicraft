import React, { useState, useEffect } from 'react';

const DEFAULT_RECEIPT_DATA = {
    restaurantName: 'Tasty Bites Restaurant',
    address: '123, Food Street, City, Country',
    phone: '+91 9876543210',
    gstin: '27ABCDE1234F1Z5',
    billNo: '#1025',
    table: 'Table 3',
    date: '25 May 2026',
    time: '12:30 PM',
    items: [
        { name: 'Margherita Pizza', qty: 2, price: 250, amount: 500 },
        { name: 'Cold Coffee', qty: 2, price: 120, amount: 240 },
        { name: 'French Fries', qty: 1, price: 100, amount: 100 },
    ],
    subtotal: 840,
    discount: 50,
    gst: 39,
    grandTotal: 829,
    includeGST: true,
    showTaxSummary: true,
    gstPercentage: 5
};

export default function ReceiptPreview() {
    const [receipt, setReceipt] = useState(DEFAULT_RECEIPT_DATA);
    const gstPercentage = receipt.includeGST ? ((receipt.gstPercentage !== undefined && receipt.gstPercentage !== null && receipt.gstPercentage !== '') ? parseFloat(receipt.gstPercentage) : 5) : 0;

    // Sync last completed checkout receipt from POSBilling
    useEffect(() => {
        const lastReceipt = localStorage.getItem('rms_last_receipt');
        if (lastReceipt) {
            try {
                setReceipt(JSON.parse(lastReceipt));
            } catch (err) {
                console.error("Failed to parse last receipt data", err);
            }
        }
    }, []);

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadPDF = () => {
        alert('Receipt PDF download started...');
    };

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 print:bg-white print:p-0 p-4 sm:p-6 lg:p-8">

            {/* Page Title */}
            <div className="flex items-center justify-between print:hidden">
                <h2 className="text-xl font-bold text-gray-800">Receipt Preview</h2>
            </div>

            {/* Main Center Container */}
            <div className="flex-1 flex flex-col items-center justify-center p-4 print:p-0 bg-gradient-to-tr from-[#1e1b4b]/5 via-orange-50/20 to-[#0f172a]/5 rounded-3xl border border-slate-100/50 shadow-inner">

                {/* === THERMAL RECEIPT BOX === */}
                <div className="bg-white max-w-md w-full border border-slate-200 rounded-3xl p-6 shadow-xl flex flex-col print:border-none print:shadow-none print:max-w-full print:p-0 relative">
                    
                    {/* Visual Receipt Tape Edge Effect */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-slate-200 via-white to-slate-200 rounded-t-3xl"></div>

                    {/* Restaurant Header */}
                    <div className="text-center space-y-1 pb-4 border-b border-dashed border-slate-300">
                        <h3 className="text-lg font-black text-slate-800 tracking-wide">{receipt.restaurantName}</h3>
                        <p className="text-xs text-slate-500 font-semibold">{receipt.address}</p>
                        <p className="text-xs text-slate-500 font-semibold">Phone: {receipt.phone}</p>
                        {(receipt.includeGST ?? true) && gstPercentage > 0 && receipt.gstin && (
                            <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">GSTIN: {receipt.gstin}</p>
                        )}
                    </div>

                    {/* Bill & Table Meta Info */}
                    <div className="grid grid-cols-2 gap-y-1.5 text-xs font-bold text-slate-600 py-4 border-b border-dashed border-slate-300">
                        <div>Bill No: <span className="text-slate-800 font-black">{receipt.billNo}</span></div>
                        <div className="text-right">Table: <span className="text-slate-800 font-black">{receipt.table}</span></div>
                        <div>Date: <span className="text-slate-500 font-bold">{receipt.date}</span></div>
                        <div className="text-right">Time: <span className="text-slate-500 font-bold">{receipt.time}</span></div>
                    </div>

                    {/* Items Table Headers */}
                    <div className="w-full text-[10px] font-black text-slate-400 uppercase tracking-wider py-3 grid grid-cols-12 gap-2 select-none border-b border-slate-100">
                        <div className="col-span-6">Item</div>
                        <div className="col-span-2 text-center">Qty</div>
                        <div className="col-span-2 text-right">Price</div>
                        <div className="col-span-2 text-right">Amount</div>
                    </div>

                    {/* Items List Rows */}
                    <div className="divide-y divide-slate-100 text-xs font-bold text-slate-700 pb-3">
                        {receipt.items.map((item, idx) => (
                            <div key={idx} className="grid grid-cols-12 gap-2 py-3 items-center">
                                <div className="col-span-6 font-bold text-slate-800">{item.name}</div>
                                <div className="col-span-2 text-center text-slate-900 font-black">{item.qty}</div>
                                <div className="col-span-2 text-right text-slate-400">₹{item.price}</div>
                                <div className="col-span-2 text-right font-black text-slate-900">₹{item.amount}</div>
                            </div>
                        ))}
                    </div>

                    {/* Summary Breakdown (Subtotal, Discount, Tax) */}
                    <div className="border-t border-dashed border-slate-300 pt-3 space-y-1.5 text-xs font-bold text-slate-500">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span className="text-slate-800 font-black">₹{receipt.subtotal}</span>
                        </div>
                        <div className="flex justify-between text-rose-500">
                            <span>Discount</span>
                            <span className="font-extrabold">- ₹{receipt.discount}</span>
                        </div>
                        {receipt.pointsRedeemed > 0 && (
                            <div className="flex justify-between text-emerald-600 text-[10.5px] leading-relaxed">
                                <span>🎁 Points Redeemed ({receipt.pointsRedeemed} pts)</span>
                                <span className="font-extrabold">
                                    {receipt.pointsRedeemedItemName ? `Free ${receipt.pointsRedeemedItemName} Applied` : 'Reward Applied'}
                                </span>
                            </div>
                        )}
                        {receipt.isStudentDiscount && (
                            <div className="flex justify-between text-purple-600 text-[10.5px] leading-relaxed">
                                <span>🎓 Student Discount (20%)</span>
                                <span className="font-extrabold">
                                    {receipt.studentCardNumber ? `Card: ${receipt.studentCardNumber}` : 'Applied'}
                                </span>
                            </div>
                        )}
                        {(receipt.includeGST ?? true) && gstPercentage > 0 && (
                            (receipt.showTaxSummary ?? true) ? (
                                <>
                                    <div className="flex justify-between text-slate-500">
                                        <span>CGST ({gstPercentage / 2}%)</span>
                                        <span>₹{(receipt.gst / 2).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500">
                                        <span>SGST ({gstPercentage / 2}%)</span>
                                        <span>₹{(receipt.gst / 2).toFixed(2)}</span>
                                    </div>
                                </>
                            ) : (
                                <div className="flex justify-between text-slate-500">
                                    <span>GST ({gstPercentage}%)</span>
                                    <span>₹{receipt.gst}</span>
                                </div>
                            )
                        )}
                    </div>

                    {/* Grand Total Row */}
                    <div className="border-t border-dashed border-slate-300 mt-3 pt-3 flex justify-between items-center text-sm font-black text-slate-800">
                        <span className="uppercase tracking-wider">Grand Total</span>
                        <span className="text-base font-black text-[#f97316]">₹{receipt.grandTotal}</span>
                    </div>

                    {/* Loyalty Points Balance Section */}
                    {receipt.customerPhone && (
                        <div className="mt-4 pt-3 border-t border-dashed border-slate-200 text-[10.5px] font-bold text-slate-500 space-y-1 bg-amber-50/40 p-2.5 rounded-xl border border-orange-100/50 text-left select-none print:bg-white print:border-slate-200">
                            <span className="text-[8px] text-[#f97316] font-black uppercase tracking-wider block">Loyalty Points Account</span>
                            <div className="flex justify-between">
                                <span>Customer Name:</span>
                                <span className="text-slate-700">{receipt.customerName || 'Walk-in'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Customer Phone:</span>
                                <span className="text-slate-700">{receipt.customerPhone}</span>
                            </div>
                            <div className="flex justify-between border-t border-dashed border-slate-200/60 pt-1.5 mt-1">
                                <span>Points Balance (Before Visit):</span>
                                <span className="text-slate-600">{receipt.customerPointsBefore || 0} pts</span>
                            </div>
                            {receipt.pointsRedeemed > 0 && (
                                <div className="flex justify-between text-rose-600">
                                    <span>Points Redeemed (This Visit):</span>
                                    <span>-{receipt.pointsRedeemed} pts</span>
                                </div>
                            )}
                            {receipt.pointsEarned > 0 && (
                                <div className="flex justify-between text-emerald-600">
                                    <span>Points Earned (This Visit):</span>
                                    <span>+{receipt.pointsEarned} pts</span>
                                </div>
                            )}
                            <div className="flex justify-between border-t border-dashed border-orange-200/50 pt-1.5 mt-1 font-black text-slate-800 text-[11px]">
                                <span>New Points Balance:</span>
                                <span className="text-[#f97316] font-black">{receipt.customerPointsAfter || 0} pts</span>
                            </div>
                        </div>
                    )}

                    {/* Footer Text */}
                    <div className="text-center pt-6">
                        <p className="text-xs font-bold text-slate-700 tracking-wide uppercase">Thank You! Visit Again</p>
                    </div>

                </div>

                {/* === BOTTOM ACTION BUTTONS === */}
                <div className="flex items-center gap-4 mt-6 w-full max-w-md print:hidden">
                    <button
                        onClick={handlePrint}
                        className="flex-1 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black py-3.5 rounded-xl shadow-md shadow-orange-500/20 transition-all text-center uppercase tracking-wider active:scale-95 cursor-pointer"
                    >
                        Print Receipt
                    </button>
                    <button
                        onClick={handleDownloadPDF}
                        className="flex-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-black py-3.5 rounded-xl transition-all text-center shadow-sm active:scale-95 cursor-pointer uppercase tracking-wider"
                    >
                        Download PDF
                    </button>
                </div>

            </div>
        </div>
    );
}