import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// src/pages/ से सभी कंपोनेंट्स को इम्पोर्ट करना
import Login from '../pages/Login'; // मान लेते हैं कि आपका फाइल का नाम Login.jsx है
import Dashboard from '../pages/Dashboard';
import PosBilling from '../pages/POSBilling';
import TableManagement from '../pages/Tables';
import OrdersManagement from '../pages/Orders';
import KitchenDisplay from '../pages/KitchenDisplay';
import MenuManagement from '../pages/Menu';
import CustomersManagement from '../pages/Customer';
import ReportsAnalytics from '../pages/Reports';
import Settings from '../pages/Settings';
import ReceiptPreview from '../pages/Receipt';
import StaffManagement from '../pages/Staff';
import CustomerMenu from '../pages/CustomerMenu';
import StudentVerification from '../pages/StudentVerification';

// लेआउट इम्पोर्ट (जहां Sidebar और Header सेट होगा)
import MainLayout from '../layouts/MainLayout';
import ProtectedRoute from '../components/ProtectedRoute';
import DefaultRedirect from '../components/DefaultRedirect';

export default function AppRoutes() {
    return (
        <Routes>
            {/* Public Routes (इसके साथ Sidebar नहीं दिखेगा) */}
            <Route path="/login" element={<Login />} />
            <Route path="/customer-menu" element={<CustomerMenu />} />

            {/* Protected/Dashboard Routes (इन सब पेजों पर Sidebar दिखेगा) */}
            <Route path="/" element={
                <ProtectedRoute>
                    <MainLayout />
                </ProtectedRoute>
            }>
                {/* डिफ़ॉल्ट रूप से लॉगिन या डैशबोर्ड पर भेजें */}
                <Route index element={<DefaultRedirect />} />

                <Route path="dashboard" element={<Dashboard />} />
                <Route path="pos-billing" element={<PosBilling />} />
                <Route path="tables" element={<TableManagement />} />
                <Route path="orders" element={<OrdersManagement />} />
                <Route path="kitchen" element={<KitchenDisplay />} />
                <Route path="menu" element={<MenuManagement />} />
                <Route path="customers" element={<CustomersManagement />} />
                <Route path="reports" element={<ReportsAnalytics />} />
                <Route path="settings" element={<Settings />} />
                <Route path="receipt-preview" element={<ReceiptPreview />} />
                <Route path="staff" element={<StaffManagement />} />
                <Route path="student-verification" element={<StudentVerification />} />
            </Route>

            {/* 404 Route */}
            <Route path="*" element={<div className="p-8 text-center font-bold text-gray-500">404 - Page Not Found</div>} />
        </Routes>
    );
}