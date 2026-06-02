import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { tablesService, ordersService, menuService } from '../services/api';

export default function TableManagement() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('Table Layout');
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState('Table 1');
    const [qrValue, setQrValue] = useState('Table 1');
    const [qrMode, setQrMode] = useState('order'); // 'order' or 'view'
    const [loading, setLoading] = useState(true);
    const [isDownloadingAll, setIsDownloadingAll] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState('');

    // Add Table Form State
    const [newTable, setNewTable] = useState({
        name: '',
        capacity: 4,
        section: 'Indoor',
        status: 'Free'
    });
    const [addingTable, setAddingTable] = useState(false);

    // Table details modal state
    const [selectedTableDetails, setSelectedTableDetails] = useState(null);
    const [activeTableOrder, setActiveTableOrder] = useState(null);
    const [isTableModalOpen, setIsTableModalOpen] = useState(false);

    // Edit table configuration states
    const [isEditingTableDetails, setIsEditingTableDetails] = useState(false);
    const [editingTableFields, setEditingTableFields] = useState({ name: '', capacity: 4, section: 'Indoor' });

    // Live Order Items Editor States
    const [foodItems, setFoodItems] = useState([]);
    const [isEditingOrder, setIsEditingOrder] = useState(false);
    const [editingCart, setEditingCart] = useState([]);
    const [editingInstructions, setEditingInstructions] = useState('');
    const [itemSearchQuery, setItemSearchQuery] = useState('');

    // Fetch dynamic tables list on mount
    async function loadTables() {
        try {
            const tableList = await tablesService.getTables();
            setTables(tableList);
            if (tableList.length > 0) {
                const tableNames = tableList.map(t => t.name);
                if (!tableNames.includes(selectedTable)) {
                    setSelectedTable(tableList[0].name);
                    setQrValue(tableList[0].name);
                }
            }
        } catch (err) {
            console.error("Failed to load tables list", err);
        } finally {
            setLoading(false);
        }
    }

    // Fetch dynamic menu items for live pricing calculations
    async function loadMenu() {
        try {
            const items = await menuService.getMenuItems();
            setFoodItems(items);
        } catch (err) {
            console.error("Failed to load menu items", err);
        }
    }

    useEffect(() => {
        loadTables();
        loadMenu();
    }, []);

    // Open Table details and check active orders
    const handleTableClick = async (table) => {
        setSelectedTableDetails(table);
        setIsTableModalOpen(true);
        setActiveTableOrder(null);

        try {
            const allOrders = await ordersService.getOrders();
            // Match table name with active Pending / Preparing orders
            const activeOrder = allOrders.find(
                o => o.table.toLowerCase() === table.name.toLowerCase() && 
                (o.status === 'Pending' || o.status === 'Preparing')
            );
            if (activeOrder) {
                setActiveTableOrder(activeOrder);
            }
        } catch (err) {
            console.error("Failed to fetch active table orders", err);
        }
    };

    // Start Editing live active order
    const startEditingOrder = () => {
        if (!activeTableOrder) return;
        
        const parsedCart = [];
        if (Array.isArray(activeTableOrder.items)) {
            activeTableOrder.items.forEach(itemStr => {
                const match = String(itemStr).match(/^(\d+)\s*x\s*(.*)$/);
                if (match) {
                    const qty = parseInt(match[1]) || 1;
                    const itemName = match[2].trim();
                    const matchedItem = foodItems.find(fi => fi.name.toLowerCase() === itemName.toLowerCase());
                    if (matchedItem) {
                        parsedCart.push({
                            ...matchedItem,
                            quantity: qty
                        });
                    }
                } else {
                    const matchedItem = foodItems.find(fi => fi.name.toLowerCase() === String(itemStr).trim().toLowerCase());
                    if (matchedItem) {
                        parsedCart.push({
                            ...matchedItem,
                            quantity: 1
                        });
                    }
                }
            });
        }
        setEditingCart(parsedCart);
        setEditingInstructions(activeTableOrder.instructions || '');
        setItemSearchQuery('');
        setIsEditingOrder(true);
    };

    // Cart modification handlers
    const handleIncreaseQty = (itemId) => {
        setEditingCart(prev => prev.map(item => 
            item.id === itemId ? { ...item, quantity: item.quantity + 1 } : item
        ));
    };

    const handleDecreaseQty = (itemId) => {
        setEditingCart(prev => prev.map(item => {
            if (item.id === itemId) {
                if (item.quantity > 1) {
                    return { ...item, quantity: item.quantity - 1 };
                }
            }
            return item;
        }));
    };

    const handleRemoveItem = (itemId) => {
        setEditingCart(prev => prev.filter(item => item.id !== itemId));
    };

    const handleAddItemToCart = (menuItem) => {
        setEditingCart(prev => {
            const exists = prev.find(item => item.id === menuItem.id);
            if (exists) {
                return prev.map(item => 
                    item.id === menuItem.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            } else {
                return [...prev, { ...menuItem, quantity: 1 }];
            }
        });
    };

    const handleCancelEdit = () => {
        setIsEditingOrder(false);
        setEditingCart([]);
        setEditingInstructions('');
        setItemSearchQuery('');
    };

    const handleSaveChanges = async () => {
        if (editingCart.length === 0) {
            alert("Order cannot be empty. Please add items or cancel editing.");
            return;
        }
        try {
            const formattedItems = editingCart.map(item => `${item.quantity} x ${item.name}`);
            const subTotal = editingCart.reduce((acc, item) => acc + item.price * item.quantity, 0);
            const gst = Math.round(subTotal * 0.05);
            const grandTotal = subTotal + gst;

            const updatedOrder = await ordersService.updateOrderDetails(activeTableOrder.id, {
                orderItems: formattedItems,
                subTotal: subTotal,
                taxAmount: gst,
                grandTotal: grandTotal,
                instructions: editingInstructions.trim()
            });

            setActiveTableOrder(updatedOrder);
            alert("✓ Active KOT Order updated successfully!");
            setIsEditingOrder(false);
        } catch (err) {
            console.error("Failed to update active order details", err);
            alert("Failed to save changes. Please try again.");
        }
    };

    // Toggle table status dynamically
    const handleStatusChange = async (id, currentStatus) => {
        let nextStatus = 'Free';
        if (currentStatus === 'Free') nextStatus = 'Occupied';
        else if (currentStatus === 'Occupied') nextStatus = 'Reserved';
        else nextStatus = 'Free';

        try {
            await tablesService.updateTableStatus(id, nextStatus);
            loadTables();
        } catch (err) {
            console.error("Failed to update table status", err);
        }
    };

    // Update dining table details (name, capacity, section)
    const handleUpdateTableSubmit = async (e) => {
        e.preventDefault();
        if (!editingTableFields.name.trim()) {
            alert('Please enter a valid table name.');
            return;
        }

        const isDuplicate = tables.some(
            t => t.id !== selectedTableDetails.id && 
            t.name.toLowerCase() === editingTableFields.name.trim().toLowerCase()
        );
        if (isDuplicate) {
            alert('A table with this name already exists!');
            return;
        }

        try {
            const updated = await tablesService.updateTable(selectedTableDetails.id, {
                name: editingTableFields.name.trim(),
                capacity: editingTableFields.capacity,
                section: editingTableFields.section,
                status: selectedTableDetails.status
            });
            alert(`✓ Table "${updated.name}" updated successfully!`);
            setIsEditingTableDetails(false);
            setIsTableModalOpen(false);
            setSelectedTableDetails(null);
            loadTables();
        } catch (err) {
            console.error("Failed to update table details", err);
            alert("Failed to update table. Please check backend connection.");
        }
    };

    // Delete dining table from system
    const handleDeleteTable = async (id) => {
        if (!confirm(`Are you sure you want to permanently delete this dining table? This action cannot be undone.`)) return;
        try {
            await tablesService.deleteTable(id);
            alert("✓ Dining table removed successfully!");
            setIsEditingTableDetails(false);
            setIsTableModalOpen(false);
            setSelectedTableDetails(null);
            loadTables();
        } catch (err) {
            console.error("Failed to delete dining table", err);
            alert("Failed to delete table. Please check backend connection.");
        }
    };

    // Add Table Form Submission
    const handleAddTableSubmit = async (e) => {
        e.preventDefault();
        if (!newTable.name.trim()) {
            alert('Please enter a valid table name.');
            return;
        }

        const isDuplicate = tables.some(t => t.name.toLowerCase() === newTable.name.trim().toLowerCase());
        if (isDuplicate) {
            alert('A table with this name already exists!');
            return;
        }

        setAddingTable(true);
        try {
            const added = await tablesService.addTable({
                name: newTable.name.trim(),
                capacity: parseInt(newTable.capacity) || 4,
                section: newTable.section,
                status: newTable.status
            });
            alert(`✓ Table "${added.name}" added successfully!`);
            setNewTable({ name: '', capacity: 4, section: 'Indoor', status: 'Free' });
            loadTables();
        } catch (err) {
            console.error("Failed to add new table", err);
            alert("Failed to create table. Please check backend connection.");
        } finally {
            setAddingTable(false);
        }
    };

    // Soft status styling with neon glowing highlights
    const getStatusStyles = (status) => {
        switch (status) {
            case 'Free':
                return 'bg-emerald-50/40 text-emerald-600 border-emerald-200 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/5';
            case 'Occupied':
                return 'bg-rose-50/40 text-rose-600 border-rose-200 hover:border-rose-400 hover:shadow-lg hover:shadow-rose-500/5';
            case 'Reserved':
                return 'bg-amber-50/40 text-amber-600 border-amber-200 hover:border-amber-400 hover:shadow-lg hover:shadow-amber-500/5';
            default:
                return 'bg-slate-50 text-slate-500 border-slate-200';
        }
    };

    const getStatusDot = (status) => {
        switch (status) {
            case 'Free':
                return <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"></span>;
            case 'Occupied':
                return <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse"></span>;
            case 'Reserved':
                return <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_#f97316] animate-pulse"></span>;
            default:
                return <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>;
        }
    };

    const handleGenerateQR = () => {
        setQrValue(selectedTable);
    };

    const handleDownloadAllQRs = async () => {
        if (tables.length === 0) {
            alert("No tables available to download QR codes.");
            return;
        }

        setIsDownloadingAll(true);
        let successCount = 0;

        try {
            for (let i = 0; i < tables.length; i++) {
                const t = tables[i];
                setDownloadProgress(`Downloading ${i + 1}/${tables.length} (${t.name})...`);

                const url = qrMode === 'view'
                    ? `${window.location.origin}/customer-menu?table=${encodeURIComponent(t.name)}&mode=view`
                    : `${window.location.origin}/customer-menu?table=${encodeURIComponent(t.name)}`;
                
                const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&color=c5a059&bgcolor=151515&data=${encodeURIComponent(url)}`;
                
                const response = await fetch(qrImageUrl);
                if (!response.ok) throw new Error(`Failed to fetch QR code for ${t.name}`);
                
                const blob = await response.blob();
                const blobUrl = window.URL.createObjectURL(blob);
                
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = `${t.name}_QR.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(blobUrl);
                
                successCount++;
                // Small delay to prevent browser download throttling
                await new Promise(resolve => setTimeout(resolve, 300));
            }
            alert(`✓ Downloaded ${successCount} of ${tables.length} QR codes successfully!`);
        } catch (err) {
            console.error("Error downloading QR codes", err);
            alert(`Error during download: ${err.message}`);
        } finally {
            setIsDownloadingAll(false);
            setDownloadProgress('');
        }
    };

    const qrUrl = qrMode === 'view'
        ? `${window.location.origin}/customer-menu?table=${encodeURIComponent(qrValue)}&mode=view`
        : `${window.location.origin}/customer-menu?table=${encodeURIComponent(qrValue)}`;

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

            {/* Page Heading & Header */}
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">Table Management</h2>
            </div>

            {/* Main Content Card Wrapper */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col p-6">

                {/* === TABS NAVIGATION === */}
                <div className="flex border-b border-gray-100 mb-6 select-none">
                    {['Table Layout', 'QR Code'].map((tab) => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`pb-3 px-6 text-sm font-extrabold tracking-wide transition-all border-b-2 -mb-[2px] ${activeTab === tab
                                    ? 'border-[#f97316] text-[#f97316]'
                                    : 'border-transparent text-gray-400 hover:text-gray-600'
                                }`}
                        >
                            {tab === 'Table Layout' ? '📊 Tables Layout & Creator' : '🔍 QR Code Generator'}
                        </button>
                    ))}
                </div>

                {/* === DYNAMIC TAB CONTENT === */}
                {activeTab === 'Table Layout' ? (
                    <div className="flex flex-col lg:flex-row gap-8 items-start flex-1 overflow-hidden">
                        
                        {/* ── LEFT COLUMN: ADD TABLE FORM ── */}
                        <div className="w-full lg:w-80 bg-slate-50 border border-slate-100 rounded-2xl p-5 shadow-inner flex-shrink-0 relative overflow-hidden select-none">
                            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-[#f97316]" />
                            
                            <h3 className="text-sm font-black text-slate-800 tracking-wide mb-1">Add New Dining Table</h3>
                            <p className="text-[10px] text-slate-400 font-semibold mb-4 uppercase tracking-wider">Dynamic additions to layout</p>

                            <form onSubmit={handleAddTableSubmit} className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                        Table Name / Number
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Table 10"
                                        value={newTable.name}
                                        onChange={e => setNewTable({...newTable, name: e.target.value})}
                                        className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                            Capacity (Seats)
                                        </label>
                                        <select
                                            value={newTable.capacity}
                                            onChange={e => setNewTable({...newTable, capacity: parseInt(e.target.value)})}
                                            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                        >
                                            {[2, 4, 6, 8, 10].map(c => (
                                                <option key={c} value={c}>{c} Pax</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                            Section Area
                                        </label>
                                        <select
                                            value={newTable.section}
                                            onChange={e => setNewTable({...newTable, section: e.target.value})}
                                            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                        >
                                            {['Indoor', 'Outdoor', 'Rooftop', 'Bar Section'].map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={addingTable}
                                    className="w-full py-3 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/20 active:scale-95 uppercase tracking-wider cursor-pointer"
                                >
                                    {addingTable ? '⏳ Creating...' : '➕ Create Table'}
                                </button>
                            </form>
                        </div>

                        {/* ── RIGHT COLUMN: INTERACTIVE TABLES GRID ── */}
                        <div className="flex-1 overflow-y-auto max-h-[calc(100vh-280px)] pr-1 w-full">
                            {loading ? (
                                <div className="text-center py-12 text-gray-400 font-bold animate-pulse">Loading tables layout...</div>
                            ) : tables.length === 0 ? (
                                <div className="bg-slate-50 rounded-2xl border border-slate-100 p-12 text-center text-slate-400 font-bold select-none">
                                    <span className="text-3xl block mb-2">🍽️</span>
                                    No tables registered. Add one on the left.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                                    {tables.map((table) => (
                                        <div
                                            key={table.id}
                                            onClick={() => handleTableClick(table)}
                                            title="Click to view active KOT order or change status"
                                            className={`p-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition-all duration-300 text-center select-none cursor-pointer transform hover:-translate-y-1 ${getStatusStyles(
                                                table.status
                                            )}`}
                                        >
                                            <span className="text-lg font-black tracking-wide text-slate-800">{table.name}</span>
                                            
                                            <div className="flex gap-2 items-center justify-center mt-1">
                                                <span className="text-[10px] font-extrabold text-slate-400 bg-slate-100 border border-slate-200/50 px-2 py-0.5 rounded-md uppercase">
                                                    👤 {table.capacity} Pax
                                                </span>
                                                <span className="text-[10px] font-extrabold text-slate-400 bg-slate-100 border border-slate-200/50 px-2 py-0.5 rounded-md uppercase">
                                                    📍 {table.section}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 mt-2 bg-white/80 px-3 py-1 rounded-full border border-slate-100 shadow-sm">
                                                {getStatusDot(table.status)}
                                                <span className="text-xs font-bold uppercase tracking-wider">{table.status}</span>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-400 mt-2 hover:underline">(Click to View Details)</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                    </div>
                ) : (
                    /* QR Code Tab - Live QR Generator (Table Wise) */
                    <div className="space-y-6 flex-1 flex flex-col items-center justify-center py-6">
                        <div className="bg-white rounded-3xl border border-gray-100 p-8 w-full max-w-4xl shadow-xl shadow-slate-100 flex flex-col md:flex-row items-center md:items-stretch gap-8 relative overflow-hidden transition-all duration-300">
                            
                            {/* Decorative Amber glow */}
                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 to-[#f97316]"></div>

                            {/* ── LEFT COLUMN: OPTIONS & ACTIONS ── */}
                            <div className="flex-1 flex flex-col justify-between space-y-6 py-2 select-none text-left">
                                <div className="space-y-2">
                                    <span className="text-[10px] font-black uppercase text-[#f97316] tracking-widest bg-orange-50 border border-orange-100 px-3 py-1 rounded-full inline-block">
                                        {qrMode === 'view' ? 'View-Only Digital Menu' : 'Scan-To-Order'}
                                    </span>
                                    <h4 className="text-xl font-black text-slate-800 tracking-wide">Table-Wise QR Generator</h4>
                                    <p className="text-xs text-slate-400 font-semibold leading-relaxed">
                                        Select a table and choose the QR code type. You can generate a scan-to-order QR code that allows diners to order directly, or a view-only digital menu QR code that hides cart and checkout actions.
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">
                                                Select Table
                                            </label>
                                            <select
                                                value={selectedTable}
                                                onChange={(e) => setSelectedTable(e.target.value)}
                                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] cursor-pointer"
                                            >
                                                {tables.map((t) => (
                                                    <option key={t.id} value={t.name}>
                                                        {t.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">
                                                QR Code Mode
                                            </label>
                                            <div className="flex bg-slate-50 border border-slate-100 p-1 rounded-xl shadow-sm">
                                                <button
                                                    type="button"
                                                    onClick={() => setQrMode('order')}
                                                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                                        qrMode === 'order'
                                                            ? 'bg-[#f97316] text-white shadow-sm'
                                                            : 'text-gray-500 hover:text-gray-800'
                                                    }`}
                                                >
                                                    ⚡ Order
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setQrMode('view')}
                                                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                                        qrMode === 'view'
                                                            ? 'bg-[#f97316] text-white shadow-sm'
                                                            : 'text-gray-500 hover:text-gray-800'
                                                    }`}
                                                >
                                                    📖 Menu
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleGenerateQR}
                                        className="w-full py-3.5 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black rounded-2xl shadow-lg shadow-orange-500/20 transition-all active:scale-95 uppercase tracking-wider cursor-pointer text-center"
                                    >
                                        ⚡ Generate Table QR Code
                                    </button>

                                    {/* Nice action buttons */}
                                    <div className="flex gap-3 pt-2">
                                        <button
                                            onClick={() => window.open(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&color=c5a059&bgcolor=151515&data=${encodeURIComponent(qrUrl)}`, '_blank')}
                                            className="flex-1 py-3 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black rounded-xl uppercase tracking-wider transition-all select-none cursor-pointer shadow-sm text-center"
                                        >
                                            📥 Open QR Code
                                        </button>
                                        <button
                                            onClick={() => window.open(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&color=c5a059&bgcolor=151515&data=${encodeURIComponent(qrUrl)}`, '_blank')}
                                            className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black rounded-xl uppercase tracking-wider transition-all select-none cursor-pointer border border-slate-200 shadow-sm text-center"
                                        >
                                            🖨️ Print Ticket
                                        </button>
                                    </div>

                                    {/* Download All QR Codes */}
                                    <button
                                        type="button"
                                        onClick={handleDownloadAllQRs}
                                        disabled={isDownloadingAll || tables.length === 0}
                                        className={`w-full mt-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-md transition-all active:scale-95 uppercase tracking-wider cursor-pointer text-center flex items-center justify-center gap-2 disabled:opacity-50 select-none`}
                                    >
                                        {isDownloadingAll ? (
                                            <>
                                                <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full"></span>
                                                {downloadProgress}
                                            </>
                                        ) : (
                                            <>📥 Download All ({tables.length}) QR Codes</>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Divider line for desktop */}
                            <div className="hidden md:block w-px bg-slate-100 self-stretch my-2" />

                            {/* ── RIGHT COLUMN: GENERATED QR DISPLAY ── */}
                            <div className="w-full md:w-80 bg-slate-50 border border-slate-100 rounded-2xl p-6 flex flex-col items-center justify-center gap-4 shadow-inner flex-shrink-0 select-none">
                                <div className="w-56 h-56 bg-[#151515] flex items-center justify-center overflow-hidden rounded-2xl border-2 border-[#c5a059] shadow-lg shadow-black/20 p-4 relative group">
                                    {/* Live QR Code image via dynamic text parameters */}
                                    <img
                                        src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&color=c5a059&bgcolor=151515&data=${encodeURIComponent(qrUrl)}`}
                                        alt="Table QR Code"
                                        className="w-48 h-48 object-contain transition-transform duration-300 group-hover:scale-105"
                                    />
                                </div>
                                
                                <div className="text-center space-y-1.5">
                                    <span className="text-sm font-black text-slate-800 uppercase tracking-wide block">
                                        🪑 {qrValue} Menu Link
                                    </span>
                                    <span className="text-[10px] font-extrabold text-[#f97316] bg-orange-50 border border-orange-100 px-3.5 py-1 rounded-full uppercase tracking-wider inline-block">
                                        {qrMode === 'view' ? 'Scan to View Menu Only' : 'Scan to Place Order'}
                                    </span>
                                </div>
                            </div>

                        </div>
                    </div>
                )}

            </div>

            {/* === TABLE DETAILS & ACTIVE ORDER MODAL === */}
            {isTableModalOpen && selectedTableDetails && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className={`bg-white rounded-3xl p-8 w-full shadow-2xl space-y-6 animate-fade-in text-left relative overflow-hidden transition-all duration-300 ${isEditingOrder ? 'max-w-xl' : 'max-w-md'}`}>
                        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 to-[#f97316]" />

                        {isEditingTableDetails ? (
                            <form onSubmit={handleUpdateTableSubmit} className="space-y-4">
                                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                    <h3 className="text-sm font-black text-slate-800">Edit Table Configuration</h3>
                                    <button 
                                        type="button" 
                                        onClick={() => setIsEditingTableDetails(false)}
                                        className="text-xs font-bold text-slate-400 hover:text-slate-600 uppercase"
                                    >
                                        Cancel
                                    </button>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                            Table Name
                                        </label>
                                        <input
                                            type="text"
                                            value={editingTableFields.name}
                                            onChange={e => setEditingTableFields({...editingTableFields, name: e.target.value})}
                                            className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                                Capacity (Seats)
                                            </label>
                                            <select
                                                value={editingTableFields.capacity}
                                                onChange={e => setEditingTableFields({...editingTableFields, capacity: parseInt(e.target.value)})}
                                                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                            >
                                                {[2, 4, 6, 8, 10].map(c => (
                                                    <option key={c} value={c}>{c} Pax</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                                Section Area
                                            </label>
                                            <select
                                                value={editingTableFields.section}
                                                onChange={e => setEditingTableFields({...editingTableFields, section: e.target.value})}
                                                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                            >
                                                {['Indoor', 'Outdoor', 'Rooftop', 'Bar Section'].map(s => (
                                                    <option key={s} value={s}>{s}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2.5 pt-4 border-t border-slate-100 mt-4">
                                    <button
                                        type="submit"
                                        className="w-full py-3 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/20 active:scale-95 uppercase tracking-wider text-center cursor-pointer"
                                    >
                                        💾 Save Configuration
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteTable(selectedTableDetails.id)}
                                        className="w-full py-3 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-black rounded-xl transition-all active:scale-95 uppercase tracking-wider text-center cursor-pointer"
                                    >
                                        🗑️ Delete Dining Table
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-black text-gray-800 flex items-center gap-2">
                                            🪑 {selectedTableDetails.name}
                                        </h3>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                            Section: {selectedTableDetails.section} | Capacity: {selectedTableDetails.capacity} Seats
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setIsTableModalOpen(false);
                                            setSelectedTableDetails(null);
                                            setActiveTableOrder(null);
                                            setIsEditingOrder(false);
                                            setIsEditingTableDetails(false);
                                        }}
                                        className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 hover:bg-slate-100 text-slate-400 hover:text-slate-600 font-bold flex items-center justify-center text-xs cursor-pointer"
                                    >
                                        ✕
                                    </button>
                                </div>

                                {/* Status Badge & manual Toggle */}
                                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="space-y-0.5">
                                            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">CURRENT STATUS</span>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                {getStatusDot(selectedTableDetails.status)}
                                                <span className="text-xs font-black uppercase text-slate-700 tracking-wider">{selectedTableDetails.status}</span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={async () => {
                                                await handleStatusChange(selectedTableDetails.id, selectedTableDetails.status);
                                                let nextStatus = 'Free';
                                                if (selectedTableDetails.status === 'Free') nextStatus = 'Occupied';
                                                else if (selectedTableDetails.status === 'Occupied') nextStatus = 'Reserved';
                                                setSelectedTableDetails(prev => ({ ...prev, status: nextStatus }));
                                            }}
                                            className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-[10px] font-black text-slate-700 rounded-xl transition-colors cursor-pointer"
                                        >
                                            🔄 Toggle Status
                                        </button>
                                    </div>
                                    
                                    {/* Table Configuration Actions */}
                                    <div className="flex gap-2.5 border-t border-slate-200/50 pt-3 flex-row justify-end select-none">
                                        <button
                                            onClick={() => {
                                                setEditingTableFields({
                                                    name: selectedTableDetails.name,
                                                    capacity: selectedTableDetails.capacity,
                                                    section: selectedTableDetails.section,
                                                    status: selectedTableDetails.status
                                                });
                                                setIsEditingTableDetails(true);
                                            }}
                                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[10px] font-black text-slate-600 rounded-xl transition-colors cursor-pointer animate-pulse"
                                        >
                                            ✏️ Edit Table Info
                                        </button>
                                        <button
                                            onClick={() => handleDeleteTable(selectedTableDetails.id)}
                                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-[10px] font-black text-rose-600 rounded-xl transition-colors cursor-pointer"
                                        >
                                            🗑️ Delete Table
                                        </button>
                                    </div>
                                </div>

                        {/* Active KOT Order Details Section */}
                        {activeTableOrder ? (
                            isEditingOrder ? (
                                <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-5 space-y-5">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                                        <div>
                                            <span className="text-[10px] font-black text-[#f97316] uppercase tracking-wider">EDITING ORDER ITEMS</span>
                                            <h4 className="text-xs font-black text-slate-800 mt-0.5">{activeTableOrder.orderNumber || `#${activeTableOrder.id}`}</h4>
                                        </div>
                                        <button
                                            onClick={handleCancelEdit}
                                            className="text-xs font-bold text-slate-400 hover:text-slate-600 uppercase"
                                        >
                                            Cancel
                                        </button>
                                    </div>

                                    {/* 1. CURRENT ITEMS LIST WITH QUANTITY ADJUSTERS */}
                                    <div className="space-y-3.5 max-h-48 overflow-y-auto pr-1">
                                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">ORDERED ITEMS</span>
                                        {editingCart.length === 0 ? (
                                            <p className="text-xs text-slate-400 italic">No items in the order. Please add dishes below.</p>
                                        ) : (
                                            <div className="space-y-2">
                                                {editingCart.map((item) => (
                                                    <div key={item.id} className="flex items-center justify-between bg-white border border-slate-100 p-2.5 rounded-xl shadow-sm">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-bold text-slate-800">{item.name}</span>
                                                            <span className="text-[10px] text-slate-400 font-semibold">₹{item.price} each</span>
                                                        </div>
                                                        
                                                        <div className="flex items-center gap-3">
                                                            {/* Quantity Controls */}
                                                            <div className="flex items-center bg-slate-50 border border-slate-200/50 rounded-lg p-0.5">
                                                                <button
                                                                    onClick={() => handleDecreaseQty(item.id)}
                                                                    className="w-6 h-6 flex items-center justify-center text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-md transition-colors"
                                                                >
                                                                    -
                                                                </button>
                                                                <span className="w-6 text-center text-xs font-black text-slate-800">{item.quantity}</span>
                                                                <button
                                                                    onClick={() => handleIncreaseQty(item.id)}
                                                                    className="w-6 h-6 flex items-center justify-center text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-md transition-colors"
                                                                >
                                                                    +
                                                                </button>
                                                            </div>
                                                            
                                                            {/* Trash Delete Button */}
                                                            <button
                                                                    onClick={() => handleRemoveItem(item.id)}
                                                                    className="p-1.5 hover:bg-rose-50 text-rose-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                                                    title="Remove item"
                                                            >
                                                                🗑️
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* 2. SEARCH & ADD NEW DISHES */}
                                    <div className="space-y-2.5 border-t border-slate-200/60 pt-3.5">
                                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">ADD MORE ITEMS</span>
                                        <input
                                            type="text"
                                            placeholder="Search dish name to add..."
                                            value={itemSearchQuery}
                                            onChange={(e) => setItemSearchQuery(e.target.value)}
                                            className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#f97316]/10 focus:border-[#f97316]"
                                        />
                                        {itemSearchQuery.trim() !== '' && (
                                            <div className="bg-white border border-slate-100 rounded-xl max-h-32 overflow-y-auto divide-y divide-slate-50 shadow-inner p-1">
                                                {foodItems.filter(item => item.name.toLowerCase().includes(itemSearchQuery.toLowerCase())).slice(0, 5).map(item => (
                                                    <div
                                                        key={item.id}
                                                        onClick={() => {
                                                            handleAddItemToCart(item);
                                                            setItemSearchQuery('');
                                                        }}
                                                        className="flex justify-between items-center px-3 py-2 text-xs hover:bg-orange-50/50 rounded-lg cursor-pointer transition-colors"
                                                    >
                                                        <span className="font-bold text-slate-700">{item.name} {item.isVeg ? '🟢' : '🔴'}</span>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-slate-400 font-extrabold">₹{item.price}</span>
                                                            <span className="text-[#f97316] font-black hover:underline">+ Add</span>
                                                        </div>
                                                    </div>
                                                ))}
                                                {foodItems.filter(item => item.name.toLowerCase().includes(itemSearchQuery.toLowerCase())).length === 0 && (
                                                    <p className="text-[11px] text-slate-400 p-2 text-center font-medium">No dishes match search.</p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. COOKING INSTRUCTIONS */}
                                    <div className="space-y-1.5 border-t border-slate-200/60 pt-3.5">
                                        <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                                            Cooking Instructions / Notes
                                        </label>
                                        <textarea
                                            rows="1"
                                            placeholder="e.g. Extra spicy, no onions..."
                                            value={editingInstructions}
                                            onChange={(e) => setEditingInstructions(e.target.value)}
                                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#f97316]/10 focus:border-[#f97316] resize-none"
                                        />
                                    </div>

                                    {/* 4. REAL-TIME TOTALS SUMMARY */}
                                    <div className="bg-white border border-slate-100 rounded-xl p-3 text-xs space-y-1.5 shadow-sm">
                                        {(() => {
                                            const subTotal = editingCart.reduce((acc, item) => acc + item.price * item.quantity, 0);
                                            const gst = Math.round(subTotal * 0.05);
                                            const grandTotal = subTotal + gst;
                                            return (
                                                <>
                                                    <div className="flex justify-between font-bold text-slate-500">
                                                        <span>Subtotal:</span>
                                                        <span>₹{subTotal}</span>
                                                    </div>
                                                    <div className="flex justify-between font-bold text-slate-500 border-b border-slate-50 pb-1.5">
                                                        <span>GST (5%):</span>
                                                        <span>₹{gst}</span>
                                                    </div>
                                                    <div className="flex justify-between font-black text-slate-800 text-sm pt-1">
                                                        <span>Grand Total:</span>
                                                        <span className="text-[#f97316]">₹{grandTotal}</span>
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </div>

                                    {/* Save/Cancel Action Buttons */}
                                    <div className="flex gap-3 pt-2">
                                        <button
                                            onClick={handleCancelEdit}
                                            className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black rounded-xl uppercase tracking-wider transition-all select-none cursor-pointer text-center"
                                        >
                                            ✕ Discard
                                        </button>
                                        <button
                                            onClick={handleSaveChanges}
                                            className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-black rounded-xl uppercase tracking-wider transition-all select-none cursor-pointer text-center shadow-md shadow-emerald-500/10"
                                        >
                                            💾 Save Changes
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-orange-50/50 border border-orange-100 rounded-2xl p-5 space-y-4">
                                    <div className="flex items-center justify-between border-b border-orange-100/50 pb-2.5">
                                        <div>
                                            <span className="text-[10px] font-black text-orange-600 uppercase tracking-wider">LIVE ACTIVE KOT</span>
                                            <h4 className="text-xs font-black text-slate-800 mt-0.5">{activeTableOrder.orderNumber || `#${activeTableOrder.id}`}</h4>
                                        </div>
                                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold border bg-orange-50 text-[#f97316] border-orange-200 uppercase tracking-wider">
                                            {activeTableOrder.status}
                                        </span>
                                    </div>

                                    <div className="space-y-1 text-xs">
                                        <p className="font-bold text-slate-500">Customer: <span className="text-slate-800 font-extrabold">{activeTableOrder.customer}</span></p>
                                        <p className="font-bold text-slate-500">Placed: <span className="text-slate-400 font-bold">{activeTableOrder.time}</span></p>
                                    </div>

                                    <div className="space-y-1.5 text-xs text-slate-700">
                                        <p className="font-extrabold text-slate-800 mb-1">Ordered Dishes:</p>
                                        <ul className="space-y-1 text-[11px] font-bold list-disc pl-4 text-slate-600">
                                            {activeTableOrder.items.map((item, idx) => (
                                                <li key={idx}>{item}</li>
                                            ))}
                                        </ul>
                                    </div>

                                    {activeTableOrder.instructions && (
                                        <p className="text-[10px] font-bold text-orange-700 bg-white/70 border border-orange-100/50 p-2.5 rounded-xl leading-relaxed">
                                            💬 Note: {activeTableOrder.instructions}
                                        </p>
                                    )}

                                    {/* Action Buttons split: Edit Inline and Edit & Bill in POS */}
                                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                                        <button
                                            onClick={startEditingOrder}
                                            className="flex-1 py-3 bg-white border border-[#f97316] hover:bg-orange-50 text-[#f97316] text-xs font-black rounded-xl transition-all shadow-sm active:scale-95 uppercase tracking-wider cursor-pointer text-center"
                                        >
                                            ✏️ Edit Items Inline
                                        </button>
                                        <button
                                            onClick={() => {
                                                setIsTableModalOpen(false);
                                                navigate('/pos-billing', { state: { orderToBill: activeTableOrder } });
                                            }}
                                            className="flex-1 py-3 bg-gradient-to-r from-orange-500 to-[#f97316] hover:from-orange-600 hover:to-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-orange-500/20 active:scale-95 uppercase tracking-wider cursor-pointer text-center"
                                        >
                                            🧾 Bill POS
                                        </button>
                                    </div>
                                </div>
                            )
                        ) : (
                            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 text-center space-y-4">
                                <p className="text-xs text-slate-400 font-semibold">No active kitchen orders are running on this table currently.</p>
                                <button
                                    onClick={() => {
                                        setIsTableModalOpen(false);
                                        navigate('/pos-billing', { state: { orderToBill: { table: selectedTableDetails.name, items: [], customer: 'Walk-in' } } });
                                    }}
                                    className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-[#1b62f3] hover:from-blue-600 hover:to-blue-700 text-white text-xs font-black rounded-xl transition-all shadow-md shadow-blue-500/10 active:scale-95 uppercase tracking-wider cursor-pointer text-center"
                                >
                                    🍽️ Place New Order (POS)
                                </button>
                            </div>
                        )}
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}