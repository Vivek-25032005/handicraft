import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { menuService, ordersService, categoriesService, settingsService } from '../services/api';

export default function CustomerMenu() {
    const [searchParams] = useSearchParams();
    const isReadOnly = searchParams.get('mode') === 'view' || searchParams.get('readonly') === 'true';
    const tableParam = searchParams.get('table') || (isReadOnly ? null : 'Table 1');

    // Menu and cart states
    const [menuItems, setMenuItems] = useState([]);
    const [categories, setCategories] = useState(['All', 'Pizza', 'Burger', 'Pasta', 'Drinks', 'Desserts', 'Snacks']);
    const [restaurantName, setRestaurantName] = useState('The Food Therapy');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [onlyVeg, setOnlyVeg] = useState(false);
    const [cart, setCart] = useState([]);
    const [customerName, setCustomerName] = useState('Guest');
    const [instructions, setInstructions] = useState('');
    const [loading, setLoading] = useState(true);

    // Dynamic UI states
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const [orderSuccess, setOrderSuccess] = useState(null); // stores order details when placed

    // Active order running state
    const [activeOrder, setActiveOrder] = useState(null);

    useEffect(() => {
        async function loadMenuAndActiveOrder() {
            try {
                const items = await menuService.getMenuItems();
                const availableItems = items.filter(item => item.status === 'Available');
                setMenuItems(availableItems);

                // Fetch dynamic categories
                const catList = await categoriesService.getCategories();
                if (catList && catList.length > 0) {
                    setCategories(['All', ...catList.map(c => c.name)]);
                }

                // Fetch settings for restaurant name
                const settingsData = await settingsService.getSettings();
                if (settingsData && settingsData.restaurantName) {
                    setRestaurantName(settingsData.restaurantName);
                }

                if (!isReadOnly && tableParam) {
                    const allOrders = await ordersService.getOrders();
                    const runningOrder = allOrders.find(
                        o => o.table && o.table.toLowerCase() === tableParam.toLowerCase() &&
                        (o.status === 'Pending' || o.status === 'Preparing')
                    );

                    if (runningOrder) {
                        setActiveOrder(runningOrder);
                        
                        const parsedCart = [];
                        if (Array.isArray(runningOrder.items)) {
                            runningOrder.items.forEach(itemStr => {
                                const match = String(itemStr).match(/^(\d+)\s*x\s*(.*)$/);
                                if (match) {
                                    const qty = parseInt(match[1]) || 1;
                                    const itemName = match[2].trim();
                                    const matchedItem = availableItems.find(fi => fi.name.toLowerCase() === itemName.toLowerCase());
                                    if (matchedItem) {
                                        parsedCart.push({
                                            ...matchedItem,
                                            quantity: qty,
                                            isPreExisting: true,
                                            preExistingQty: qty
                                        });
                                    }
                                } else {
                                    const matchedItem = availableItems.find(fi => fi.name.toLowerCase() === String(itemStr).trim().toLowerCase());
                                    if (matchedItem) {
                                        parsedCart.push({
                                            ...matchedItem,
                                            quantity: 1,
                                            isPreExisting: true,
                                            preExistingQty: 1
                                        });
                                    }
                                }
                            });
                        }
                        setCart(parsedCart);
                        setCustomerName(runningOrder.customer || 'Guest');
                        setInstructions(runningOrder.instructions || '');
                    }
                }
            } catch (err) {
                console.error("Failed to load customer menu or active orders", err);
            } finally {
                setLoading(false);
            }
        }
        loadMenuAndActiveOrder();
    }, [tableParam, isReadOnly]);

    // Cart Management functions
    const addToCart = (item) => {
        const existingIndex = cart.findIndex((cartItem) => cartItem.id === item.id);
        if (existingIndex > -1) {
            const newCart = [...cart];
            newCart[existingIndex].quantity += 1;
            setCart(newCart);
        } else {
            setCart([...cart, { ...item, quantity: 1 }]);
        }
        showToast(`✓ Added ${item.name} to cart!`);
    };

    const updateQuantity = (itemId, change) => {
        const existingIndex = cart.findIndex((cartItem) => cartItem.id === itemId);
        if (existingIndex > -1) {
            const item = cart[existingIndex];
            if (activeOrder && activeOrder.status === 'Preparing' && item.isPreExisting) {
                if (change < 0 && item.quantity <= item.preExistingQty) {
                    showToast(`🔒 Accepted KOT: Pre-ordered ${item.name} quantity is locked.`);
                    return;
                }
            }

            const newCart = [...cart];
            const newQuantity = newCart[existingIndex].quantity + change;
            if (newQuantity <= 0) {
                newCart.splice(existingIndex, 1);
            } else {
                newCart[existingIndex].quantity = newQuantity;
            }
            setCart(newCart);
        }
    };

    const showToast = (message) => {
        setToastMessage(message);
        setTimeout(() => setToastMessage(''), 2000);
    };

    // Calculation Logic
    const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const gst = Math.round(subtotal * 0.05); // 5% GST
    const grandTotal = subtotal + gst;

    // Filters (Category + Search + Veg Toggle)
    const filteredItems = menuItems.filter((item) => {
        const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesVeg = !onlyVeg || item.isVeg;
        return matchesCategory && matchesSearch && matchesVeg;
    });

    const handlePlaceOrder = async () => {
        if (cart.length === 0) {
            alert('Your cart is empty! Add items to place an order.');
            return;
        }

        try {
            const finalCustomerName = customerName.trim() || 'Guest';
            const formattedItems = cart.map(item => `${item.quantity} x ${item.name}`);
            const orderData = {
                table: tableParam,
                customer: finalCustomerName,
                amount: subtotal, // subtotal as raw amount, backend adds tax
                items: formattedItems,
                instructions: instructions.trim(),
                takenBy: 'Scan-To-Order'
            };

            let finalOrder = null;

            if (activeOrder) {
                // Update existing KOT order
                finalOrder = await ordersService.updateOrderDetails(activeOrder.id, {
                    table: tableParam,
                    orderItems: formattedItems,
                    subTotal: subtotal,
                    taxAmount: gst,
                    grandTotal: grandTotal,
                    instructions: instructions.trim(),
                    customerName: finalCustomerName
                });
            } else {
                // Place brand new KOT order
                finalOrder = await ordersService.placeOrder(orderData);
            }

            setOrderSuccess(finalOrder);
            setCart([]);
            setCustomerName('Guest');
            setInstructions('');
            setIsCartOpen(false);
            setActiveOrder(null);
        } catch (err) {
            console.error(err);
            alert('Failed to send order to the kitchen. Please check network connection.');
        }
    };

    if (orderSuccess) {
        return (
            <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 select-none">
                <div className="w-full max-w-md bg-[#1e293b] rounded-3xl border border-slate-700/50 p-8 shadow-2xl flex flex-col items-center text-center space-y-6 animate-fade-in relative overflow-hidden">
                    {/* Amber ambient background glow */}
                    <div className="absolute top-[-50px] left-1/2 -translate-x-1/2 w-48 h-48 bg-[#f97316] rounded-full blur-[80px] opacity-25"></div>

                    {/* Success Pulse Ring */}
                    <div className="relative w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center border-2 border-emerald-500 animate-pulse">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" className="w-10 h-10 text-emerald-400">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                        </svg>
                    </div>

                    <div>
                        <span className="text-[10px] font-black uppercase bg-[#f97316]/20 text-[#f97316] px-3.5 py-1 rounded-full tracking-wider border border-[#f97316]/30">ORDER RECEIVED</span>
                        <h2 className="text-2xl font-black mt-3.5 tracking-wide text-slate-100">KOT Sent to Kitchen!</h2>
                        <p className="text-xs text-slate-400 font-semibold mt-1">Our chefs are starting to prepare your hot meal.</p>
                    </div>

                    {/* Receipt Details Card */}
                    <div className="w-full bg-[#0f172a]/50 rounded-2xl p-5 border border-slate-700/30 text-left space-y-4 relative">
                        <div className="flex items-center justify-between border-b border-slate-700/40 pb-3">
                            <div>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">ORDER TICKET</p>
                                <p className="text-sm font-black text-slate-200 mt-0.5">{orderSuccess.orderNumber || `#${orderSuccess.id}`}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">TABLE NAME</p>
                                <p className="text-sm font-black text-[#f97316] mt-0.5 uppercase tracking-wide">{orderSuccess.table}</p>
                            </div>
                        </div>

                        {/* Items listed */}
                        <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
                            {orderSuccess.items.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs font-bold text-slate-300">
                                    <span className="truncate max-w-[200px]">{item}</span>
                                    <span className="text-[#f97316]">✓ Readying</span>
                                </div>
                            ))}
                        </div>

                        {orderSuccess.instructions && (
                            <div className="bg-[#f97316]/5 border border-[#f97316]/20 rounded-xl p-3 text-[10px] font-bold text-[#f97316] leading-relaxed">
                                💬 Chef Note: {orderSuccess.instructions}
                            </div>
                        )}

                        <div className="flex items-center justify-between border-t border-slate-700/40 pt-3 text-xs font-black text-slate-200">
                            <span>Grand Total (incl. GST)</span>
                            <span className="text-base text-[#f97316]">₹{orderSuccess.grandTotal}</span>
                        </div>
                    </div>

                    <button
                        onClick={() => setOrderSuccess(null)}
                        className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-[#f97316] hover:from-orange-600 hover:to-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-lg shadow-orange-500/20 active:scale-95 uppercase tracking-wider cursor-pointer"
                    >
                        Order More Items
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col relative font-sans select-none pb-20">
            {/* Ambient amber top accent header */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-4 sticky top-0 z-40 shadow-md">
                <div className="max-w-2xl mx-auto flex items-center justify-between">
                    <div>
                        <span className="text-[10px] font-black uppercase text-[#f97316] tracking-widest bg-[#f97316]/10 px-2 py-0.5 rounded border border-[#f97316]/20">
                            {isReadOnly ? '📖 DIGITAL MENU' : 'DINE-IN ORDER'}
                        </span>
                        <h1 className="text-base font-black tracking-wide mt-1 text-slate-100 flex items-center gap-1.5">
                            {restaurantName} Menu
                        </h1>
                    </div>
                    {tableParam && (
                        <div className="flex flex-col items-end">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">YOUR TABLE</span>
                            <span className="text-sm font-black text-[#f97316] uppercase tracking-wide bg-slate-800 border border-slate-700 px-3 py-1 rounded-xl shadow-sm mt-0.5">
                                🪑 {tableParam}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Menu Body wrapper */}
            <div className="max-w-2xl w-full mx-auto p-4 flex-1 flex flex-col space-y-4">

                {/* Active running order alert indicator banner */}
                {!isReadOnly && activeOrder && (
                    <div className={`p-4 rounded-2xl border flex items-start gap-3 shadow-sm select-none ${
                        activeOrder.status === 'Preparing' 
                            ? 'bg-rose-50 border-rose-100 text-rose-800 animate-pulse' 
                            : 'bg-orange-50 border-orange-100 text-orange-800'
                    }`}>
                        <span className="text-lg">📋</span>
                        <div className="space-y-0.5 text-left">
                            <h4 className="text-xs font-black uppercase tracking-wide">
                                Active Order Running ({activeOrder.orderNumber || `#${activeOrder.id}`})
                            </h4>
                            <p className="text-[11px] font-semibold opacity-90 leading-relaxed">
                                {activeOrder.status === 'Preparing' 
                                    ? '🍳 Your order is accepted and being prepared by our chefs! You can only add more items to this order.' 
                                    : '⏳ Your order is pending in the kitchen. You can freely edit quantities, delete items, or add new items!'}
                            </p>
                        </div>
                    </div>
                )}

                {/* 1. SEARCH BAR & VEG ONLY TOGGLE */}
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex flex-col sm:flex-row gap-4 items-center">
                    <div className="relative w-full flex-1">
                        <input
                            type="text"
                            placeholder="Search dishes..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full !pl-12 pr-4 py-2.5 bg-slate-50 rounded-xl border border-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] font-medium"
                        />
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.603 10.601Z" />
                        </svg>
                    </div>

                    <button
                        onClick={() => setOnlyVeg(!onlyVeg)}
                        className={`px-4 py-2.5 rounded-xl border text-xs font-black transition-all flex items-center gap-2 w-full sm:w-auto justify-center select-none cursor-pointer ${
                            onlyVeg
                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200 shadow-sm'
                                : 'bg-slate-50 text-slate-500 border-slate-100 hover:bg-slate-100'
                        }`}
                    >
                        <span className={`w-2.5 h-2.5 rounded-full ${onlyVeg ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                        Veg Only
                    </button>
                </div>

                {/* 2. DYNAMIC HORIZONTAL CATEGORY STRIP */}
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none whitespace-nowrap select-none">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all border ${
                                selectedCategory === cat
                                    ? 'bg-[#f97316] text-white border-transparent shadow-md shadow-orange-500/10'
                                    : 'bg-white text-slate-500 border-slate-100 hover:text-slate-700 hover:bg-slate-50/50'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {/* 3. MENU ITEMS LIST */}
                {loading ? (
                    <div className="text-center py-16 text-slate-400 font-bold animate-pulse">Loading dynamic menu...</div>
                ) : filteredItems.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center text-slate-400 font-bold shadow-sm">
                        <span className="text-3xl block mb-2">🍽️</span>
                        No dishes found matching filters.
                    </div>
                ) : isReadOnly && selectedCategory === 'All' ? (
                    <div className="space-y-8">
                        {categories.filter(c => c !== 'All').map(cat => {
                            const itemsInCat = filteredItems.filter(item => item.category === cat);
                            if (itemsInCat.length === 0) return null;
                            return (
                                <div key={cat} className="space-y-3">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-left">
                                        <h2 className="text-xs font-black text-slate-800 tracking-wider uppercase">{cat}</h2>
                                        <span className="text-[10px] text-slate-400 font-bold bg-slate-100 border border-slate-200/50 px-2 py-0.5 rounded-md">
                                            {itemsInCat.length} Items
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-4">
                                        {itemsInCat.map((item) => (
                                            <div key={item.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex gap-4 items-stretch hover:shadow-md transition-all duration-300 relative overflow-hidden group">
                                                <div className="w-20 h-20 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center">
                                                    {item.image ? (
                                                        <img src={item.image} alt={item.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                                    ) : (
                                                        <span className="text-2xl">🍕</span>
                                                    )}
                                                </div>
                                                <div className="flex-1 flex flex-col justify-between text-left">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[7px] font-black ${
                                                                item.isVeg ? 'border-emerald-500 text-emerald-500 bg-emerald-50' : 'border-rose-500 text-rose-500 bg-rose-50'
                                                            }`}>
                                                                ●
                                                            </span>
                                                            <h3 className="font-extrabold text-slate-800 text-sm tracking-wide leading-snug">{item.name}</h3>
                                                        </div>
                                                        <p className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md inline-block uppercase tracking-wider">{item.category}</p>
                                                    </div>
                                                    <div className="flex items-center justify-between mt-2">
                                                        <span className="text-base font-black text-slate-900">₹{item.price}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4">
                        {filteredItems.map((item) => {
                            const cartItem = cart.find(ci => ci.id === item.id);
                            return (
                                <div key={item.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex gap-4 items-stretch hover:shadow-md transition-all duration-300 relative overflow-hidden group">
                                    
                                    {/* Image or emoji display */}
                                    <div className="w-20 h-20 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center">
                                        {item.image ? (
                                            <img src={item.image} alt={item.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                        ) : (
                                            <span className="text-2xl">🍕</span>
                                        )}
                                    </div>

                                    {/* Item text metadata */}
                                    <div className="flex-1 flex flex-col justify-between text-left">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                {/* Veg / Non-veg colored square */}
                                                <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[7px] font-black ${
                                                    item.isVeg ? 'border-emerald-500 text-emerald-500 bg-emerald-50' : 'border-rose-500 text-rose-500 bg-rose-50'
                                                }`}>
                                                    ●
                                                </span>
                                                <h3 className="font-extrabold text-slate-800 text-sm tracking-wide leading-snug">{item.name}</h3>
                                            </div>
                                            <p className="text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md inline-block uppercase tracking-wider">{item.category}</p>
                                        </div>

                                        <div className="flex items-center justify-between mt-2">
                                            <span className="text-base font-black text-slate-900">₹{item.price}</span>

                                            {/* Quantity Adder Widget */}
                                            {!isReadOnly && (
                                                cartItem ? (
                                                    <div className="flex items-center bg-[#f97316] text-white rounded-xl shadow-sm overflow-hidden select-none">
                                                        <button
                                                            onClick={() => updateQuantity(item.id, -1)}
                                                            className="px-3.5 py-1.5 hover:bg-orange-600 font-extrabold text-xs active:scale-90"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="px-2 font-black text-xs min-w-[20px] text-center">{cartItem.quantity}</span>
                                                        <button
                                                            onClick={() => updateQuantity(item.id, 1)}
                                                            className="px-3.5 py-1.5 hover:bg-orange-600 font-extrabold text-xs active:scale-90"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => addToCart(item)}
                                                        className="px-4.5 py-1.5 bg-slate-50 border border-slate-200 hover:border-[#f97316] hover:bg-[#f97316] hover:text-white rounded-xl text-xs font-black text-slate-700 transition-all active:scale-95 cursor-pointer shadow-sm"
                                                    >
                                                        Add +
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* 4. TOAST POPUP NOTIFICATION */}
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-3 rounded-2xl text-xs font-black shadow-xl tracking-wide z-50 border border-slate-700 animate-slide-up select-none">
                    {toastMessage}
                </div>
            )}

            {/* 5. BOTTOM FLOATING CART SUMMARY BUTTON */}
            {!isReadOnly && cart.length > 0 && (
                <div className="fixed bottom-4 left-4 right-4 max-w-2xl mx-auto z-40 animate-slide-up">
                    <button
                        onClick={() => setIsCartOpen(true)}
                        className="w-full p-4 bg-gradient-to-r from-orange-500 to-[#f97316] hover:from-orange-600 hover:to-[#ea580c] text-white rounded-2xl flex items-center justify-between shadow-lg shadow-orange-500/20 active:scale-95 transition-all select-none cursor-pointer"
                    >
                        <div className="flex items-center gap-3">
                            <span className="bg-white/20 text-white w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black">
                                {cart.reduce((sum, ci) => sum + ci.quantity, 0)}
                            </span>
                            <span className="text-xs font-black uppercase tracking-wider">View Selection</span>
                        </div>
                        <span className="text-sm font-black">₹{subtotal} →</span>
                    </button>
                </div>
            )}

            {/* 6. SLIDE-UP FULL CART SHEET DRAWER OVERLAY */}
            {isCartOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end justify-center select-none" onClick={() => setIsCartOpen(false)}>
                    <div
                        className="w-full max-w-2xl bg-white rounded-t-3xl border-t border-slate-100 shadow-2xl p-6 space-y-5 animate-slide-up max-h-[90vh] overflow-y-auto flex flex-col justify-between"
                        onClick={(e) => e.stopPropagation()} // Prevent closing on slide click
                    >
                        {/* Drawer Accent Top handle bar */}
                        <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-1"></div>

                        {/* Title Row */}
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h2 className="text-base font-black text-slate-800 flex items-center gap-2">
                                    🛒 Diner Basket
                                </h2>
                                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">Order will go directly to kitchen</p>
                            </div>
                            <button
                                onClick={() => setIsCartOpen(false)}
                                className="w-8 h-8 bg-slate-50 border border-slate-100 rounded-full text-slate-400 hover:text-slate-600 flex items-center justify-center text-sm font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Items selected lists */}
                        <div className="space-y-3.5 overflow-y-auto max-h-[30vh] pr-1">
                            {cart.map((item) => (
                                <div key={item.id} className="flex items-center justify-between border-b border-slate-50 pb-3 last:border-0 last:pb-0">
                                    <div className="space-y-0.5 max-w-[180px]">
                                        <h4 className="font-extrabold text-slate-800 text-xs leading-snug truncate flex items-center gap-1.5">
                                            {item.name}
                                            {activeOrder && item.isPreExisting && (
                                                <span className={`text-[8px] font-black border px-1.5 py-0.2 rounded uppercase tracking-wider ${
                                                    activeOrder.status === 'Preparing' 
                                                        ? 'bg-rose-50 text-rose-500 border-rose-100' 
                                                        : 'bg-orange-50 text-orange-500 border-orange-100'
                                                }`}>
                                                    {activeOrder.status === 'Preparing' ? '🔒 Placed' : '✏️ Edit'}
                                                </span>
                                            )}
                                        </h4>
                                        <span className="text-[10px] font-black text-slate-400">₹{item.price} each</span>
                                    </div>

                                    {/* Action items quantity buttons */}
                                    <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                        <button
                                            onClick={() => updateQuantity(item.id, -1)}
                                            disabled={activeOrder && activeOrder.status === 'Preparing' && item.isPreExisting && item.quantity <= item.preExistingQty}
                                            className={`px-3.5 py-1.5 font-extrabold text-xs transition-colors ${
                                                activeOrder && activeOrder.status === 'Preparing' && item.isPreExisting && item.quantity <= item.preExistingQty
                                                    ? 'opacity-40 cursor-not-allowed text-slate-300 bg-slate-100'
                                                    : 'hover:bg-slate-100 text-slate-500'
                                            }`}
                                        >
                                            -
                                        </button>
                                        <span className="px-1.5 text-slate-800 font-black text-xs min-w-[16px] text-center">{item.quantity}</span>
                                        <button
                                            onClick={() => updateQuantity(item.id, 1)}
                                            className="px-3.5 py-1.5 hover:bg-slate-100 text-slate-500 font-extrabold text-xs"
                                        >
                                            +
                                        </button>
                                    </div>

                                    <span className="text-xs font-black text-slate-800">₹{item.price * item.quantity}</span>
                                </div>
                            ))}
                        </div>

                        {/* Inputs fields forms */}
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                                    Enter Your Name *
                                </label>
                                <input
                                    type="text"
                                    placeholder="Name (e.g., Vivek)"
                                    value={customerName}
                                    onChange={(e) => setCustomerName(e.target.value)}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                                    Cooking Instructions (Optional)
                                </label>
                                <textarea
                                    placeholder="Less spicy, no onion, extra napkins etc."
                                    rows="2"
                                    value={instructions}
                                    onChange={(e) => setInstructions(e.target.value)}
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] resize-none"
                                ></textarea>
                            </div>
                        </div>

                        {/* Order breakdown bill totals */}
                        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs font-bold text-slate-600 space-y-2">
                            <div className="flex justify-between">
                                <span>Items Total</span>
                                <span className="font-extrabold text-slate-800">₹{subtotal}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>GST (5%)</span>
                                <span className="font-extrabold text-slate-800">₹{gst}</span>
                            </div>
                            <div className="flex justify-between border-t border-slate-200/50 pt-2 text-sm font-black text-slate-800">
                                <span>Grand Total</span>
                                <span className="text-[#f97316]">₹{grandTotal}</span>
                            </div>
                        </div>

                        {/* Action buttons */}
                        <button
                            onClick={handlePlaceOrder}
                            className="w-full py-4 bg-gradient-to-r from-orange-500 to-[#f97316] hover:from-orange-600 hover:to-[#ea580c] text-white text-xs font-black rounded-xl transition-all shadow-lg shadow-orange-500/20 active:scale-95 uppercase tracking-wider cursor-pointer text-center"
                        >
                            🔥 Submit Order to Kitchen (₹{grandTotal})
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
