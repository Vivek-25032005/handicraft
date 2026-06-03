import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { menuService, ordersService, tablesService, categoriesService, settingsService, customersService, studentsService } from '../services/api';

export default function POSBilling() {
    const navigate = useNavigate();
    const location = useLocation();
    const orderToBill = location.state?.orderToBill;
    
    const [foodItems, setFoodItems] = useState([]);
    const [categories, setCategories] = useState(['All', 'Pizza', 'Burger', 'Pasta', 'Drinks', 'Desserts', 'Snacks']);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [cart, setCart] = useState([]);
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [discountsList, setDiscountsList] = useState([]);
    const [selectedDiscountId, setSelectedDiscountId] = useState('');
    const [toastMessage, setToastMessage] = useState('');
    
    // Checkout States
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState('Takeaway');
    const [customerName, setCustomerName] = useState('');
    const [instructions, setInstructions] = useState('');
    const [loading, setLoading] = useState(true);
    const [originalOrderId, setOriginalOrderId] = useState(null);
    const [settings, setSettings] = useState(null);

    // Premium Customer Loyalty Program States
    const [customerPhone, setCustomerPhone] = useState('');
    const [customersList, setCustomersList] = useState([]);
    const [studentsList, setStudentsList] = useState([]);
    const [studentCardNumber, setStudentCardNumber] = useState('');
    const [matchedStudent, setMatchedStudent] = useState(null);
    const [loyaltyVisitMilestone, setLoyaltyVisitMilestone] = useState(11);
    const [loyaltyDiscountPercentage, setLoyaltyDiscountPercentage] = useState(10);
    const [showLoyaltyModal, setShowLoyaltyModal] = useState(false);
    const [loyaltyDiscountApplied, setLoyaltyDiscountApplied] = useState(false);
    const [loyaltyMatchedCustomer, setLoyaltyMatchedCustomer] = useState(null);
    const [redeemedItem, setRedeemedItem] = useState(null);
    const pointsRedeemed = !!redeemedItem;
    const [pointsEarningRate, setPointsEarningRate] = useState(100);
    const [pointsRedeemCost, setPointsRedeemCost] = useState(50);
    const [pointsRedeemValue, setPointsRedeemValue] = useState(50);

    // Mobile View Active Tab State
    const [activeTab, setActiveTab] = useState('menu'); // 'menu' or 'cart'

    // Reset back to menu tab if cart becomes empty to prevent blank screens
    useEffect(() => {
        if (cart.length === 0) {
            setActiveTab('menu');
        }
    }, [cart.length]);

    // Sync redeemed item with cart changes
    useEffect(() => {
        if (redeemedItem) {
            const stillInCart = cart.some(item => item.id === redeemedItem.id);
            if (!stillInCart) {
                setRedeemedItem(null);
            }
        }
    }, [cart, redeemedItem]);

    // Auto-populate cart and states if navigated from Orders list (bill KOT to invoice)
    useEffect(() => {
        if (orderToBill && foodItems.length > 0) {
            setCustomerName(orderToBill.customer || 'Walk-in');
            setSelectedTable(orderToBill.table || 'Takeaway');
            setInstructions(orderToBill.instructions || '');
            setOriginalOrderId(orderToBill.id);

            // Fetch matched customer phone number from customer list if name matches
            if (customersList.length > 0 && orderToBill.customer && orderToBill.customer !== 'Walk-in') {
                const matched = customersList.find(c => c.name.toLowerCase() === orderToBill.customer.toLowerCase());
                if (matched) {
                    setCustomerPhone(matched.phone || '');
                    setLoyaltyMatchedCustomer(matched);
                }
            }

            // Parse items format like "2 x Margherita Pizza"
            const parsedCart = [];
            if (Array.isArray(orderToBill.items)) {
                orderToBill.items.forEach(itemStr => {
                    const match = String(itemStr).match(/^(\d+)\s*x\s*(.*)$/);
                    if (match) {
                        const qty = parseInt(match[1]) || 1;
                        const itemName = match[2].trim();
                        // Find matching item in loaded foodItems
                        const matchedItem = foodItems.find(fi => fi.name.toLowerCase() === itemName.toLowerCase());
                        if (matchedItem) {
                            parsedCart.push({
                                ...matchedItem,
                                quantity: qty
                            });
                        }
                    } else {
                        // Fallback in case of simple name matching without "Q x"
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
            if (parsedCart.length > 0) {
                setCart(parsedCart);
                // Switch tab on mobile to cart to let cashier review immediately!
                setActiveTab('cart');
                
                // Show ambient toast notification
                setToastMessage(`🧾 Loaded KOT Order #${orderToBill.id} successfully!`);
                setTimeout(() => setToastMessage(''), 3000);
            }
        }
    }, [orderToBill, foodItems, customersList]);

    // Fetch dynamic menu, tables, categories, customers and settings
    useEffect(() => {
        async function loadPOSData() {
            try {
                const items = await menuService.getMenuItems();
                setFoodItems(items);
                
                const tableList = await tablesService.getTables();
                setTables(tableList);

                // Fetch dynamic categories from the database
                const catList = await categoriesService.getCategories();
                if (catList && catList.length > 0) {
                    setCategories(['All', ...catList.map(c => c.name)]);
                }

                // Fetch active promo codes and loyalty configurations from settings
                const settingsData = await settingsService.getSettings();
                if (settingsData) {
                    setSettings(settingsData);
                    if (settingsData.discounts) {
                        setDiscountsList(settingsData.discounts);
                    }
                    setLoyaltyVisitMilestone(parseInt(settingsData.loyaltyVisitMilestone, 10) || 11);
                    setLoyaltyDiscountPercentage(parseFloat(settingsData.loyaltyDiscountPercentage) || 10);
                    setPointsEarningRate(parseInt(settingsData.pointsEarningRate, 10) || 100);
                    setPointsRedeemCost(parseInt(settingsData.pointsRedeemCost, 10) || 50);
                    setPointsRedeemValue(parseInt(settingsData.pointsRedeemValue, 10) || 50);
                }

                // Fetch customers list
                const customersData = await customersService.getCustomers();
                setCustomersList(customersData || []);

                // Fetch verified students list
                const studentsData = await studentsService.getStudents();
                setStudentsList(studentsData || []);
            } catch (err) {
                console.error("Failed to load POS billing data", err);
            } finally {
                setLoading(false);
            }
        }
        loadPOSData();
    }, []);

    // Autocomplete and Loyalty milestone check logic
    const checkLoyaltyMilestone = (phoneVal, nameVal, loadedCustomers = customersList) => {
        setRedeemedItem(null);
        if (!phoneVal || phoneVal.trim().length < 4) {
            setLoyaltyMatchedCustomer(null);
            setLoyaltyDiscountApplied(false);
            return;
        }

        const phoneTrim = phoneVal.trim();
        const matched = loadedCustomers.find(c => c.phone === phoneTrim || (nameVal && c.name.toLowerCase() === nameVal.trim().toLowerCase()));

        if (matched) {
            // Autocomplete name if cashier entered matching phone
            if (phoneTrim && !nameVal) {
                setCustomerName(matched.name);
            }
            setLoyaltyMatchedCustomer(matched);

            // upcoming visit number = past totalOrders + 1
            const upcomingVisit = (matched.totalOrders || 0) + 1;
            if (upcomingVisit === loyaltyVisitMilestone) {
                setShowLoyaltyModal(true);
            }
        } else {
            setLoyaltyMatchedCustomer(null);
            setLoyaltyDiscountApplied(false);
        }
    };

    // Student Auto-lookup logic
    const checkStudentStatus = (phoneVal, nameVal, cardVal, loadedStudents = studentsList) => {
        if (!phoneVal && !nameVal && !cardVal) {
            setMatchedStudent(null);
            return;
        }

        const phoneTrim = phoneVal ? phoneVal.trim() : '';
        const nameTrim = nameVal ? nameVal.trim().toLowerCase() : '';
        const cardTrim = cardVal ? cardVal.trim().toUpperCase() : '';

        if (phoneTrim.length < 4 && nameTrim.length < 3 && cardTrim.length < 3) {
            setMatchedStudent(null);
            return;
        }

        const matched = loadedStudents.find(s => 
            (phoneTrim && s.phone === phoneTrim) || 
            (nameTrim && s.cardName.toLowerCase() === nameTrim) || 
            (cardTrim && s.cardNumber.toUpperCase() === cardTrim)
        );

        if (matched) {
            setMatchedStudent(matched);
            // Autofill fields if not already matched
            if (matched.cardNumber && cardTrim !== matched.cardNumber) {
                setStudentCardNumber(matched.cardNumber);
            }
            if (phoneTrim && !nameVal) {
                setCustomerName(matched.cardName);
            }
            if (cardTrim && !phoneVal) {
                setCustomerPhone(matched.phone || '');
            }
            if (cardTrim && !nameVal) {
                setCustomerName(matched.cardName);
            }
        } else {
            setMatchedStudent(null);
        }
    };

    // Cart Handlers
    const addToCart = (item) => {
        const existingIndex = cart.findIndex((cartItem) => cartItem.id === item.id);
        if (existingIndex > -1) {
            const newCart = [...cart];
            newCart[existingIndex].quantity += 1;
            setCart(newCart);
        } else {
            setCart([...cart, { ...item, quantity: 1 }]);
        }
        
        // Show success brand toast popup
        setToastMessage(`✓ ${item.name} added to cart!`);
        setTimeout(() => {
            setToastMessage('');
        }, 1500);
    };

    const removeFromCart = (id) => {
        const existingIndex = cart.findIndex((cartItem) => cartItem.id === id);
        if (existingIndex > -1) {
            const newCart = [...cart];
            if (newCart[existingIndex].quantity > 1) {
                newCart[existingIndex].quantity -= 1;
            } else {
                newCart.splice(existingIndex, 1);
            }
            setCart(newCart);
        }
    };

    // Dynamic Discount Capping Logic
    const getDiscountAmount = () => {
        let baseDiscount = 0;
        // Auto-apply Student 20% discount if matchedStudent is active!
        if (matchedStudent) {
            baseDiscount = Math.round(subtotal * 0.20);
        } else if (loyaltyDiscountApplied) {
            baseDiscount = Math.round(subtotal * (loyaltyDiscountPercentage / 100));
        } else if (selectedDiscountId) {
            const discObj = discountsList.find(d => String(d.id) === String(selectedDiscountId));
            if (discObj && subtotal >= (discObj.minOrder || 0)) {
                if (discObj.type === 'Percentage') {
                    baseDiscount = Math.round(subtotal * (discObj.value / 100));
                } else {
                    baseDiscount = Math.min(discObj.value, subtotal);
                }
            }
        }

        // Add Points Redemption Discount if active (applied as flat discount on the redeemed item up to subtotal)
        if (redeemedItem) {
            baseDiscount += Math.min(redeemedItem.price, subtotal - baseDiscount);
        }
        
        return baseDiscount;
    };

    // Calculation Logic
    const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const discount = getDiscountAmount();
    const includeGST = settings?.includeGST ?? true;
    const gstPercentage = includeGST ? ((settings?.gstPercentage !== undefined && settings?.gstPercentage !== null && settings?.gstPercentage !== '') ? parseFloat(settings.gstPercentage) : 5) : 0;
    const gst = Math.round((subtotal - discount > 0 ? subtotal - discount : 0) * (gstPercentage / 100));
    const grandTotal = subtotal - discount + gst > 0 ? subtotal - discount + gst : 0;

    // Filter Logic (Category + Search)
    const filteredItems = foodItems.filter((item) => {
        const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    // Handle Order Submission
    const handleGenerateBill = async () => {
        if (cart.length === 0) {
            alert('Your cart is empty! Add items to generate a bill.');
            return;
        }

        try {
            const formattedItems = cart.map(item => `${item.quantity} x ${item.name}`);
            const orderData = {
                table: selectedTable,
                customer: customerName.trim() || 'Walk-in',
                amount: grandTotal,
                items: formattedItems,
                instructions: instructions.trim(),
                takenBy: 'Staff'
            };

            let billId = null;
            let timeVal = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

            let finalOrderNum = '';
            if (originalOrderId) {
                // Update the existing active KOT customer order to Completed
                await ordersService.updateOrderStatus(originalOrderId, 'Completed');
                // Resolve table details dynamically
                const matchedTable = selectedTable !== 'Takeaway' ? tables.find(t => t.name.toLowerCase() === selectedTable.toLowerCase()) : null;
                // Patch the database with final billing and item list adjustments if cashier edited them
                const finalOrder = await ordersService.updateOrderDetails(originalOrderId, {
                    paymentMethod: paymentMode,
                    discountAmount: discount,
                    subTotal: subtotal,
                    taxAmount: gst,
                    grandTotal: grandTotal,
                    orderItems: formattedItems,
                    instructions: instructions.trim(),
                    tableName: selectedTable,
                    tableId: matchedTable ? matchedTable.id : null,
                    tableCapacity: matchedTable ? matchedTable.capacity : null,
                    tableSection: matchedTable ? matchedTable.section : null,
                    customerName: customerName.trim() || 'Walk-in',
                    takenBy: 'Staff'
                });
                billId = originalOrderId;
                finalOrderNum = finalOrder.orderNumber || orderToBill?.orderNumber || '';
            } else {
                // For direct walk-in immediate checkout, place a pending order and patch it to completed with exact discount, tax, subtotal and grandTotal values.
                const placedOrder = await ordersService.placeOrder({
                    ...orderData,
                    amount: subtotal
                });
                const finalOrder = await ordersService.updateOrderDetails(placedOrder.id, {
                    status: 'Completed',
                    type: 'Completed',
                    paymentMethod: paymentMode,
                    discountAmount: discount,
                    subTotal: subtotal,
                    taxAmount: gst,
                    grandTotal: grandTotal,
                    completedAt: new Date().toISOString()
                });
                billId = placedOrder.id;
                timeVal = placedOrder.time;
                finalOrderNum = finalOrder.orderNumber || placedOrder.orderNumber || '';
            }

            // Loyalty points calculations
            const earnedPoints = (customerPhone && customerPhone.trim().length >= 4) ? Math.floor(grandTotal / pointsEarningRate) : 0;
            const redeemedDeduction = redeemedItem ? redeemedItem.price : 0;
            const pointsBefore = (customerPhone && customerPhone.trim().length >= 4)
                ? (customersList.find(c => c.phone === customerPhone.trim())?.loyaltyPoints || 0)
                : 0;
            const pointsAfter = Math.max(0, pointsBefore - redeemedDeduction + earnedPoints);

            // Sync/Register Loyalty visits in database
            if (customerPhone && customerPhone.trim().length >= 4) {
                const phoneTrim = customerPhone.trim();
                const matched = customersList.find(c => c.phone === phoneTrim);

                if (matched) {
                    // Update existing customer stats
                    await customersService.updateCustomer(matched.id, {
                        totalOrders: (matched.totalOrders || 0) + 1,
                        totalSpend: (matched.totalSpend || 0) + grandTotal,
                        loyaltyPoints: pointsAfter
                    });
                } else {
                    // Save new customer profile
                    await customersService.addCustomer({
                        name: customerName.trim() || 'Walk-in',
                        phone: phoneTrim,
                        loyaltyPoints: pointsAfter,
                        totalOrders: 1,
                        totalSpend: grandTotal,
                        createdAt: new Date().toISOString()
                    });
                }
            }
            
            // Sync receipt parameters inside localStorage so Receipt.jsx renders it
            const receiptPayload = {
                restaurantName: settings?.restaurantName || 'Tasty Bites Restaurant',
                address: settings?.address || '123, Food Street, City, Country',
                phone: settings?.phoneNumber || '+91 9876543210',
                gstin: settings?.gstNumber || '27ABCDE1234F1Z5',
                billNo: (finalOrderNum || '').replace(/[^0-9]/g, '') || billId,
                table: selectedTable,
                date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                time: timeVal,
                items: cart.map(item => ({
                    name: item.name,
                    qty: item.quantity,
                    price: item.price,
                    amount: item.price * item.quantity
                })),
                subtotal,
                discount,
                gst,
                grandTotal,
                includeGST,
                showTaxSummary: settings?.showTaxSummary ?? true,
                gstPercentage,
                pointsRedeemed: redeemedItem ? redeemedItem.price : 0,
                pointsRedeemedItemName: redeemedItem ? redeemedItem.name : null,
                customerPhone: customerPhone && customerPhone.trim().length >= 4 ? customerPhone.trim() : null,
                customerName: customerName && customerName.trim() ? customerName.trim() : 'Walk-in',
                customerPointsBefore: pointsBefore,
                pointsEarned: earnedPoints,
                customerPointsAfter: pointsAfter,
                isStudentDiscount: !!matchedStudent,
                studentCardNumber: matchedStudent ? matchedStudent.cardNumber : null
            };
            localStorage.setItem('rms_last_receipt', JSON.stringify(receiptPayload));

            alert(`Bill generated successfully! Order ID: ${billId}`);
            setCart([]);
            setCustomerName('');
            setCustomerPhone('');
            setLoyaltyMatchedCustomer(null);
            setLoyaltyDiscountApplied(false);
            setRedeemedItem(null);
            setStudentCardNumber('');
            setMatchedStudent(null);
            setSelectedTable('Takeaway');
            setInstructions('');
            setOriginalOrderId(null);
            
            // Navigate to receipt preview page
            navigate('/receipt-preview');
        } catch (err) {
            console.error(err);
            alert('Failed to generate order bill. Please try again.');
        }
    };

    // Place KOT (Send to Kitchen) without billing/checkout
    const handlePlaceKOT = async () => {
        if (cart.length === 0) {
            alert('Your cart is empty! Add items to place a KOT order.');
            return;
        }

        try {
            const formattedItems = cart.map(item => `${item.quantity} x ${item.name}`);
            const orderData = {
                table: selectedTable,
                customer: customerName.trim() || 'Walk-in',
                amount: grandTotal,
                items: formattedItems,
                instructions: instructions.trim(),
                takenBy: 'Staff'
            };

            let kotId = null;

            if (originalOrderId) {
                // Resolve table details dynamically
                const matchedTable = selectedTable !== 'Takeaway' ? tables.find(t => t.name.toLowerCase() === selectedTable.toLowerCase()) : null;
                // Waiter/Cashier is editing an existing KOT order from Orders/Tables page
                await ordersService.updateOrderDetails(originalOrderId, {
                    subTotal: subtotal,
                    taxAmount: gst,
                    grandTotal: grandTotal,
                    orderItems: formattedItems,
                    instructions: instructions.trim(),
                    tableName: selectedTable,
                    tableId: matchedTable ? matchedTable.id : null,
                    tableCapacity: matchedTable ? matchedTable.capacity : null,
                    tableSection: matchedTable ? matchedTable.section : null,
                    customerName: customerName.trim() || 'Walk-in',
                    takenBy: 'Staff'
                });
                kotId = originalOrderId;
            } else {
                // Creating a brand new Pending KOT order
                const placedOrder = await ordersService.placeOrder(orderData);
                kotId = placedOrder.id;

                // Mark table status as Occupied if not Takeaway
                if (selectedTable !== 'Takeaway') {
                    const matchedTable = tables.find(t => t.name === selectedTable);
                    if (matchedTable) {
                        await tablesService.updateTableStatus(matchedTable.id, 'Occupied');
                    }
                }
            }

            alert(`✓ KOT placed and sent to kitchen successfully! KOT Order ID: ${kotId}`);
            
            // Clear cart & inputs
            setCart([]);
            setCustomerName('');
            setCustomerPhone('');
            setLoyaltyMatchedCustomer(null);
            setLoyaltyDiscountApplied(false);
            setSelectedTable('Takeaway');
            setInstructions('');
            setOriginalOrderId(null);
            
            // Navigate back to orders list
            navigate('/orders');
        } catch (err) {
            console.error("Failed to place KOT", err);
            alert('Failed to place KOT order. Please try again.');
        }
    };

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] relative pb-16 lg:pb-0 p-4 sm:p-6 lg:p-8">
            {/* Top Controls: Search Bar & Mobile Tab Switcher */}
            <div className="flex flex-col md:flex-row gap-4 mb-4 items-stretch md:items-center justify-between">
                <div className="relative flex-1 max-w-xl">
                    <input
                        type="text"
                        placeholder="Search items..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full !pl-12 pr-4 py-3 bg-white rounded-xl border border-gray-100 shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316]"
                    />
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.603 10.601Z" />
                    </svg>
                </div>

                {/* Mobile Tab Control for segmented switching */}
                {cart.length > 0 && (
                    <div className="lg:hidden flex bg-white border border-gray-100 p-1 rounded-xl shadow-sm min-w-[240px]">
                        <button
                            onClick={() => setActiveTab('menu')}
                            className={`flex-1 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                                activeTab === 'menu'
                                    ? 'bg-[#f97316] text-white shadow-sm shadow-orange-500/20'
                                    : 'text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            🍽️ Food Menu
                        </button>
                        <button
                            onClick={() => setActiveTab('cart')}
                            className={`flex-1 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                                activeTab === 'cart'
                                    ? 'bg-[#f97316] text-white shadow-sm shadow-orange-500/20'
                                    : 'text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            🛒 Cart ({cart.reduce((sum, item) => sum + item.quantity, 0)})
                        </button>
                    </div>
                )}
            </div>

            {/* Main Container Layout */}
            <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">

                {/* ================= LEFT SIDE: CATEGORIES & ITEMS ================= */}
                <div className={`flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 overflow-y-auto lg:overflow-hidden ${activeTab === 'menu' ? 'flex' : 'hidden lg:flex'}`}>

                    {/* Categories Swipeable Tab Selector */}
                    <div className="w-full lg:w-28 flex flex-col gap-2 select-none flex-shrink-0">
                        {/* Desktop: Vertical stack. Mobile: Horizontal scrollable strip */}
                        <div className="flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto pb-2 lg:pb-0 whitespace-nowrap scrollbar-none">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`py-2.5 lg:py-3.5 px-4 rounded-xl text-xs font-black transition-all text-center flex-shrink-0 lg:flex-shrink-1 ${selectedCategory === cat
                                            ? 'bg-[#f97316] text-white shadow-md shadow-orange-500/20'
                                            : 'bg-white text-gray-600 border border-gray-100 hover:bg-gray-50'
                                        }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Grid of Food Items */}
                    <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-max h-[calc(100vh-350px)] lg:h-[calc(100vh-180px)]">
                        {loading ? (
                            <div className="col-span-full text-center py-12 text-sm text-gray-400 font-bold animate-pulse">Loading menu...</div>
                        ) : filteredItems.length === 0 ? (
                            <div className="col-span-full text-center py-12 text-sm text-gray-400 font-bold">No items found matching filter.</div>
                        ) : (
                            filteredItems.map((item) => (
                                <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col items-center justify-between text-center transition-all duration-300 hover:shadow-md transform hover:-translate-y-0.5">
                                    <img src={item.image} alt={item.name} className="w-24 h-24 object-cover rounded-full mb-3 bg-gray-50 border border-gray-100 shadow-sm" />
                                    <h5 className="text-sm font-bold text-gray-800 leading-tight mb-1">{item.name}</h5>
                                    <p className="text-sm font-extrabold text-gray-700 mb-3">₹{item.price}</p>
                                    <button
                                        onClick={() => addToCart(item)}
                                        className="w-full py-2.5 bg-white border border-orange-100 rounded-xl text-xs font-black text-[#f97316] hover:bg-orange-50/50 flex items-center justify-center gap-1 transition-colors"
                                    >
                                        <span className="text-base font-normal">+</span> Add to Cart
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                </div>

                {/* ================= RIGHT SIDE: CART & BILLING PANEL ================= */}
                {cart.length > 0 && (
                    <div className={`w-full lg:w-[400px] gap-4 h-[calc(100vh-280px)] lg:h-[calc(100vh-180px)] overflow-y-auto pr-1 transition-all duration-300 ${
                        activeTab === 'cart' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
                    }`}>

                        {/* Top Selected Cart Items */}
                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col overflow-hidden flex-shrink-0">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="text-base font-black text-gray-800">Shopping Cart</h4>
                                <button onClick={() => setCart([])} className="text-xs font-bold text-orange-600 hover:underline">Clear All</button>
                            </div>

                            {/* Cart Scroll Area (Max-h for exactly 3 items, then scrolls) */}
                            <div className="overflow-y-auto space-y-3 pr-1 max-h-[220px]">
                                {cart.length === 0 ? (
                                    <div className="text-center py-12 text-sm text-gray-400 font-bold">Your cart is empty</div>
                                ) : (
                                    cart.map((item) => (
                                        <div key={item.id} className="flex items-center justify-between bg-slate-50/50 p-2.5 rounded-xl border border-slate-100/50">
                                            <div className="flex items-center gap-3">
                                                <img src={item.image} alt={item.name} className="w-11 h-11 object-cover rounded-xl border border-gray-100" />
                                                <div className="min-w-0">
                                                    <h6 className="text-xs font-bold text-gray-800 truncate">{item.name}</h6>
                                                    <p className="text-xs font-medium text-gray-400 mt-0.5">₹{item.price}</p>
                                                </div>
                                            </div>
                                            {/* Plus/Minus Counter logic */}
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                <button onClick={() => removeFromCart(item.id)} className="w-6 h-6 bg-white border border-gray-200 rounded-md flex items-center justify-center text-xs text-gray-600 font-bold hover:bg-gray-100">-</button>
                                                <span className="text-xs font-bold text-gray-700 min-w-[12px] text-center">{item.quantity}</span>
                                                <button onClick={() => addToCart(item)} className="w-6 h-6 bg-white border border-gray-200 rounded-md flex items-center justify-center text-xs text-gray-600 font-bold hover:bg-gray-100">+</button>
                                                <span className="text-xs font-extrabold text-gray-800 ml-2 min-w-[50px] text-right">₹{item.price * item.quantity}</span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Middle: Order Meta Input Form */}
                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3 flex-shrink-0 animate-fade-in">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Table Assignment</label>
                                    <select 
                                        value={selectedTable}
                                        onChange={(e) => setSelectedTable(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none"
                                    >
                                        <option value="Takeaway">Takeaway</option>
                                        {tables.map(t => (
                                            <option key={t.id} value={t.name}>{t.name} ({t.status})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Customer Phone</label>
                                    <input 
                                        type="text" 
                                        placeholder="Phone number"
                                        value={customerPhone}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setCustomerPhone(val);
                                            checkLoyaltyMilestone(val, customerName);
                                            checkStudentStatus(val, customerName, studentCardNumber);
                                        }}
                                        className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none placeholder:text-gray-300 font-mono"
                                    />
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Customer Name</label>
                                    <div className="relative">
                                        <input 
                                            type="text" 
                                            placeholder="Customer Name"
                                            value={customerName}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setCustomerName(val);
                                                checkLoyaltyMilestone(customerPhone, val);
                                                checkStudentStatus(customerPhone, val, studentCardNumber);
                                            }}
                                            className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none placeholder:text-gray-300"
                                        />
                                        {loyaltyMatchedCustomer && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] bg-emerald-50 text-emerald-600 border border-emerald-100 font-black px-2 py-0.5 rounded-md select-none animate-pulse">
                                                ✓ Visit #{loyaltyMatchedCustomer.totalOrders || 0}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Student Card No (Optional)</label>
                                    <div className="relative">
                                        <input 
                                            type="text" 
                                            placeholder="E.g., STU102030"
                                            value={studentCardNumber}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setStudentCardNumber(val);
                                                checkStudentStatus(customerPhone, customerName, val);
                                            }}
                                            className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none placeholder:text-gray-300 uppercase"
                                        />
                                        {matchedStudent && (
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] bg-purple-50 text-purple-600 border border-purple-100 font-black px-2 py-0.5 rounded-md select-none animate-pulse">
                                                🎓 Student
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Cooking Instructions</label>
                                <input 
                                    type="text" 
                                    placeholder="E.g., No onions, extra spicy"
                                    value={instructions}
                                    onChange={(e) => setInstructions(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none placeholder:text-gray-300"
                                />
                            </div>
                        </div>

                        {/* Bottom Billing Calculations Card */}
                        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3.5 select-none flex-shrink-0">
                            <div className="flex justify-between text-sm font-medium text-gray-500">
                                <span>Subtotal</span>
                                <span className="font-bold text-gray-700">₹{subtotal}</span>
                            </div>

                            {/* Points System Redemption Toggle */}
                            {loyaltyMatchedCustomer && loyaltyMatchedCustomer.loyaltyPoints > 0 && (
                                <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-orange-100 p-3.5 rounded-2xl space-y-2 select-none animate-fade-in-up">
                                    <div className="flex justify-between items-center">
                                        <div className="flex flex-col text-left">
                                            <span className="text-[9px] text-[#f97316] font-black uppercase tracking-wider">Points Program</span>
                                            <span className="text-xs font-black text-orange-950">🎁 Redeem Points for Free Item</span>
                                        </div>
                                        <span className="text-[9.5px] font-black bg-orange-100/80 text-orange-800 px-2 py-0.5 rounded-lg animate-pulse">
                                            {loyaltyMatchedCustomer.loyaltyPoints} Pts Available
                                        </span>
                                    </div>

                                    {cart.length === 0 ? (
                                        <p className="text-[9.5px] text-slate-400 font-bold">Add items to cart to redeem points.</p>
                                    ) : (
                                        (() => {
                                            const eligibleItems = cart.filter(item => loyaltyMatchedCustomer.loyaltyPoints >= item.price);
                                            if (eligibleItems.length === 0) {
                                                return (
                                                    <p className="text-[9.5px] text-slate-400 font-bold bg-white/60 p-2 rounded-xl border border-dashed border-slate-200">
                                                        No items are eligible. Need points equal to item's price.
                                                    </p>
                                                );
                                            }
                                            return (
                                                <div className="space-y-1.5">
                                                    <span className="text-[8.5px] text-slate-500 font-black block uppercase tracking-wider">Select item to make Free:</span>
                                                    <div className="flex flex-wrap gap-1">
                                                        {eligibleItems.map((item, idx) => {
                                                            const isRedeemed = redeemedItem && redeemedItem.id === item.id;
                                                            return (
                                                                <button
                                                                    key={`${item.id}-${idx}`}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (isRedeemed) {
                                                                            setRedeemedItem(null);
                                                                        } else {
                                                                            setRedeemedItem(item);
                                                                        }
                                                                    }}
                                                                    className={`text-[9.5px] font-black px-2.5 py-1 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
                                                                        isRedeemed
                                                                            ? 'bg-[#f97316] text-white border-transparent shadow-sm shadow-orange-500/20'
                                                                            : 'bg-white text-slate-700 border-gray-200 hover:border-orange-200 hover:bg-orange-50/20'
                                                                    }`}
                                                                >
                                                                    <span>{item.name}</span>
                                                                    <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-black ${
                                                                        isRedeemed ? 'bg-orange-600 text-white' : 'bg-orange-50 text-orange-700'
                                                                    }`}>
                                                                        {item.price} pts
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                    {redeemedItem && (
                                                        <div className="text-[9px] text-emerald-600 font-bold flex items-center gap-1 mt-0.5 bg-white/80 p-1.5 rounded-lg border border-emerald-100">
                                                            <span>✔ {redeemedItem.name} made free (-₹{redeemedItem.price}), spending {redeemedItem.price} pts.</span>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()
                                    )}
                                </div>
                            )}

                            {/* Student Discount Active Badge */}
                            {matchedStudent && (
                                <div className="bg-purple-50 border border-purple-100 p-2.5 rounded-xl flex items-center justify-between select-none animate-fade-in-up">
                                    <div className="flex flex-col text-left">
                                        <span className="text-[9px] text-purple-500 font-black uppercase tracking-wider">Student Offer Active</span>
                                        <span className="text-xs font-black text-purple-950">🎓 Flat 20% Student Discount Applied</span>
                                        <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Card: {matchedStudent.cardNumber}</span>
                                    </div>
                                    <span className="text-[9.5px] font-black text-purple-600 bg-white border border-purple-100 px-2.5 py-1.5 rounded-xl">
                                        Auto-Applied
                                    </span>
                                </div>
                            )}

                            {/* Loyalty Discount Toggle Badge if Applied */}
                            {loyaltyDiscountApplied ? (
                                <div className="bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl flex items-center justify-between select-none animate-fade-in-up">
                                    <div className="flex flex-col">
                                        <span className="text-[9px] text-emerald-500 font-black uppercase tracking-wider">Milestone reward Active</span>
                                        <span className="text-xs font-bold text-emerald-700">🎉 loyalty {loyaltyDiscountPercentage}% Discount</span>
                                    </div>
                                    <button
                                        onClick={() => setLoyaltyDiscountApplied(false)}
                                        className="text-[10px] font-black text-red-500 hover:text-red-700 px-2 py-1 bg-white border border-red-100 rounded-lg transform active:scale-95"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-col space-y-1 border-b border-gray-50 pb-2">
                                    <div className="flex justify-between items-center text-sm font-medium text-gray-500">
                                        <span>Apply Promo Discount</span>
                                        <select
                                            value={selectedDiscountId}
                                            onChange={(e) => setSelectedDiscountId(e.target.value)}
                                            className="px-2 py-1 bg-[#f8fafc] border border-gray-200 rounded-lg text-[10px] font-bold text-gray-600 focus:outline-none cursor-pointer max-w-[150px]"
                                        >
                                            <option value="">No Discount</option>
                                            {discountsList.map(d => (
                                                <option key={d.id} value={d.id}>
                                                    {d.code} ({d.type === 'Percentage' ? `${d.value}%` : `₹${d.value}`} Off)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    {selectedDiscountId && (() => {
                                        const activeD = discountsList.find(d => String(d.id) === String(selectedDiscountId));
                                        if (activeD && subtotal < (activeD.minOrder || 0)) {
                                            return (
                                                <span className="text-[9px] font-bold text-red-500 flex items-center gap-1 animate-pulse">
                                                    ⚠️ Requires Min. Order ₹{activeD.minOrder}
                                                </span>
                                            );
                                        }
                                        return null;
                                    })()}
                                </div>
                            )}

                            {/* Trigger Loyalty Check Warning Reminder badge if Milestone reached but not applied yet */}
                            {!loyaltyDiscountApplied && loyaltyMatchedCustomer && ((loyaltyMatchedCustomer.totalOrders || 0) + 1 === loyaltyVisitMilestone) && (
                                <div className="bg-amber-50 border border-amber-100 p-2 rounded-xl flex items-center justify-between select-none text-[10px] text-amber-700 font-bold animate-pulse">
                                    <span>🎁 Customer hits their {loyaltyVisitMilestone}th visit today!</span>
                                    <button 
                                        onClick={() => {
                                            setLoyaltyDiscountApplied(true);
                                            setSelectedDiscountId('');
                                        }}
                                        className="bg-white px-2 py-0.5 border border-amber-200 text-amber-700 rounded-md font-black hover:bg-amber-100"
                                    >
                                        Apply
                                    </button>
                                </div>
                            )}

                            <div className="flex flex-col space-y-1">
                                <div className="flex justify-between items-center text-sm font-medium text-gray-500">
                                    <span>Discount</span>
                                    <span className="font-bold text-emerald-600">- ₹{discount}</span>
                                </div>
                                {redeemedItem && (
                                    <div className="flex justify-between text-[10px] font-bold text-emerald-600 pl-2 leading-none animate-fade-in-up">
                                        <span>🎁 Points Free {redeemedItem.name} Reward</span>
                                        <span>- ₹{redeemedItem.price}</span>
                                    </div>
                                )}
                                {matchedStudent && (
                                    <div className="flex justify-between text-[10px] font-bold text-purple-600 pl-2 leading-none animate-fade-in-up">
                                        <span>🎓 Student 20% Discount</span>
                                        <span>- ₹{Math.round(subtotal * 0.20)}</span>
                                    </div>
                                )}
                            </div>

                            {(settings?.includeGST ?? true) && gstPercentage > 0 && (
                                <div className="flex justify-between text-sm font-medium text-gray-500">
                                    <span>GST ({gstPercentage}%)</span>
                                    <span className="font-bold text-gray-700">₹{gst}</span>
                                </div>
                            )}

                            <div className="border-t border-dashed border-gray-200 pt-3 flex justify-between items-center">
                                <span className="text-sm font-bold text-gray-800">Grand Total</span>
                                <span className="text-xl font-black text-[#f97316]">₹{grandTotal}</span>
                            </div>

                            {/* Payment Mode Toggles */}
                            <div className="grid grid-cols-3 gap-2 pt-2">
                                {['Cash', 'UPI', 'Card'].map((mode) => (
                                    <button
                                        key={mode}
                                        onClick={() => setPaymentMode(mode)}
                                        className={`py-2 rounded-xl text-xs font-black transition-all border cursor-pointer ${paymentMode === mode
                                                ? mode === 'Cash' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-600/20' :
                                                    mode === 'UPI' ? 'bg-[#6366f1] text-white border-[#6366f1] shadow-sm shadow-indigo-600/20' :
                                                        'bg-[#f97316] text-white border-[#f97316] shadow-sm shadow-orange-600/20'
                                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {mode}
                                    </button>
                                ))}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-col gap-2.5 pt-1">
                                <button 
                                    onClick={handlePlaceKOT}
                                    className="py-3 w-full bg-slate-800 text-white text-xs font-black rounded-xl hover:bg-slate-900 transition-all uppercase tracking-wider cursor-pointer active:scale-95 text-center"
                                >
                                    {originalOrderId ? '💾 Update KOT (Save Changes)' : '🔥 Place KOT (Send to Kitchen)'}
                                </button>
                                
                                <button 
                                    onClick={handleGenerateBill}
                                    className="py-3 w-full bg-[#f97316] text-white text-xs font-black rounded-xl shadow-md shadow-orange-500/20 hover:bg-[#ea580c] transition-all uppercase tracking-wider cursor-pointer active:scale-95 text-center"
                                >
                                    🧾 Generate Bill & Checkout
                                </button>
                            </div>
                        </div>

                    </div>
                )}

            </div>

            {/* Floating Mobile Cart Banner */}
            {cart.length > 0 && activeTab === 'menu' && (
                <div className="lg:hidden fixed bottom-6 left-4 right-4 z-40 animate-bounce">
                    <button
                        onClick={() => setActiveTab('cart')}
                        className="w-full bg-gradient-to-r from-[#f97316] to-[#ea580c] text-white px-5 py-4 rounded-2xl shadow-xl flex items-center justify-between font-bold text-xs cursor-pointer"
                    >
                        <div className="flex items-center gap-2">
                            <span className="text-sm">🛒</span>
                            <span>{cart.reduce((sum, item) => sum + item.quantity, 0)} Items Added</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-sm">₹{grandTotal}</span>
                            <span className="bg-white/20 px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider">View Cart →</span>
                        </div>
                    </button>
                </div>
            )}

            {/* Elegant Brand Toast Alert popup */}
            {toastMessage && (
                <div className="fixed top-6 right-6 z-50 bg-[#0f172a] text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-800 flex items-center gap-3 animate-fade-in-up font-bold text-xs animate-slide-in">
                    <span className="text-[#f97316]">🍊</span>
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* === LOYALTY MILESTONE ALERTS MODAL POPUP === */}
            {showLoyaltyModal && loyaltyMatchedCustomer && (
                <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-slate-100 p-6 flex flex-col space-y-4 animate-scale-in text-center select-none">
                        <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-3xl mx-auto shadow-inner animate-bounce">
                            🎉
                        </div>
                        
                        <div className="space-y-1">
                            <span className="text-[10px] text-orange-600 font-black uppercase tracking-wider bg-orange-50 px-3 py-1 rounded-full border border-orange-100/50">
                                Loyalty Program Milestone!
                            </span>
                            <h3 className="text-lg font-black text-slate-800 pt-2 leading-tight">
                                {loyaltyMatchedCustomer.name}'s {loyaltyVisitMilestone}th Visit!
                            </h3>
                            <p className="text-xs text-slate-400 font-semibold px-2 mt-1">
                                Customer phone: <span className="font-mono font-bold text-slate-600">{customerPhone}</span>
                            </p>
                        </div>

                        <div className="bg-[#f8fafc] border border-slate-100/60 p-4 rounded-2xl text-left space-y-2.5">
                            <div className="flex justify-between text-xs font-bold text-slate-600">
                                <span>Past Completed Visits:</span>
                                <span className="text-slate-800 font-extrabold">{loyaltyMatchedCustomer.totalOrders || 0} times</span>
                            </div>
                            <div className="flex justify-between text-xs font-bold text-slate-600">
                                <span>Current Visit:</span>
                                <span className="text-orange-600 font-extrabold">{loyaltyVisitMilestone}th Visit (Milestone!)</span>
                            </div>
                            <div className="flex justify-between text-xs font-bold text-slate-600 border-t border-slate-200/50 pt-2.5 mt-1">
                                <span>Available Discount:</span>
                                <span className="text-emerald-600 font-black text-sm">{loyaltyDiscountPercentage}% Off on total bill</span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2 pt-2">
                            <button
                                onClick={() => {
                                    setLoyaltyDiscountApplied(true);
                                    setSelectedDiscountId(''); // Clear other vouchers
                                    setShowLoyaltyModal(false);
                                    setToastMessage(`🎉 Loyalty Discount applied successfully!`);
                                    setTimeout(() => setToastMessage(''), 3000);
                                }}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black py-3.5 px-6 rounded-2xl uppercase tracking-wider shadow-md shadow-emerald-500/20 transform active:scale-95 transition-all cursor-pointer"
                            >
                                Apply {loyaltyDiscountPercentage}% Discount
                            </button>
                            <button
                                onClick={() => setShowLoyaltyModal(false)}
                                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-black py-3 px-6 rounded-2xl uppercase tracking-wider transform active:scale-95 transition-all cursor-pointer"
                            >
                                Skip / No Discount
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}