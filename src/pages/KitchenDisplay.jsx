import React, { useState, useEffect } from 'react';
import { ordersService } from '../services/api';

export default function KitchenDisplay() {
    const [orders, setOrders] = useState([]);
    const [activeTab, setActiveTab] = useState('Pending');
    const [loading, setLoading] = useState(true);

    async function loadKitchenOrders() {
        try {
            const allOrders = await ordersService.getOrders();
            setOrders(allOrders);
        } catch (err) {
            console.error("Failed to load kitchen orders", err);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadKitchenOrders();
    }, []);

    // Change status on click
    const handleUpdateStatus = async (orderId, newStatus) => {
        try {
            await ordersService.updateOrderStatus(orderId, newStatus);
            loadKitchenOrders();
        } catch (err) {
            console.error("Failed to update status", err);
        }
    };

    // Calculate counters dynamically
    const countPending = orders.filter(o => o.status === 'Pending').length;
    const countPreparing = orders.filter(o => o.status === 'Preparing').length;
    const countCompleted = orders.filter(o => o.status === 'Completed').length;

    // Filter by tab
    const pendingOrders = orders.filter(o => o.status === 'Pending');
    const preparingOrders = orders.filter(o => o.status === 'Preparing');

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

            {/* Page Heading */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Kitchen KOT Terminal</h2>
                    <p className="text-xs text-slate-400 font-semibold mt-1">Live digital screen for chefs and kitchen staff</p>
                </div>
            </div>

            {/* === 1. TOP COUNTER TABS === */}
            <div className="rms-tab-segmented select-none">
                <button
                    onClick={() => setActiveTab('Pending')}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'Pending'
                            ? 'rms-tab-button-active text-[#f97316]'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                >
                    Pending KOTs ({countPending})
                </button>
                <button
                    onClick={() => setActiveTab('Preparing')}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'Preparing'
                            ? 'rms-tab-button-active text-[#f97316]'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                >
                    Preparing ({countPreparing})
                </button>
                <button
                    onClick={() => setActiveTab('Completed')}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'Completed'
                            ? 'rms-tab-button-active text-emerald-600'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                >
                    Completed Today ({countCompleted})
                </button>
            </div>

            {/* === MAIN SCROLLABLE CONTENT AREA === */}
            <div className="flex-1 overflow-y-auto space-y-8 pr-1 max-h-[calc(100vh-220px)]">

                {/* === SECTION A: PENDING ORDERS CARD ROW === */}
                {activeTab === 'Pending' && (
                    <div className="space-y-4">
                        {loading ? (
                            <div className="text-center py-12 text-gray-400 font-bold animate-pulse">Loading live kitchen orders...</div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                {pendingOrders.map((order) => (
                                    <div key={order.id} className="rms-card-premium p-0 flex flex-col justify-between min-h-[280px] overflow-hidden transform hover:-translate-y-1">
                                        
                                        {/* KOT Premium Accent Header */}
                                        <div className="bg-gradient-to-r from-amber-500 to-orange-600 p-4 text-white flex items-center justify-between shadow-sm">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                                                <span className="font-black text-sm tracking-wide">{order.id}</span>
                                            </div>
                                            <span className="text-[10px] font-black uppercase bg-white/20 px-2 py-0.5 rounded-full">{order.time}</span>
                                        </div>

                                        <div className="p-5 flex-1">
                                            {/* Table Name */}
                                            <div className="flex items-center justify-between mb-3.5">
                                                <p className="text-sm font-black text-slate-800 uppercase tracking-wide">{order.table}</p>
                                                <span className="text-[10px] font-extrabold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md uppercase">NEW KOT</span>
                                            </div>

                                            {/* Items List */}
                                            <ul className="space-y-2.5 text-xs font-bold text-slate-700">
                                                {order.items.map((item, idx) => (
                                                    <li key={idx} className="flex items-center gap-2 tracking-wide">
                                                        <span className="text-slate-400">⚡</span> {item}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className="p-5 pt-0">
                                            {/* Special Instructions Box */}
                                            {order.instructions && (
                                                <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-3 mb-4">
                                                    <p className="text-[10px] font-bold text-amber-700 leading-tight">💬 Note: {order.instructions}</p>
                                                </div>
                                            )}
                                            {/* Start Action Button */}
                                            <button
                                                onClick={() => handleUpdateStatus(order.id, 'Preparing')}
                                                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all shadow-md shadow-emerald-600/10 active:scale-95 cursor-pointer uppercase tracking-wider"
                                            >
                                                👩‍🍳 Start Preparing
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {!loading && pendingOrders.length === 0 && (
                            <div className="rms-card-premium p-12 text-center text-slate-400 font-bold max-w-md mx-auto">
                                <span className="text-4xl block mb-2">🎉</span>
                                No pending orders in the kitchen.
                            </div>
                        )}
                    </div>
                )}

                {/* === SECTION B: PREPARING ROW === */}
                {activeTab === 'Preparing' && (
                    <div className="space-y-4">
                        {loading ? (
                            <div className="text-center py-12 text-gray-400 font-bold animate-pulse">Loading kitchen orders...</div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                                {preparingOrders.map((order) => (
                                    <div key={order.id} className="rms-card-premium p-0 flex flex-col justify-between min-h-[260px] overflow-hidden transform hover:-translate-y-1">
                                        
                                        {/* Header */}
                                        <div className="bg-gradient-to-r from-[#f97316] to-[#ea580c] p-4 text-white flex items-center justify-between shadow-sm">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_#fff] animate-pulse"></span>
                                                <span className="font-black text-sm tracking-wide">{order.id}</span>
                                            </div>
                                            <span className="text-[10px] font-black uppercase bg-white/20 px-2 py-0.5 rounded-full">{order.time}</span>
                                        </div>
                                            
                                        <div className="p-5 flex-1">
                                            <div className="flex items-center justify-between mb-3.5">
                                                <p className="text-sm font-black text-slate-800 uppercase tracking-wide">{order.table}</p>
                                                <span className="text-[10px] font-extrabold text-orange-600 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md uppercase animate-pulse">COOKING</span>
                                            </div>

                                            <ul className="space-y-2.5 text-xs font-bold text-slate-700">
                                                {order.items.map((item, idx) => (
                                                    <li key={idx} className="flex items-center gap-2 tracking-wide">
                                                        <span className="text-slate-400">🍳</span> {item}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        <div className="p-5 pt-0">
                                            {/* Special Instructions Box */}
                                            {order.instructions && (
                                                <div className="bg-orange-50/50 border border-orange-100 rounded-xl p-3 mb-4">
                                                    <p className="text-[10px] font-bold text-orange-700 leading-tight">💬 Note: {order.instructions}</p>
                                                </div>
                                            )}
                                            <button
                                                onClick={() => handleUpdateStatus(order.id, 'Completed')}
                                                className="w-full py-3 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/10 active:scale-95 cursor-pointer uppercase tracking-wider"
                                            >
                                                🔔 Mark as Ready
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {!loading && preparingOrders.length === 0 && (
                            <div className="rms-card-premium p-12 text-center text-slate-400 font-bold max-w-md mx-auto">
                                <span className="text-4xl block mb-2">🍽️</span>
                                No items are currently being prepared.
                            </div>
                        )}
                    </div>
                )}

                {/* === SECTION C: COMPLETED ROW === */}
                {activeTab === 'Completed' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            {orders.filter(o => o.status === 'Completed').map((order) => (
                                <div key={order.id} className="rms-card-premium p-0 flex flex-col justify-between min-h-[200px] overflow-hidden opacity-80 hover:opacity-100 transition-opacity">
                                    
                                    {/* Completed Header */}
                                    <div className="bg-slate-700 p-4 text-white flex items-center justify-between shadow-sm">
                                        <span className="font-black text-sm tracking-wide">{order.id}</span>
                                        <span className="text-[10px] font-black uppercase bg-white/10 px-2 py-0.5 rounded-full">{order.time}</span>
                                    </div>

                                    <div className="p-5 flex-1">
                                        <p className="text-sm font-black text-slate-700 uppercase tracking-wide mb-3">{order.table}</p>
                                        <ul className="space-y-2 text-xs font-bold text-slate-400">
                                            {order.items.map((item, idx) => (
                                                <li key={idx} className="line-through flex items-center gap-2">
                                                    <span>✓</span> {item}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="p-5 pt-0">
                                        <span className="text-center text-xs font-black text-emerald-600 bg-emerald-50 border border-emerald-100 py-2.5 rounded-xl block uppercase tracking-wider select-none">Ready for Pick Up</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        {orders.filter(o => o.status === 'Completed').length === 0 && (
                            <div className="rms-card-premium p-12 text-center text-slate-400 font-bold max-w-md mx-auto">
                                <span className="text-4xl block mb-2">🍽️</span>
                                No orders completed today yet.
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
}