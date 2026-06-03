import React, { useState, useEffect } from 'react';
import { settingsService, staffService } from '../services/api';

// Sub-Tab Options
const SETTINGS_TABS = [
    { id: 'general', label: 'General Settings' },
    { id: 'discounts', label: 'Discounts & Promo Codes' },
    { id: 'receipt', label: 'Receipt Template' },
    { id: 'payments', label: 'Payment Gateways' },
    { id: 'users', label: 'Users & Permissions' },
    { id: 'backup', label: 'Backup & Danger Zone' },
];

export default function Settings() {
    const [activeTab, setActiveTab] = useState('general');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    
    // Form States
    const [formData, setFormData] = useState({
        restaurantName: 'Tasty Bites Restaurant',
        gstNumber: '22AAAAA0000A1Z5',
        gstPercentage: '5',
        address: '123, Food Street, City, Country',
        phoneNumber: '+91 9876543210',
        footerMessage: 'Thank you! Visit again.',
        currency: 'INR (₹)',
        theme: 'Light',
        loyaltyVisitMilestone: '11',
        loyaltyDiscountPercentage: '10',
        pointsEarningRate: '100',
        pointsRedeemCost: '50',
        includeGST: true,
        // Receipt Configuration
        receiptLogo: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=100&auto=format&fit=crop&q=80',
        receiptHeader: 'Tasty Bites Cafe & Bar',
        showTaxSummary: true,
        showTableInfo: true,
        receiptLayout: '80mm',
        // Payments Configuration
        payCash: true,
        payUPI: true,
        upiId: 'tastybites@okaxis',
        payCard: true,
        cardTerminal: 'Pine Labs',
        payLater: false,
        // Alerts Configuration
        kotSound: true,
        waiterCallSound: true,
        billSettledSound: true,
        lowStockAlert: false,
        pushNotification: false,
    });

    // Staff List State
    const [staffList, setStaffList] = useState([]);
    const [showAddStaffModal, setShowAddStaffModal] = useState(false);
    const [newStaffData, setNewStaffData] = useState({
        name: '',
        phone: '',
        email: '',
        role: 'Waiter',
        shift: 'Morning (6AM-2PM)',
        salary: '18000',
        address: '',
    });

    // Discount List & Form States
    const [discounts, setDiscounts] = useState([
        { id: 1, code: 'WELCOME10', type: 'Percentage', value: 10, minOrder: 100 },
        { id: 2, code: 'FLAT50', type: 'Fixed', value: 50, minOrder: 300 }
    ]);
    const [showDiscountModal, setShowDiscountModal] = useState(false);
    const [discountFormMode, setDiscountFormMode] = useState('add'); // 'add' or 'edit'
    const [selectedDiscountId, setSelectedDiscountId] = useState(null);
    const [discountForm, setDiscountForm] = useState({
        code: '',
        type: 'Percentage',
        value: '10',
        minOrder: '0'
    });

    // Load settings from db.json on mount
    useEffect(() => {
        async function fetchSettings() {
            try {
                const data = await settingsService.getSettings();
                if (data) {
                    setFormData({
                        restaurantName: data.restaurantName || 'Tasty Bites Restaurant',
                        gstNumber: data.gstNumber || '22AAAAA0000A1Z5',
                        gstPercentage: String(data.gstPercentage ?? '5'),
                        address: data.address || '123, Food Street, City, Country',
                        phoneNumber: data.phoneNumber || '+91 9876543210',
                        footerMessage: data.footerMessage || 'Thank you! Visit again.',
                        currency: data.currencySymbol ? `${data.currency} (${data.currencySymbol})` : 'INR (₹)',
                        theme: data.theme || 'Light',
                        receiptLogo: data.receiptLogo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=100&auto=format&fit=crop&q=80',
                        receiptHeader: data.receiptHeader || 'Tasty Bites Cafe & Bar',
                        showTaxSummary: data.showTaxSummary ?? true,
                        showTableInfo: data.showTableInfo ?? true,
                        includeGST: data.includeGST ?? true,
                        receiptLayout: data.receiptLayout || '80mm',
                        payCash: data.payCash ?? true,
                        payUPI: data.payUPI ?? true,
                        upiId: data.upiId || 'tastybites@okaxis',
                        payCard: data.payCard ?? true,
                        cardTerminal: data.cardTerminal || 'Pine Labs',
                        payLater: data.payLater ?? false,
                        kotSound: data.kotSound ?? true,
                        loyaltyVisitMilestone: String(data.loyaltyVisitMilestone ?? '11'),
                        loyaltyDiscountPercentage: String(data.loyaltyDiscountPercentage ?? '10'),
                        pointsEarningRate: String(data.pointsEarningRate ?? '100'),
                        pointsRedeemCost: String(data.pointsRedeemCost ?? '50'),
                        waiterCallSound: data.waiterCallSound ?? true,
                        billSettledSound: data.billSettledSound ?? true,
                        lowStockAlert: data.lowStockAlert ?? false,
                        pushNotification: data.pushNotification ?? false,
                    });
                    if (data.discounts && Array.isArray(data.discounts)) {
                        setDiscounts(data.discounts);
                    }
                }
            } catch (err) {
                console.warn("Could not load backend settings, using defaults.", err);
            } finally {
                setLoading(false);
            }
        }
        fetchSettings();
    }, []);

    // Load staff on switching to Users tab
    useEffect(() => {
        if (activeTab === 'users') {
            loadStaff();
        }
    }, [activeTab]);

    const loadStaff = async () => {
        try {
            const data = await staffService.getStaff();
            setStaffList(data);
        } catch (err) {
            console.error("Failed to load staff list", err);
        }
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleSave = async (e) => {
        if (e) e.preventDefault();
        try {
            setSaving(true);
            
            // Extract symbol from currency
            const currStr = formData.currency;
            let currency = 'INR';
            let currencySymbol = '₹';
            if (currStr.includes('($)')) {
                currency = 'USD';
                currencySymbol = '$';
            } else if (currStr.includes('(€)')) {
                currency = 'EUR';
                currencySymbol = '€';
            }

            const payload = {
                id: 1,
                restaurantName: formData.restaurantName,
                gstNumber: formData.gstNumber,
                gstPercentage: parseFloat(formData.gstPercentage) || 0,
                address: formData.address,
                phoneNumber: formData.phoneNumber,
                footerMessage: formData.footerMessage,
                currency,
                currencySymbol,
                theme: formData.theme,
                receiptLogo: formData.receiptLogo,
                receiptHeader: formData.receiptHeader,
                showTaxSummary: formData.showTaxSummary,
                showTableInfo: formData.showTableInfo,
                includeGST: formData.includeGST,
                receiptLayout: formData.receiptLayout,
                payCash: formData.payCash,
                payUPI: formData.payUPI,
                upiId: formData.upiId,
                payCard: formData.payCard,
                cardTerminal: formData.cardTerminal,
                payLater: formData.payLater,
                kotSound: formData.kotSound,
                waiterCallSound: formData.waiterCallSound,
                billSettledSound: formData.billSettledSound,
                lowStockAlert: formData.lowStockAlert,
                pushNotification: formData.pushNotification,
                discounts, // Sync active promo list to backend settings
                loyaltyVisitMilestone: parseInt(formData.loyaltyVisitMilestone, 10) || 11,
                loyaltyDiscountPercentage: parseFloat(formData.loyaltyDiscountPercentage) || 10,
                pointsEarningRate: parseInt(formData.pointsEarningRate, 10) || 100,
                pointsRedeemCost: parseInt(formData.pointsRedeemCost, 10) || 50,
            };

            await settingsService.updateSettings(payload);
            alert('Settings saved successfully!');
        } catch (err) {
            console.error("Failed to save settings", err);
            alert('Failed to save settings. Please verify the mock-api is running.');
        } finally {
            setSaving(false);
        }
    };

    // Add Staff Handler
    const handleAddStaffSubmit = async (e) => {
        e.preventDefault();
        try {
            await staffService.addStaff({
                ...newStaffData,
                salary: parseFloat(newStaffData.salary) || 12000,
                status: 'Active'
            });
            alert('New staff member added successfully!');
            setShowAddStaffModal(false);
            setNewStaffData({
                name: '',
                phone: '',
                email: '',
                role: 'Waiter',
                shift: 'Morning (6AM-2PM)',
                salary: '18000',
                address: '',
            });
            loadStaff();
        } catch (err) {
            console.error("Failed to add staff member", err);
            alert('Failed to add staff member.');
        }
    };

    // Delete Staff Handler
    const handleDeleteStaff = async (id) => {
        if (!confirm('Are you sure you want to remove this user from the system?')) return;
        try {
            await staffService.deleteStaff(id);
            alert('User removed successfully.');
            loadStaff();
        } catch (err) {
            console.error("Failed to delete staff member", err);
            alert('Failed to remove user.');
        }
    };

    // Discount CRUD Handlers
    const handleAddDiscount = () => {
        setDiscountForm({ code: '', type: 'Percentage', value: '10', minOrder: '0' });
        setDiscountFormMode('add');
        setShowDiscountModal(true);
    };

    const handleEditDiscount = (item) => {
        setDiscountForm({
            code: item.code,
            type: item.type,
            value: String(item.value),
            minOrder: String(item.minOrder)
        });
        setSelectedDiscountId(item.id);
        setDiscountFormMode('edit');
        setShowDiscountModal(true);
    };

    const handleDeleteDiscount = async (id) => {
        if (!confirm('Are you sure you want to remove this discount promo code?')) return;
        const updatedList = discounts.filter(d => d.id !== id);
        setDiscounts(updatedList);
        
        try {
            const settings = await settingsService.getSettings();
            await settingsService.updateSettings({
                ...settings,
                discounts: updatedList
            });
            alert('Discount code removed successfully.');
        } catch (err) {
            console.error("Failed to delete discount", err);
            alert('Discount removed from list, but failed to save to server database.');
        }
    };

    const handleDiscountSubmit = async (e) => {
        e.preventDefault();
        if (!discountForm.code.trim()) {
            alert('Voucher promo code is required!');
            return;
        }

        const promoCode = discountForm.code.trim().toUpperCase();
        let updatedList = [...discounts];

        if (discountFormMode === 'add') {
            if (updatedList.some(d => d.code.toUpperCase() === promoCode)) {
                alert('A promo code with this name already exists!');
                return;
            }
            const newPromo = {
                id: Date.now(),
                code: promoCode,
                type: discountForm.type,
                value: parseFloat(discountForm.value) || 0,
                minOrder: parseFloat(discountForm.minOrder) || 0
            };
            updatedList.push(newPromo);
        } else {
            if (updatedList.some(d => d.id !== selectedDiscountId && d.code.toUpperCase() === promoCode)) {
                alert('Another promo code with this name already exists!');
                return;
            }
            updatedList = updatedList.map(d => d.id === selectedDiscountId ? {
                ...d,
                code: promoCode,
                type: discountForm.type,
                value: parseFloat(discountForm.value) || 0,
                minOrder: parseFloat(discountForm.minOrder) || 0
            } : d);
        }

        setDiscounts(updatedList);
        setShowDiscountModal(false);

        try {
            const settings = await settingsService.getSettings();
            await settingsService.updateSettings({
                ...settings,
                discounts: updatedList
            });
            alert(`Discount code ${discountFormMode === 'add' ? 'created' : 'updated'} successfully!`);
        } catch (err) {
            console.error("Failed to sync discounts to backend", err);
            alert('Local list updated, but failed to sync changes to remote db.json server.');
        }
    };

    // Download dynamic JSON backup of current configurations
    const downloadJSONBackup = () => {
        const fileContent = JSON.stringify(formData, null, 2);
        const blob = new Blob([fileContent], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `RMS-Backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const resetToDefaults = () => {
        if (!confirm('💥 WARNING: Reset to Defaults will clear all active layouts. Do you want to format settings?')) return;
        setFormData({
            restaurantName: 'Tasty Bites Restaurant',
            gstNumber: '22AAAAA0000A1Z5',
            gstPercentage: '5',
            address: '123, Food Street, City, Country',
            phoneNumber: '+91 9876543210',
            footerMessage: 'Thank you! Visit again.',
            currency: 'INR (₹)',
            theme: 'Light',
            receiptLogo: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=100&auto=format&fit=crop&q=80',
            receiptHeader: 'Tasty Bites Cafe & Bar',
            showTaxSummary: true,
            showTableInfo: true,
            includeGST: true,
            receiptLayout: '80mm',
            payCash: true,
            payUPI: true,
            upiId: 'tastybites@okaxis',
            payCard: true,
            cardTerminal: 'Pine Labs',
            payLater: false,
            kotSound: true,
            waiterCallSound: true,
            billSettledSound: true,
            lowStockAlert: false,
            pushNotification: false,
            loyaltyVisitMilestone: '11',
            loyaltyDiscountPercentage: '10',
            pointsEarningRate: '100',
            pointsRedeemCost: '50',
        });
        alert('Settings restored to factory defaults. Click "Save Settings" to confirm.');
    };

    if (loading) {
        return (
            <div className="flex flex-col h-full bg-[#f4f7fe] justify-center items-center py-20">
                <div className="w-10 h-10 border-4 border-[#f97316] border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs font-bold text-gray-400 mt-4 tracking-wider">Loading settings...</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

            {/* Top Header Row */}
            <div className="flex items-center justify-between">
                <div className="flex flex-col">
                    <h2 className="text-xl font-bold text-gray-800">System Settings</h2>
                    <span className="text-[11px] text-gray-400 font-semibold mt-0.5">Manage restaurant defaults, receipts, payment gateways, and staff logs</span>
                </div>
            </div>

            {/* === MAIN CONTENT WRAPPER === */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row flex-1 min-h-[550px] overflow-hidden">

                {/* LEFT NAVIGATION PANEL */}
                <div className="w-full md:w-56 bg-[#f8fafc] border-b md:border-b-0 md:border-r border-gray-100 p-4 space-y-1.5 flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible select-none shrink-0 whitespace-nowrap scrollbar-thin">
                    {SETTINGS_TABS.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full text-left text-xs font-bold px-4 py-3.5 rounded-xl transition-all ${
                                activeTab === tab.id
                                    ? 'bg-[#f97316] text-white shadow-md shadow-orange-500/20'
                                    : 'text-gray-500 hover:bg-slate-100 hover:text-gray-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* RIGHT PANEL: DYNAMIC FORMS VIEW */}
                <div className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-5xl">
                    
                    {/* ── TAB 1: GENERAL SETTINGS ── */}
                    {activeTab === 'general' && (
                        <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
                            <h3 className="text-sm font-bold text-gray-800 border-b border-gray-50 pb-2">Store Configuration</h3>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                <div className="sm:col-span-2 flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Restaurant Name</label>
                                    <input
                                        type="text"
                                        name="restaurantName"
                                        value={formData.restaurantName}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">GST Number</label>
                                    <input
                                        type="text"
                                        name="gstNumber"
                                        value={formData.gstNumber}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Phone Number</label>
                                    <input
                                        type="text"
                                        name="phoneNumber"
                                        value={formData.phoneNumber}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">GST Percentage (%)</label>
                                    <input
                                        type="number"
                                        name="gstPercentage"
                                        value={formData.gstPercentage}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-col space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Store Address</label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleInputChange}
                                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">System Currency</label>
                                    <select
                                        name="currency"
                                        value={formData.currency}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm cursor-pointer"
                                    >
                                        <option value="INR (₹)">INR (₹) - Indian Rupee</option>
                                        <option value="USD ($)">USD ($) - US Dollar</option>
                                        <option value="EUR (€)">EUR (€) - Euro</option>
                                    </select>
                                </div>

                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Theme Preference</label>
                                    <div className="flex items-center gap-6 h-[46px] select-none pl-1">
                                        <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="theme"
                                                value="Light"
                                                checked={formData.theme === 'Light'}
                                                onChange={handleInputChange}
                                                className="w-4 h-4 text-[#f97316] border-gray-300 focus:ring-[#f97316]/20 cursor-pointer"
                                            />
                                            Light Mode
                                        </label>
                                        <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer">
                                            <input
                                                type="radio"
                                                name="theme"
                                                value="Dark"
                                                checked={formData.theme === 'Dark'}
                                                onChange={handleInputChange}
                                                className="w-4 h-4 text-[#f97316] border-gray-300 focus:ring-[#f97316]/20 cursor-pointer"
                                            />
                                            Dark Mode
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <h3 className="text-sm font-bold text-gray-800 border-b border-gray-50 pb-2 pt-4">Customer Loyalty Program</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Loyalty Visit Milestone (e.g. 11th visit)</label>
                                    <input
                                        type="number"
                                        name="loyaltyVisitMilestone"
                                        value={formData.loyaltyVisitMilestone}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Milestone Discount Percentage (%)</label>
                                    <input
                                        type="number"
                                        name="loyaltyDiscountPercentage"
                                        value={formData.loyaltyDiscountPercentage}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">₹ spent for 1 Loyalty Point (e.g. 100)</label>
                                    <input
                                        type="number"
                                        name="pointsEarningRate"
                                        value={formData.pointsEarningRate}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Minimum points required to unlock item redemption (e.g. 50)</label>
                                    <input
                                        type="number"
                                        name="pointsRedeemCost"
                                        value={formData.pointsRedeemCost}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>
                            </div>

                            <div className="pt-4 border-t border-gray-50 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-3.5 px-8 rounded-xl shadow-md shadow-orange-500/10 uppercase tracking-wider active:scale-95 transition-all disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : 'Save General Settings'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* ── TAB 2: DISCOUNTS & PROMO CODES ── */}
                    {activeTab === 'discounts' && (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between border-b border-gray-50 pb-3">
                                <div className="flex flex-col">
                                    <h3 className="text-sm font-bold text-gray-800">Discounts & Promo Codes</h3>
                                    <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Manage customer promo codes, discount percentages, and flat off rules</span>
                                </div>
                                <button
                                    onClick={handleAddDiscount}
                                    className="bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-2.5 px-5 rounded-xl shadow-sm transition-all uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                                >
                                    <span>+</span> Add Discount Code
                                </button>
                            </div>

                            {/* Discounts Table */}
                            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                                <table className="w-full text-left border-collapse text-[11px] font-semibold text-gray-600">
                                    <thead className="bg-[#f8fafc] border-b border-gray-100 text-[9px] text-gray-400 uppercase tracking-wider">
                                        <tr>
                                            <th className="py-3 px-4">Voucher Code</th>
                                            <th className="py-3 px-4">Discount Type</th>
                                            <th className="py-3 px-4">Reduction Value</th>
                                            <th className="py-3 px-4">Min. Order Limit</th>
                                            <th className="py-3 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {discounts.length > 0 ? (
                                            discounts.map((item) => (
                                                <tr key={item.id} className="hover:bg-gray-50/40 transition-colors">
                                                    <td className="py-3 px-4">
                                                        <span className="bg-orange-50 text-orange-600 font-black px-2.5 py-1 rounded-lg text-xs border border-orange-100 tracking-wider">
                                                            {item.code}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <span className={`px-2 py-0.5 text-[9px] font-black rounded-md ${
                                                            item.type === 'Percentage' ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
                                                        }`}>
                                                            {item.type}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 font-bold text-gray-800">
                                                        {item.type === 'Percentage' ? `${item.value}% Off` : `₹ ${item.value} Flat`}
                                                    </td>
                                                    <td className="py-3 px-4 font-bold text-gray-400">
                                                        {item.minOrder > 0 ? `₹ ${item.minOrder}` : 'No Limit'}
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <button
                                                            onClick={() => handleEditDiscount(item)}
                                                            className="text-blue-500 hover:text-blue-700 font-extrabold text-[10px] uppercase tracking-wide cursor-pointer"
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteDiscount(item.id)}
                                                            className="text-red-500 hover:text-red-700 font-extrabold text-[10px] uppercase ml-3 tracking-wide cursor-pointer"
                                                        >
                                                            Remove
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="5" className="py-8 text-center text-gray-400 font-bold">No promo codes registered. Click "+ Add Discount Code" to create one.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* DYNAMIC ADD/EDIT DISCOUNT MODAL POPUP */}
                            {showDiscountModal && (
                                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 p-6 flex flex-col space-y-4 animate-scale-in">
                                        <div className="flex items-center justify-between border-b border-gray-50 pb-2">
                                            <h4 className="text-sm font-bold text-gray-800">
                                                {discountFormMode === 'add' ? 'Create Promo Voucher' : 'Update Promo Voucher'}
                                            </h4>
                                            <button onClick={() => setShowDiscountModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-lg leading-none cursor-pointer">×</button>
                                        </div>

                                        <form onSubmit={handleDiscountSubmit} className="space-y-4 text-left">
                                            <div className="flex flex-col space-y-1">
                                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Promo Code Name</label>
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="E.G. FESTIVE50"
                                                    value={discountForm.code}
                                                    onChange={(e) => setDiscountForm(prev => ({ ...prev, code: e.target.value }))}
                                                    className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-black text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 uppercase"
                                                />
                                            </div>

                                            <div className="flex flex-col space-y-1">
                                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Reduction Type</label>
                                                <select
                                                    value={discountForm.type}
                                                    onChange={(e) => setDiscountForm(prev => ({ ...prev, type: e.target.value }))}
                                                    className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer"
                                                >
                                                    <option value="Percentage">Percentage (% Off)</option>
                                                    <option value="Fixed">Fixed Amount (₹ Off)</option>
                                                </select>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                                                        {discountForm.type === 'Percentage' ? 'Discount Value (%)' : 'Discount Value (₹)'}
                                                    </label>
                                                    <input
                                                        type="number"
                                                        required
                                                        min="0"
                                                        value={discountForm.value}
                                                        onChange={(e) => setDiscountForm(prev => ({ ...prev, value: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20"
                                                    />
                                                </div>
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Min Order (₹)</label>
                                                    <input
                                                        type="number"
                                                        required
                                                        min="0"
                                                        value={discountForm.minOrder}
                                                        onChange={(e) => setDiscountForm(prev => ({ ...prev, minOrder: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20"
                                                    />
                                                </div>
                                            </div>

                                            <button
                                                type="submit"
                                                className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-3 px-6 rounded-xl uppercase tracking-wider active:scale-95 transition-all mt-4 cursor-pointer"
                                            >
                                                {discountFormMode === 'add' ? 'Create voucher code' : 'Save changes'}
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── TAB 3: RECEIPT TEMPLATE WITH REAL-TIME PREVIEW ── */}
                    {activeTab === 'receipt' && (
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                            
                            {/* Receipt Config Form */}
                            <form onSubmit={handleSave} className="lg:col-span-3 space-y-6">
                                <h3 className="text-sm font-bold text-gray-800 border-b border-gray-50 pb-2">Thermal Print Configuration</h3>
                                
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Receipt Logo Image URL</label>
                                    <input
                                        type="text"
                                        name="receiptLogo"
                                        value={formData.receiptLogo}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>

                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Receipt Header Text</label>
                                    <input
                                        type="text"
                                        name="receiptHeader"
                                        value={formData.receiptHeader}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>

                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Receipt Footer Greetings</label>
                                    <input
                                        type="text"
                                        name="footerMessage"
                                        value={formData.footerMessage}
                                        onChange={handleInputChange}
                                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="flex flex-col space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Layout Standard Width</label>
                                        <select
                                            name="receiptLayout"
                                            value={formData.receiptLayout}
                                            onChange={handleInputChange}
                                            className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 focus:border-[#f97316] shadow-sm cursor-pointer"
                                        >
                                            <option value="80mm">Standard 80mm (Thermal POS)</option>
                                            <option value="58mm">Compact 58mm (Handheld POS)</option>
                                            <option value="A4">A4 Full Layout Invoice</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col space-y-3 pt-3 pl-1">
                                        <label className="flex items-center gap-2.5 text-xs font-bold text-gray-600 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                name="includeGST"
                                                checked={formData.includeGST}
                                                onChange={handleInputChange}
                                                className="w-4 h-4 text-[#f97316] rounded border-gray-300 focus:ring-[#f97316]/20 cursor-pointer"
                                            />
                                            Include GST / Tax on Bill
                                        </label>
                                        <label className="flex items-center gap-2.5 text-xs font-bold text-gray-600 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                name="showTaxSummary"
                                                checked={formData.showTaxSummary}
                                                disabled={!formData.includeGST}
                                                onChange={handleInputChange}
                                                className="w-4 h-4 text-[#f97316] rounded border-gray-300 focus:ring-[#f97316]/20 cursor-pointer disabled:opacity-40"
                                            />
                                            Print Detailed GST Breakdown
                                        </label>
                                        <label className="flex items-center gap-2.5 text-xs font-bold text-gray-600 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                name="showTableInfo"
                                                checked={formData.showTableInfo}
                                                onChange={handleInputChange}
                                                className="w-4 h-4 text-[#f97316] rounded border-gray-300 focus:ring-[#f97316]/20 cursor-pointer"
                                            />
                                            Print Table & Waiter Info
                                        </label>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-gray-50 flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-3.5 px-8 rounded-xl shadow-md shadow-orange-500/10 uppercase tracking-wider active:scale-95 transition-all disabled:opacity-50"
                                    >
                                        {saving ? 'Saving...' : 'Save Receipt Settings'}
                                    </button>
                                </div>
                            </form>

                            {/* Live Thermal Receipt Preview */}
                            <div className="lg:col-span-2 flex flex-col items-center">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Live Receipt Preview</span>
                                
                                <div className="w-full max-w-[260px] bg-white border border-gray-200 shadow-lg rounded-sm p-4 text-[11px] font-mono text-gray-700 flex flex-col relative select-none">
                                    {/* Dotted border indicators */}
                                    <div className="absolute top-0 left-0 right-0 border-t border-dashed border-gray-300"></div>
                                    <div className="absolute bottom-0 left-0 right-0 border-b border-dashed border-gray-300"></div>

                                    {/* Logo */}
                                    {formData.receiptLogo && (
                                        <img
                                            src={formData.receiptLogo}
                                            alt="receipt-logo"
                                            className="w-10 h-10 object-contain rounded-full mx-auto mb-2 opacity-80"
                                            onError={(e) => { e.target.style.display = 'none'; }}
                                        />
                                    )}

                                    {/* Header */}
                                    <h4 className="text-center font-bold text-gray-900 leading-tight uppercase">{formData.receiptHeader}</h4>
                                    <span className="text-center text-[9px] text-gray-400 mt-0.5">{formData.address}</span>
                                    <span className="text-center text-[9px] text-gray-400">Ph: {formData.phoneNumber}</span>
                                    {formData.includeGST && (
                                        <span className="text-center text-[8px] text-gray-400 font-bold uppercase mt-1">GSTIN: {formData.gstNumber}</span>
                                    )}

                                    <div className="border-b border-dashed border-gray-200 my-2"></div>

                                    {/* Table / Order Meta */}
                                    {formData.showTableInfo && (
                                        <div className="flex justify-between text-[9px] text-gray-500 mb-1">
                                            <span>Table: Table 3 (Dine In)</span>
                                            <span>Waiter: Sunita Y.</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-[9px] text-gray-500 mb-1">
                                        <span>Date: 28-05-2026 12:45 PM</span>
                                        <span>Order: #1032</span>
                                    </div>

                                    <div className="border-b border-dashed border-gray-200 my-2"></div>

                                    {/* Items Grid */}
                                    <div className="space-y-1 text-gray-800 text-[10px]">
                                        <div className="flex justify-between">
                                            <span>1 x Paneer Tikka Masala</span>
                                            <span>₹ 280.00</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>1 x Farm House Pizza</span>
                                            <span>₹ 360.00</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>2 x Classic Mojito</span>
                                            <span>₹ 240.00</span>
                                        </div>
                                    </div>

                                    <div className="border-b border-dashed border-gray-200 my-2"></div>

                                    {/* Bill Summary */}
                                    <div className="space-y-0.5 text-gray-800 text-[10px] pr-1">
                                        <div className="flex justify-between text-gray-500">
                                            <span>Subtotal:</span>
                                            <span>₹ 880.00</span>
                                        </div>
                                        {formData.includeGST && formData.showTaxSummary && (
                                            <div className="flex justify-between text-gray-500">
                                                <span>CGST ({parseFloat(formData.gstPercentage)/2}%):</span>
                                                <span>₹ {(880 * parseFloat(formData.gstPercentage) / 200).toFixed(2)}</span>
                                            </div>
                                        )}
                                        {formData.includeGST && formData.showTaxSummary && (
                                            <div className="flex justify-between text-gray-500">
                                                <span>SGST ({parseFloat(formData.gstPercentage)/2}%):</span>
                                                <span>₹ {(880 * parseFloat(formData.gstPercentage) / 200).toFixed(2)}</span>
                                            </div>
                                        )}
                                        <div className="flex justify-between font-bold text-gray-900 text-xs border-t border-dotted border-gray-300 pt-1 mt-1">
                                            <span>Grand Total:</span>
                                            <span>
                                                ₹ {formData.includeGST 
                                                    ? Math.round(880 * (1 + parseFloat(formData.gstPercentage)/100)).toFixed(2)
                                                    : '880.00'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="border-b border-dashed border-gray-200 my-2"></div>

                                    {/* Footer */}
                                    <span className="text-center font-bold text-[9px] uppercase tracking-wider text-gray-500 mt-1">{formData.footerMessage}</span>
                                    <span className="text-center text-[7px] text-gray-400 mt-2">Powered by POS RMS</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── TAB 3: PAYMENT GATEWAYS ── */}
                    {activeTab === 'payments' && (
                        <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
                            <h3 className="text-sm font-bold text-gray-800 border-b border-gray-50 pb-2">Active Bill Settlement Gateways</h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 select-none">
                                
                                {/* Option 1: Cash */}
                                <div className={`p-4 border rounded-2xl flex items-start gap-3.5 transition-all ${
                                    formData.payCash ? 'border-orange-200 bg-orange-50/10' : 'border-gray-100 bg-white'
                                }`}>
                                    <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5 font-bold">💵</div>
                                    <div className="flex-1 flex flex-col space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-gray-800">Cash Settlement</span>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    name="payCash"
                                                    checked={formData.payCash}
                                                    onChange={handleInputChange}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-8 h-4.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#f97316]"></div>
                                            </label>
                                        </div>
                                        <span className="text-[10px] text-gray-400 leading-normal font-semibold">Enable cash checkout desk. Generates manual physical cash drawer calculations.</span>
                                    </div>
                                </div>

                                {/* Option 2: UPI / QR Pay */}
                                <div className={`p-4 border rounded-2xl flex flex-col gap-3.5 transition-all ${
                                    formData.payUPI ? 'border-orange-200 bg-orange-50/10' : 'border-gray-100 bg-white'
                                }`}>
                                    <div className="flex items-start gap-3.5">
                                        <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5 font-bold">⚡</div>
                                        <div className="flex-1 flex flex-col space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-gray-800">UPI Payments & QR</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        name="payUPI"
                                                        checked={formData.payUPI}
                                                        onChange={handleInputChange}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-8 h-4.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#f97316]"></div>
                                                </label>
                                            </div>
                                            <span className="text-[10px] text-gray-400 leading-normal font-semibold">Render live dynamic UPI QR codes inside diner phone menus & checkout screens.</span>
                                        </div>
                                    </div>

                                    {formData.payUPI && (
                                        <div className="flex flex-col space-y-1.5 pl-1 border-t border-gray-100 pt-3 animate-fade-in">
                                            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Merchant UPI ID (GPay/PhonePe/BHIM)</label>
                                            <input
                                                type="text"
                                                name="upiId"
                                                value={formData.upiId}
                                                onChange={handleInputChange}
                                                placeholder="e.g. tastybites@okaxis"
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 shadow-sm"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Option 3: POS Card Terminals */}
                                <div className={`p-4 border rounded-2xl flex flex-col gap-3.5 transition-all ${
                                    formData.payCard ? 'border-orange-200 bg-orange-50/10' : 'border-gray-100 bg-white'
                                }`}>
                                    <div className="flex items-start gap-3.5">
                                        <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 font-bold">💳</div>
                                        <div className="flex-1 flex flex-col space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-gray-800">Card Terminals</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        name="payCard"
                                                        checked={formData.payCard}
                                                        onChange={handleInputChange}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-8 h-4.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#f97316]"></div>
                                                </label>
                                            </div>
                                            <span className="text-[10px] text-gray-400 leading-normal font-semibold">Enable credit/debit card swipe settlements. Syncs with external card scanners.</span>
                                        </div>
                                    </div>

                                    {formData.payCard && (
                                        <div className="flex flex-col space-y-1.5 pl-1 border-t border-gray-100 pt-3 animate-fade-in">
                                            <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">POS Hardware Terminal Integrator</label>
                                            <select
                                                name="cardTerminal"
                                                value={formData.cardTerminal}
                                                onChange={handleInputChange}
                                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer"
                                            >
                                                <option value="Pine Labs">Pine Labs Cloud POS</option>
                                                <option value="Mswipe">Mswipe Bluetooth Terminal</option>
                                                <option value="Razorpay">Razorpay Smart POS</option>
                                                <option value="StandAlone">Standalone terminal (No API sync)</option>
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {/* Option 4: Pay Later (Credit Ledger) */}
                                <div className={`p-4 border rounded-2xl flex items-start gap-3.5 transition-all ${
                                    formData.payLater ? 'border-orange-200 bg-orange-50/10' : 'border-gray-100 bg-white'
                                }`}>
                                    <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 mt-0.5 font-bold">📓</div>
                                    <div className="flex-1 flex flex-col space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-gray-800">Dine-in Credit Ledger</span>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    name="payLater"
                                                    checked={formData.payLater}
                                                    onChange={handleInputChange}
                                                    className="sr-only peer"
                                                />
                                                <div className="w-8 h-4.5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-[#f97316]"></div>
                                            </label>
                                        </div>
                                        <span className="text-[10px] text-gray-400 leading-normal font-semibold">Allow loyal customers/VIPs to bill orders to personal accounts to settle balances at end of month.</span>
                                    </div>
                                </div>

                            </div>

                            <div className="pt-4 border-t border-gray-50 flex justify-end">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-3.5 px-8 rounded-xl shadow-md shadow-orange-500/10 uppercase tracking-wider active:scale-95 transition-all disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : 'Save Payment Gateways'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* ── TAB 4: USERS & ACCESS PERMISSIONS (LIVE STAFF) ── */}
                    {activeTab === 'users' && (
                        <div className="space-y-6">
                            
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-50 pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-gray-800">User Access Credentials</h3>
                                    <span className="text-[10px] text-gray-400 font-semibold mt-0.5">List of staff members allowed to log in and update status registers</span>
                                </div>
                                <button
                                    onClick={() => setShowAddStaffModal(true)}
                                    className="bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-2.5 px-4 rounded-xl shadow-sm transition-all"
                                >
                                    ➕ Register New User
                                </button>
                            </div>

                            {/* Staff List Table */}
                            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                                <table className="w-full text-left border-collapse text-[11px] font-semibold text-gray-600">
                                    <thead className="bg-[#f8fafc] border-b border-gray-100 text-[9px] text-gray-400 uppercase tracking-wider">
                                        <tr>
                                            <th className="py-3 px-4">User Name</th>
                                            <th className="py-3 px-4">Role/Access</th>
                                            <th className="py-3 px-4">Contact Phone</th>
                                            <th className="py-3 px-4">Active Shift</th>
                                            <th className="py-3 px-4 text-center">Status</th>
                                            <th className="py-3 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {staffList.length > 0 ? (
                                            staffList.map((member) => (
                                                <tr key={member.id} className="hover:bg-gray-50/40 transition-colors">
                                                    <td className="py-3 px-4 font-bold text-gray-800">{member.name}</td>
                                                    <td className="py-3 px-4">
                                                        <span className={`px-2 py-0.5 text-[9px] font-black rounded-md ${
                                                            member.role === 'Admin' ? 'bg-red-50 text-red-600' :
                                                            member.role === 'Manager' ? 'bg-indigo-50 text-indigo-600' :
                                                            member.role === 'Chef' ? 'bg-emerald-50 text-emerald-600' :
                                                            member.role === 'Waiter' ? 'bg-blue-50 text-blue-600' :
                                                            'bg-amber-50 text-amber-600'
                                                        }`}>
                                                            {member.role}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 font-mono font-bold text-gray-500">{member.phone}</td>
                                                    <td className="py-3 px-4 font-bold text-gray-400">{member.shift}</td>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className={`w-2 h-2 rounded-full inline-block ${
                                                            member.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300'
                                                        }`}></span>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <button
                                                            onClick={() => handleDeleteStaff(member.id)}
                                                            className="text-red-500 hover:text-red-700 font-extrabold text-[10px] uppercase ml-3 tracking-wide"
                                                        >
                                                            Remove
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="6" className="py-8 text-center text-gray-400 font-bold">No active users loaded. Make sure mock-api is running.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* ADD NEW USER MODAL POPUP */}
                            {showAddStaffModal && (
                                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                                    <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 p-6 flex flex-col space-y-4 animate-scale-in">
                                        <div className="flex items-center justify-between border-b border-gray-50 pb-2">
                                            <h4 className="text-sm font-bold text-gray-800">Register Staff Member</h4>
                                            <button onClick={() => setShowAddStaffModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-lg leading-none">×</button>
                                        </div>

                                        <form onSubmit={handleAddStaffSubmit} className="space-y-4 text-left">
                                            <div className="flex flex-col space-y-1">
                                                <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Full Name</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={newStaffData.name}
                                                    onChange={(e) => setNewStaffData(prev => ({ ...prev, name: e.target.value }))}
                                                    className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20"
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Phone Number</label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={newStaffData.phone}
                                                        onChange={(e) => setNewStaffData(prev => ({ ...prev, phone: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-850 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20"
                                                    />
                                                </div>
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Base Salary (₹)</label>
                                                    <input
                                                        type="number"
                                                        required
                                                        value={newStaffData.salary}
                                                        onChange={(e) => setNewStaffData(prev => ({ ...prev, salary: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-850 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Access Role</label>
                                                    <select
                                                        value={newStaffData.role}
                                                        onChange={(e) => setNewStaffData(prev => ({ ...prev, role: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer"
                                                    >
                                                        <option value="Waiter">Waiter</option>
                                                        <option value="Chef">Chef</option>
                                                        <option value="Cashier">Cashier</option>
                                                        <option value="Manager">Manager</option>
                                                        <option value="Admin">Admin</option>
                                                    </select>
                                                </div>
                                                <div className="flex flex-col space-y-1">
                                                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Work Shift</label>
                                                    <select
                                                        value={newStaffData.shift}
                                                        onChange={(e) => setNewStaffData(prev => ({ ...prev, shift: e.target.value }))}
                                                        className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer"
                                                    >
                                                        <option value="Morning (6AM-2PM)">Morning (6AM-2PM)</option>
                                                        <option value="Afternoon (2PM-10PM)">Afternoon (2PM-10PM)</option>
                                                        <option value="Night (10PM-6AM)">Night (10PM-6AM)</option>
                                                        <option value="Full Day">Full Day</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <button
                                                type="submit"
                                                className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white text-[10px] font-black py-3 px-6 rounded-xl uppercase tracking-wider active:scale-95 transition-all mt-4"
                                            >
                                                Register & Authorize staff
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )}

                        </div>
                    )}

                    {/* ── TAB 5: BACKUP & Danger Zone ── */}
                    {activeTab === 'backup' && (
                        <div className="space-y-6 max-w-3xl">
                            <h3 className="text-sm font-bold text-gray-800 border-b border-gray-50 pb-2">Database Backup & Recovery</h3>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                
                                {/* Backup Download Card */}
                                <div className="p-5 border border-gray-100 rounded-2xl bg-white flex flex-col justify-between space-y-4">
                                    <div className="flex flex-col space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">📤</span>
                                            <span className="text-xs font-bold text-gray-800">Export System Configuration</span>
                                        </div>
                                        <span className="text-[10px] text-gray-400 leading-normal font-semibold">
                                            Save a local copy of your settings array, print layouts, and gateway profiles.
                                        </span>
                                    </div>
                                    <button
                                        onClick={downloadJSONBackup}
                                        className="w-full bg-slate-100 hover:bg-slate-200 text-gray-700 text-[10px] font-black py-3 rounded-xl transition-all uppercase tracking-wider"
                                    >
                                        Download Settings Backup (.json)
                                    </button>
                                </div>

                                {/* Restore Database Card */}
                                <div className="p-5 border border-gray-100 rounded-2xl bg-white flex flex-col justify-between space-y-4">
                                    <div className="flex flex-col space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">📥</span>
                                            <span className="text-xs font-bold text-gray-800">Restore System Backup</span>
                                        </div>
                                        <span className="text-[10px] text-gray-400 leading-normal font-semibold">
                                            Import layout parameters and store config keys directly from a saved backup file.
                                        </span>
                                    </div>
                                    <label className="w-full bg-slate-100 hover:bg-slate-200 text-gray-700 text-[10px] font-black py-3 rounded-xl transition-all uppercase tracking-wider text-center cursor-pointer border border-dashed border-gray-300">
                                        Select file & Restore
                                        <input
                                            type="file"
                                            accept=".json"
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (!file) return;
                                                const reader = new FileReader();
                                                reader.onload = (event) => {
                                                    try {
                                                        const parsed = JSON.parse(event.target.result);
                                                        setFormData(prev => ({ ...prev, ...parsed }));
                                                        alert('Configurations uploaded successfully! Please save settings to write updates to db.json');
                                                    } catch {
                                                        alert('Invalid JSON backup file.');
                                                    }
                                                };
                                                reader.readAsText(file);
                                            }}
                                            className="hidden"
                                        />
                                    </label>
                                </div>

                            </div>

                            {/* Danger zone */}
                            <div className="p-5 border border-red-100 bg-red-50/10 rounded-2xl flex flex-col space-y-4 mt-8">
                                <div className="flex flex-col space-y-1">
                                    <div className="flex items-center gap-2 text-red-600 font-extrabold text-xs">
                                        <span>⚠️</span>
                                        <span>System Danger Zone</span>
                                    </div>
                                    <span className="text-[10px] text-gray-400 leading-normal font-semibold">
                                        Actions performed here are permanent and cannot be undone. Always download a local backup copy first.
                                    </span>
                                </div>
                                <div className="flex justify-start">
                                    <button
                                        onClick={resetToDefaults}
                                        className="bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-black py-3 px-6 rounded-xl transition-all uppercase tracking-wider"
                                    >
                                        💥 Reset Settings to Defaults
                                    </button>
                                </div>
                            </div>

                        </div>
                    )}

                </div>
            </div>

        </div>
    );
}