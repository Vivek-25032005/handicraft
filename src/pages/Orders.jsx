import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ordersService, menuService, settingsService } from '../services/api';

export default function OrdersManagement() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Active Orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch orders list dynamically
  async function loadOrders() {
    try {
      const ordersList = await ordersService.getOrders();
      setOrders(ordersList);
    } catch (err) {
      console.error("Failed to load orders list", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  // Update order status dynamically
  const handleUpdateStatus = async (id, status) => {
    try {
      await ordersService.updateOrderStatus(id, status);
      loadOrders();
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  // Delete order permanently
  const handleDeleteOrder = async (id) => {
    if (window.confirm('Are you sure you want to permanently delete this order? This action cannot be undone.')) {
      try {
        await ordersService.deleteOrder(id);
        loadOrders();
      } catch (err) {
        console.error("Failed to delete order", err);
        alert("Failed to delete order. Please try again.");
      }
    }
  };

  // Generate receipt payload and print completed order
  const handlePrintOrder = async (order) => {
    try {
      // Fetch settings and menu items dynamically to construct accurate invoice details
      const settings = await settingsService.getSettings().catch(() => null);
      const menuItems = await menuService.getMenuItems().catch(() => []);

      // Parse order items from raw string array
      const parsedItems = (order.orderItems || []).map(itemStr => {
        const match = itemStr.match(/^(\d+)\s*x\s*(.*)$/);
        const qty = match ? parseInt(match[1], 10) : 1;
        const name = match ? match[2].trim() : itemStr.trim();
        
        // Lookup price in menu items
        const menuItem = menuItems.find(m => m.name.toLowerCase() === name.toLowerCase());
        const price = menuItem ? menuItem.price : Math.round(order.subTotal / (order.orderItems.length || 1) / qty);
        
        return {
          name,
          qty,
          price,
          amount: price * qty
        };
      });

      const receiptPayload = {
        restaurantName: settings?.restaurantName || 'Tasty Bites Restaurant',
        address: settings?.address || '123, Food Street, City, Country',
        phone: settings?.phoneNumber || '+91 9876543210',
        gstin: settings?.gstNumber || '27ABCDE1234F1Z5',
        billNo: (order.orderNumber || '').replace(/[^0-9]/g, '') || order.id,
        table: order.tableName || 'Takeaway',
        date: order.placedAt 
          ? new Date(order.placedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
          : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: order.placedAt
          ? new Date(order.placedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
          : new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
        items: parsedItems,
        subtotal: order.subTotal,
        discount: order.discountAmount || 0,
        gst: order.taxAmount || 0,
        grandTotal: order.grandTotal,
        includeGST: settings?.includeGST ?? true,
        showTaxSummary: settings?.showTaxSummary ?? true,
        gstPercentage: (settings?.includeGST !== false) ? ((settings?.gstPercentage !== undefined && settings?.gstPercentage !== null && settings?.gstPercentage !== '') ? parseFloat(settings.gstPercentage) : 5) : 0,
        customerName: order.customerName || 'Walk-in',
        customerPhone: order.customerPhone || null
      };

      localStorage.setItem('rms_last_receipt', JSON.stringify(receiptPayload));
      navigate('/receipt-preview');
    } catch (err) {
      console.error("Failed to prepare receipt data", err);
      alert("Failed to prepare receipt. Please verify database connection.");
    }
  };

  // Status Badge Class styles
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Preparing':
        return 'bg-[#fef2f2] text-[#ef4444] border border-[#fecaca]'; // Light Red
      case 'Pending':
        return 'bg-[#fff7ed] text-[#f97316] border border-[#fed7aa]'; // Light Orange
      case 'Ready':
        return 'bg-blue-50 text-[#1b62f3] border border-blue-200'; // Light Blue
      case 'Completed':
        return 'bg-[#f1fbf6] text-[#22c55e] border border-[#bbf7d0]'; // Light Green
      case 'Cancelled':
        return 'bg-gray-100 text-gray-500 border border-gray-200';   // Light Grey
      default:
        return 'bg-gray-50 text-gray-600';
    }
  };

  // Filter Logic (Tab + Search + Dropdown)
  const filteredOrders = orders.filter((order) => {
    // 1. Tab Filter
    let matchesTab = false;
    if (activeTab === 'Active Orders') matchesTab = order.type === 'Active';
    else if (activeTab === 'Completed') matchesTab = order.type === 'Completed';
    else if (activeTab === 'Cancelled') matchesTab = order.type === 'Cancelled';

    // 2. Search Filter (Safe-cast to prevent JS number/null crashes)
    const matchesSearch =
      (order.id ? String(order.id).toLowerCase() : '').includes(searchQuery.toLowerCase()) ||
      (order.table ? String(order.table).toLowerCase() : '').includes(searchQuery.toLowerCase()) ||
      (order.customer ? String(order.customer).toLowerCase() : '').includes(searchQuery.toLowerCase());

    // 3. Dropdown Filter
    const matchesDropdown = filterType === 'All' || order.status === filterType;

    return matchesTab && matchesSearch && matchesDropdown;
  });

  return (
    <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Page Title & Quick Order Button */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800">Orders</h2>
        <button
          onClick={() => navigate('/pos-billing')}
          className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-[#f97316] hover:from-orange-600 hover:to-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/20 active:scale-95 uppercase tracking-wider cursor-pointer"
        >
          ➕ Take New Order
        </button>
      </div>

      {/* Main Container Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex-1 flex flex-col overflow-hidden">

        {/* === 1. TOP TABS NAVIGATION === */}
        <div className="flex border-b border-gray-100 mb-6 select-none">
          {['Active Orders', 'Completed', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setFilterType('All'); // Reset filter
              }}
              className={`pb-3 px-6 text-sm font-bold tracking-wide transition-all border-b-2 -mb-[2px] ${activeTab === tab
                  ? 'border-[#1b62f3] text-[#1b62f3]'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* === 2. SEARCH BAR & FILTER DROPDOWN === */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {/* Search Input */}
          <div className="sm:col-span-2 relative">
            <input
              type="text"
              placeholder="Search order..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full !pl-12 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/20 focus:border-[#1b62f3]"
            />
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2">
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.603 10.601Z" />
            </svg>
          </div>

          {/* Type/Status Dropdown */}
          <div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-[#1b62f3]/20 focus:border-[#1b62f3] cursor-pointer"
            >
              <option value="All">All</option>
              {activeTab === 'Active Orders' && (
                <>
                  <option value="Preparing">Preparing</option>
                  <option value="Pending">Pending</option>
                  <option value="Ready">Ready</option>
                </>
              )}
              {activeTab === 'Completed' && <option value="Completed">Completed</option>}
              {activeTab === 'Cancelled' && <option value="Cancelled">Cancelled</option>}
            </select>
          </div>
        </div>

        {/* === 3. ORDERS LIST (CARDS GRID) === */}
        <div className="flex-1 overflow-y-auto pr-1 max-h-[calc(100vh-320px)]">
          {loading ? (
            <div className="text-center py-12 text-sm text-gray-400 font-medium">Loading orders...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-12 text-sm text-gray-400 font-medium">
              No orders found
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-gray-100/70 rounded-3xl p-5 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between min-h-[190px] relative group"
                >
                  {/* Top Row: ID & Time */}
                  <div className="flex items-center justify-between mb-3 select-none">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 bg-gray-50 px-2 py-0.5 rounded-lg">{order.id}</span>
                    <span className="text-[10px] text-gray-400 font-semibold">{order.time}</span>
                  </div>

                  {/* Table Info & Customer */}
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm">🪑</span>
                      <h5 className="font-extrabold text-gray-800 text-sm leading-tight truncate">{order.table}</h5>
                    </div>
                    <div className="flex items-center gap-1.5 pl-5">
                      <p className="text-xs text-gray-400 font-medium truncate max-w-[150px]">{order.customer}</p>
                    </div>
                  </div>

                  {/* Amount & Status */}
                  <div className="flex items-center justify-between border-t border-gray-50 pt-3 mt-3">
                    <span className="text-sm font-black text-gray-900">₹{order.amount}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClass(order.status)}`}>
                      {order.status}
                    </span>
                  </div>

                  {/* Dynamic Actions Footer Row */}
                  <div className="flex items-center gap-2 mt-4 border-t border-gray-50/55 pt-3">
                    {/* Active orders show Preparing -> Ready, Pending -> Preparing, and Cancel button */}
                    {order.status === 'Pending' && (
                      <button 
                        onClick={() => handleUpdateStatus(order.id, 'Preparing')}
                        className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm text-center cursor-pointer"
                      >
                        Accept
                      </button>
                    )}
                    {order.status === 'Preparing' && (
                      <button 
                        onClick={() => handleUpdateStatus(order.id, 'Ready')}
                        className="flex-1 py-1.5 bg-[#1b62f3] hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm text-center cursor-pointer"
                      >
                        Ready
                      </button>
                    )}
                    {order.status === 'Ready' && (
                      <button 
                        onClick={() => handleUpdateStatus(order.id, 'Completed')}
                        className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm text-center cursor-pointer"
                      >
                        Complete
                      </button>
                    )}
                    {order.type === 'Active' && (
                      <button 
                        onClick={() => navigate('/pos-billing', { state: { orderToBill: order } })}
                        className="flex-1 py-1.5 bg-[#f97316] hover:bg-orange-600 text-white text-[11px] font-black rounded-xl transition-colors shadow-sm text-center cursor-pointer uppercase tracking-wider"
                      >
                        🧾 Bill POS
                      </button>
                    )}
                    {order.type === 'Active' && (
                      <button 
                        onClick={() => handleUpdateStatus(order.id, 'Cancelled')}
                        className="px-3 py-1.5 border border-red-100 bg-red-50/30 hover:bg-red-50 text-red-500 text-[11px] font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    {order.status === 'Completed' && (
                      <button 
                        onClick={() => handlePrintOrder(order)}
                        className="flex-1 py-1.5 bg-[#f97316]/10 hover:bg-[#f97316]/20 text-[#f97316] text-xs font-bold rounded-xl transition-colors border border-orange-200 text-center cursor-pointer uppercase tracking-wider flex items-center justify-center gap-1"
                      >
                        🖨️ Print
                      </button>
                    )}
                    {(order.status === 'Completed' || order.status === 'Cancelled') && (
                      <button 
                        onClick={() => handleDeleteOrder(order.id)}
                        className="flex-1 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-xl transition-colors border border-rose-100 text-center cursor-pointer uppercase tracking-wider flex items-center justify-center gap-1"
                      >
                        🗑️ Delete Order
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}