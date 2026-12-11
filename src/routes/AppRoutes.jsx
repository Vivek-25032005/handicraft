import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Public Auth Pages (Lazy Loaded)
const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const CustomerMenu = lazy(() => import('../pages/CustomerMenu'));

// Core & Manufacturing ERP Pages (Code-Split on Demand)
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Products = lazy(() => import('../pages/Products'));
const RawMaterials = lazy(() => import('../pages/RawMaterials'));
const Suppliers = lazy(() => import('../pages/Suppliers'));
const Warehouses = lazy(() => import('../pages/Warehouses'));
const Inventory = lazy(() => import('../pages/Inventory'));
const BOMManagement = lazy(() => import('../pages/BOM'));

// Phase 4 Manufacturing Operations (Lazy Loaded)
const ProductionDashboard = lazy(() => import('../pages/ProductionDashboard'));
const ProductionOrders = lazy(() => import('../pages/ProductionOrders'));
const ShopFloorBoard = lazy(() => import('../pages/ShopFloorBoard'));
const Artisans = lazy(() => import('../pages/Artisans'));
const JobWork = lazy(() => import('../pages/JobWork'));
const QualityControl = lazy(() => import('../pages/QualityControl'));
const FinishedGoods = lazy(() => import('../pages/FinishedGoods'));
const ProductionCosting = lazy(() => import('../pages/ProductionCosting'));

// Phase 5 Procurement & Sales ERP (Lazy Loaded)
const Purchases = lazy(() => import('../pages/Purchases'));
const Buyers = lazy(() => import('../pages/Buyers'));
const Quotations = lazy(() => import('../pages/Quotations'));
const SalesOrders = lazy(() => import('../pages/SalesOrders'));
const Invoices = lazy(() => import('../pages/Invoices'));
const PackingLists = lazy(() => import('../pages/PackingLists'));
const Dispatch = lazy(() => import('../pages/Dispatch'));
const Payments = lazy(() => import('../pages/Payments'));

// Phase 6 Commercialization, Analytics & Super Admin (Lazy Loaded)
const ManufacturingReports = lazy(() => import('../pages/ManufacturingReports'));
const SubscriptionPlans = lazy(() => import('../pages/SubscriptionPlans'));
const PlatformSuperAdmin = lazy(() => import('../pages/PlatformSuperAdmin'));

// Legacy compatibility routes
const PosBilling = lazy(() => import('../pages/POSBilling'));
const OrdersManagement = lazy(() => import('../pages/Orders'));
const KitchenDisplay = lazy(() => import('../pages/KitchenDisplay'));
const MenuManagement = lazy(() => import('../pages/Menu'));
const CustomersManagement = lazy(() => import('../pages/Customer'));
const ReportsAnalytics = lazy(() => import('../pages/Reports'));
const Settings = lazy(() => import('../pages/Settings'));
const ReceiptPreview = lazy(() => import('../pages/Receipt'));
const StaffManagement = lazy(() => import('../pages/Staff'));
const TableManagement = lazy(() => import('../pages/Tables'));
const StudentVerification = lazy(() => import('../pages/StudentVerification'));

// Layout & Protected Guards
import MainLayout from '../layouts/MainLayout';
import ProtectedRoute from '../components/ProtectedRoute';
import DefaultRedirect from '../components/DefaultRedirect';

// Clean Minimal Route Loading Fallback
function PageLoadingFallback() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
        <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-widest">
          Loading Module...
        </span>
      </div>
    </div>
  );
}

export default function AppRoutes() {
    return (
        <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
                {/* ── Public Auth Routes ── */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                {/* Public Customer Preview */}
                <Route path="/customer-menu" element={<CustomerMenu />} />

                {/* ── Multi-Tenant Protected Application Routes ── */}
                <Route path="/" element={
                    <ProtectedRoute>
                        <MainLayout />
                    </ProtectedRoute>
                }>
                    {/* Dynamic landing redirect based on user role */}
                    <Route index element={<DefaultRedirect />} />

                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="products" element={<Products />} />
                    <Route path="raw-materials" element={<RawMaterials />} />
                    <Route path="suppliers" element={<Suppliers />} />
                    <Route path="warehouses" element={<Warehouses />} />
                    <Route path="inventory" element={<Inventory />} />
                    <Route path="bom" element={<BOMManagement />} />

                    {/* Phase 4 Manufacturing Modules */}
                    <Route path="production-dashboard" element={<ProductionDashboard />} />
                    <Route path="production-orders" element={<ProductionOrders />} />
                    <Route path="shop-floor" element={<ShopFloorBoard />} />
                    <Route path="artisans" element={<Artisans />} />
                    <Route path="job-work" element={<JobWork />} />
                    <Route path="quality-control" element={<QualityControl />} />
                    <Route path="finished-goods" element={<FinishedGoods />} />
                    <Route path="production-costing" element={<ProductionCosting />} />

                    {/* Phase 5 Procurement & Sales ERP Modules */}
                    <Route path="purchases" element={<Purchases />} />
                    <Route path="buyers" element={<Buyers />} />
                    <Route path="quotations" element={<Quotations />} />
                    <Route path="sales-orders" element={<SalesOrders />} />
                    <Route path="invoices" element={<Invoices />} />
                    <Route path="packing-lists" element={<PackingLists />} />
                    <Route path="dispatch" element={<Dispatch />} />
                    <Route path="payments" element={<Payments />} />

                    {/* Phase 6 Commercialization & Platform Oversight */}
                    <Route path="manufacturing-reports" element={<ManufacturingReports />} />
                    <Route path="subscription-plans" element={<SubscriptionPlans />} />
                    <Route path="platform-admin" element={<PlatformSuperAdmin />} />

                    {/* Secondary & Backwards-Compatible Views */}
                    <Route path="pos-billing" element={<PosBilling />} />
                    <Route path="orders" element={<OrdersManagement />} />
                    <Route path="kitchen" element={<KitchenDisplay />} />
                    <Route path="menu" element={<MenuManagement />} />
                    <Route path="customers" element={<CustomersManagement />} />
                    <Route path="reports" element={<ReportsAnalytics />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="receipt-preview" element={<ReceiptPreview />} />
                    <Route path="staff" element={<StaffManagement />} />
                    <Route path="tables" element={<TableManagement />} />
                    <Route path="student-verification" element={<StudentVerification />} />
                </Route>

                {/* 404 Route */}
                <Route path="*" element={
                    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white">
                        <div className="text-4xl mb-2">🔍</div>
                        <h1 className="text-2xl font-black text-slate-100">404 — Page Not Found</h1>
                        <p className="text-xs text-slate-400 mt-1 mb-6">The workspace module you requested does not exist.</p>
                        <a href="/dashboard" className="px-5 py-2.5 rounded-xl bg-orange-500 text-white font-bold text-xs uppercase tracking-wider">
                            Return to Dashboard
                        </a>
                    </div>
                } />
            </Routes>
        </Suspense>
    );
}