import React, { useState, useEffect } from 'react';
import { customersService, ordersService } from '../services/api';

const getTodayDateString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const getDaysAgoDateString = (days) => {
    const today = new Date();
    today.setDate(today.getDate() - days);
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

export default function CustomersManagement() {
    const [customers, setCustomers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    
    // Detailed Customer Purchase Report states
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [startDate, setStartDate] = useState(getDaysAgoDateString(30));
    const [endDate, setEndDate] = useState(getTodayDateString());
    const [allOrders, setAllOrders] = useState([]);

    // Fetch dynamic customers list and completed orders
    async function loadCustomersAndOrders() {
        try {
            const [customersList, ordersList] = await Promise.all([
                customersService.getCustomers(),
                ordersService.getOrders()
            ]);
            setCustomers(customersList || []);
            const completed = (ordersList || []).filter(o => o.status === 'Completed');
            setAllOrders(completed);
        } catch (err) {
            console.error("Failed to load customer report data", err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCustomersAndOrders();
    }, []);

    // Filter logic (by name or phone)
    const filteredCustomers = customers.filter((customer) => {
        const matchesName = customer.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesPhone = customer.phone.includes(searchQuery);
        return matchesName || matchesPhone;
    });

    const handleViewCustomer = (customer) => {
        setSelectedCustomer(customer);
    };

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

            {/* Page Title Header */}
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">Customers</h2>
            </div>

            {/* === TOP CONTROL: SEARCH BAR === */}
            <div className="relative max-w-md">
                <input
                    type="text"
                    placeholder="Search customers by name or phone..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full !pl-12 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/20 focus:border-[#1b62f3] shadow-sm"
                />
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.603 10.601Z" />
                </svg>
            </div>

            {/* === CUSTOMERS CARD GRID === */}
            {loading ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400">
                    Loading customer directory...
                </div>
            ) : filteredCustomers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400 font-medium">
                    No customer records found
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                    {filteredCustomers.map((customer) => {
                        // Calculate Loyalty Tier dynamically
                        const totalSpendVal = Number(customer.totalSpend) || 0;
                        const tier = totalSpendVal > 3000 
                            ? { label: '👑 VIP', bg: 'bg-amber-50 text-amber-600 border-amber-200' }
                            : totalSpendVal > 1000
                            ? { label: '🌟 Regular', bg: 'bg-purple-50 text-purple-600 border-purple-200' }
                            : { label: '🌱 New', bg: 'bg-blue-50 text-blue-600 border-blue-200' };

                        const initials = customer.name.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2);

                        return (
                            <div key={customer.id} className="bg-white rounded-3xl border border-gray-100/70 shadow-sm hover:shadow-lg transition-all duration-300 p-5 flex flex-col items-center text-center relative group">
                                
                                {/* View Details Absolute Eye Button */}
                                <button
                                    onClick={() => handleViewCustomer(customer)}
                                    className="absolute top-4 right-4 text-blue-500 hover:text-blue-700 p-2 rounded-xl bg-gray-50 hover:bg-blue-50 transition-colors"
                                    title="View Details"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                                    </svg>
                                </button>

                                {/* Avatar Initials with beautiful gradient */}
                                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#1b62f3] to-sky-400 flex items-center justify-center font-extrabold text-white text-xl shadow-md mb-4 border-2 border-white select-none">
                                    {initials || 'CU'}
                                </div>

                                {/* Customer info details */}
                                <h4 className="font-extrabold text-gray-800 text-sm leading-tight truncate max-w-full mb-1">{customer.name}</h4>
                                <p className="text-[11px] font-medium text-gray-400 tracking-wider mb-3">{customer.phone}</p>

                                {/* Loyalty Badge */}
                                <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider border mb-4 select-none ${tier.bg}`}>
                                    {tier.label}
                                </span>

                                {/* Summary Stats */}
                                <div className="w-full border-t border-gray-100 pt-4 mt-1 grid grid-cols-2 gap-2 text-left">
                                    <div className="flex flex-col">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Orders</span>
                                        <span className="text-xs font-black text-gray-800">{customer.totalOrders}</span>
                                    </div>
                                    <div className="flex flex-col text-right">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total Spend</span>
                                        <span className="text-xs font-black text-green-600">₹{customer.totalSpend}</span>
                                    </div>
                                </div>

                            </div>
                        );
                    })}
                </div>
            )}

            {/* === DETAILED CUSTOMER REPORT MODAL === */}
            {selectedCustomer && (() => {
                const customerOrders = allOrders.filter(order => {
                    const isMatch = (order.customerPhone && String(order.customerPhone) === String(selectedCustomer.phone)) ||
                                    (order.customerName && order.customerName.toLowerCase() === selectedCustomer.name.toLowerCase());
                    if (!isMatch) return false;
                    
                    if (!order.placedAt) return false;
                    const orderDate = new Date(order.placedAt);
                    const start = new Date(startDate + 'T00:00:00');
                    const end = new Date(endDate + 'T23:59:59');
                    return orderDate >= start && orderDate <= end;
                });

                const customerTotals = customerOrders.reduce((totals, order) => {
                    totals.ordersCount += 1;
                    totals.totalSpend += order.grandTotal || 0;
                    totals.subTotal += order.subTotal || 0;
                    totals.discount += order.discountAmount || 0;
                    totals.tax += order.taxAmount || 0;
                    return totals;
                }, { ordersCount: 0, totalSpend: 0, subTotal: 0, discount: 0, tax: 0 });

                const customerAvgOrder = customerTotals.ordersCount > 0 ? (customerTotals.totalSpend / customerTotals.ordersCount) : 0;

                // Calculate Loyalty Tier dynamically
                const totalSpendVal = Number(selectedCustomer.totalSpend) || 0;
                const tier = totalSpendVal > 3000 
                    ? { label: '👑 VIP', bg: 'bg-amber-50 text-amber-600 border-amber-200' }
                    : totalSpendVal > 1000
                    ? { label: '🌟 Regular', bg: 'bg-purple-50 text-purple-600 border-purple-200' }
                    : { label: '🌱 New', bg: 'bg-blue-50 text-blue-600 border-blue-200' };

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto select-none animate-fade-in">
                        <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden transform scale-100 transition-all duration-300">
                            
                            {/* Modal Header */}
                            <div className="flex items-center justify-between p-6 border-b border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#1b62f3] to-sky-400 flex items-center justify-center font-extrabold text-white text-sm">
                                        {selectedCustomer.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                                            {selectedCustomer.name}
                                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${tier.bg}`}>
                                                {tier.label}
                                            </span>
                                        </h3>
                                        <p className="text-xs font-bold text-slate-400">{selectedCustomer.phone}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setSelectedCustomer(null)}
                                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors flex items-center justify-center font-bold text-sm cursor-pointer"
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-6 overflow-y-auto space-y-6 flex-1">
                                {/* Date Filters Row */}
                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
                                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Filter Purchase History</h4>
                                    <div className="flex items-center gap-3 w-full sm:w-auto">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase">From</span>
                                            <input 
                                                type="date"
                                                value={startDate}
                                                onChange={(e) => setStartDate(e.target.value)}
                                                className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase">To</span>
                                            <input 
                                                type="date"
                                                value={endDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Aggregates Summary */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div className="bg-slate-50/50 rounded-2xl border border-slate-100/80 p-4 flex flex-col">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Total Orders</span>
                                        <span className="text-xl font-black text-slate-800 mt-1">{customerTotals.ordersCount}</span>
                                    </div>
                                    <div className="bg-slate-50/50 rounded-2xl border border-slate-100/80 p-4 flex flex-col">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Total Spend</span>
                                        <span className="text-xl font-black text-emerald-600 mt-1">₹ {customerTotals.totalSpend.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div className="bg-slate-50/50 rounded-2xl border border-slate-100/80 p-4 flex flex-col">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Average Ticket</span>
                                        <span className="text-xl font-black text-[#1b62f3] mt-1">₹ {customerAvgOrder.toFixed(2)}</span>
                                    </div>
                                    <div className="bg-slate-50/50 rounded-2xl border border-slate-100/80 p-4 flex flex-col">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Total Discount</span>
                                        <span className="text-xl font-black text-rose-500 mt-1">₹ {customerTotals.discount.toLocaleString('en-IN')}</span>
                                    </div>
                                </div>

                                {/* Orders History Table */}
                                <div className="border border-slate-100 rounded-2xl overflow-hidden">
                                    {customerOrders.length > 0 ? (
                                        <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 sticky top-0">
                                                        <th className="py-2.5 px-4">Date & Time</th>
                                                        <th className="py-2.5 px-4">Bill No</th>
                                                        <th className="py-2.5 px-4">Table / Type</th>
                                                        <th className="py-2.5 px-4">Items Summary</th>
                                                        <th className="py-2.5 px-4 text-right">Subtotal</th>
                                                        <th className="py-2.5 px-4 text-right">Discount</th>
                                                        <th className="py-2.5 px-4 text-right">Tax (GST)</th>
                                                        <th className="py-2.5 px-4 text-right">Grand Total</th>
                                                        <th className="py-2.5 px-4 text-center">Method</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 text-xs font-bold text-slate-700">
                                                    {customerOrders.map(o => (
                                                        <tr key={o.id} className="hover:bg-slate-50/60 transition-colors">
                                                            <td className="py-3 px-4 font-bold text-slate-500 whitespace-nowrap">
                                                                {o.placedAt ? new Date(o.placedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : o.time}
                                                            </td>
                                                            <td className="py-3 px-4 font-mono font-black text-[#f97316]">
                                                                {(o.orderNumber || '').replace(/[^0-9]/g, '') || o.id}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-900 font-extrabold whitespace-nowrap">
                                                                {o.tableName || 'Takeaway'}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 font-medium max-w-xs truncate" title={(o.orderItems || []).join(', ')}>
                                                                {(o.orderItems || []).join(', ')}
                                                            </td>
                                                            <td className="py-3 px-4 text-right font-bold text-slate-500">
                                                                ₹ {(o.subTotal || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3 px-4 text-right font-bold text-rose-500">
                                                                - ₹ {(o.discountAmount || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3 px-4 text-right font-bold text-slate-500">
                                                                ₹ {(o.taxAmount || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3 px-4 text-right font-black text-slate-900">
                                                                ₹ {(o.grandTotal || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase border whitespace-nowrap ${
                                                                    o.paymentMethod === 'Cash' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                                                    o.paymentMethod === 'UPI' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                                                                    'bg-orange-50 text-orange-600 border-orange-100'
                                                                }`}>
                                                                    {o.paymentMethod || 'Cash'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="bg-[#f8fafc] border border-dashed border-slate-100 rounded-2xl py-12 px-6 text-center m-6">
                                            <span className="text-3xl">📭</span>
                                            <h4 className="text-xs font-black text-slate-700 mt-3 uppercase tracking-wider">No purchases found</h4>
                                            <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto leading-normal">
                                                No completed orders registered for this customer name/phone between the selected dates.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}