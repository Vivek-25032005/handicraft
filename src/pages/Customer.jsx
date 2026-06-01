import React, { useState, useEffect } from 'react';
import { customersService } from '../services/api';

export default function CustomersManagement() {
    const [customers, setCustomers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);

    // Fetch dynamic customers list
    async function loadCustomers() {
        try {
            const list = await customersService.getCustomers();
            setCustomers(list);
        } catch (err) {
            console.error("Failed to load customers", err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCustomers();
    }, []);

    // Filter logic (by name or phone)
    const filteredCustomers = customers.filter((customer) => {
        const matchesName = customer.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesPhone = customer.phone.includes(searchQuery);
        return matchesName || matchesPhone;
    });

    const handleViewCustomer = (customer) => {
        alert(`Details for customer: ${customer.name}\nTotal Orders: ${customer.totalOrders}\nTotal Spend: ₹${customer.totalSpend}`);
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

        </div>
    );
}