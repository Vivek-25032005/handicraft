import React, { useState, useEffect } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import Sidebar from "./Sidebar";
import NotificationBell from "../components/NotificationBell";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";

/**
 * Complete Route Title & Metadata Dictionary
 */
const PAGE_TITLES = {
  "/dashboard": { title: "Manufacturing Dashboard", subtitle: "Real-time production, sales & operations overview", category: "Overview" },
  "/production-dashboard": { title: "Manufacturing Command Hub", subtitle: "Real-time plant output, stages & shop-floor throughput", category: "Overview" },
  "/products": { title: "Product Master", subtitle: "Finished goods catalog, specifications & HSN tax codes", category: "Masters" },
  "/raw-materials": { title: "Raw Materials", subtitle: "Timber, brass, lacquer & consumable inventory", category: "Masters" },
  "/suppliers": { title: "Suppliers Directory", subtitle: "Raw material vendors, payment terms & procurement contacts", category: "Masters" },
  "/buyers": { title: "Buyer & Customer CRM", subtitle: "Domestic wholesale clients & international export buyers", category: "Masters" },
  "/warehouses": { title: "Warehouses & Locations", subtitle: "Stock facilities, bin allocations & storage capacity", category: "Masters" },
  "/artisans": { title: "Artisans & Karigars", subtitle: "Master craftsmen roster, specialties & piece-rate wages", category: "Masters" },
  "/inventory": { title: "Inventory & Stock Valuation", subtitle: "Real-time stock on hand, valuation & minimum reorder levels", category: "Masters" },
  "/purchases": { title: "Purchases & Goods Receipt (GRN)", subtitle: "Purchase orders, delivery inspections & vendor invoices", category: "Procurement" },
  "/bom": { title: "Bill of Materials (BOM)", subtitle: "Multi-level component formulas & material consumption rates", category: "Manufacturing" },
  "/production-orders": { title: "Production Orders", subtitle: "Work orders, craft batches & manufacturing deadlines", category: "Manufacturing" },
  "/shop-floor": { title: "Shop Floor Kanban", subtitle: "Real-time craftsmanship board, carving, inlay & finishing", category: "Manufacturing" },
  "/job-work": { title: "External Job Work", subtitle: "Subcontracted brass casting, wood seasoning & finishing", category: "Manufacturing" },
  "/quality-control": { title: "Quality Control (QC)", subtitle: "Inspection scorecards, defects logging & rework approval", category: "Manufacturing" },
  "/finished-goods": { title: "Finished Goods Inventory", subtitle: "QC-approved handicraft stock ready for packing & dispatch", category: "Manufacturing" },
  "/production-costing": { title: "Production Costing", subtitle: "Direct material, artisan labor & factory overhead calculation", category: "Manufacturing" },
  "/quotations": { title: "Quotations & Proforma", subtitle: "B2B price estimates, export terms & proforma invoices", category: "Sales & Export" },
  "/sales-orders": { title: "Sales Orders", subtitle: "Confirmed domestic shipments & export container contracts", category: "Sales & Export" },
  "/invoices": { title: "GST & Export Invoices", subtitle: "Tax invoices, e-Way bills, export remittances & billing", category: "Sales & Export" },
  "/packing-lists": { title: "Packing Lists & CBM", subtitle: "Carton dimensions, net/gross weights & container fill estimation", category: "Sales & Export" },
  "/dispatch": { title: "Dispatch & Logistics", subtitle: "Gate passes, container tracking & freight carrier scheduling", category: "Sales & Export" },
  "/payments": { title: "Payments & Outstandings", subtitle: "Buyer receivables, artisan payouts & vendor ledger", category: "Finance" },
  "/manufacturing-reports": { title: "Manufacturing Reports", subtitle: "Production yields, scrap analysis & financial intelligence", category: "Finance" },
  "/staff": { title: "Teams & Permissions", subtitle: "Factory supervisors, department heads & RBAC assignments", category: "Administration" },
  "/subscription-plans": { title: "Subscription Plans", subtitle: "SaaS plan tiers, enterprise quotas & cloud storage", category: "Administration" },
  "/platform-admin": { title: "Super Admin Hub", subtitle: "Multi-tenant oversight, company onboarding & system health", category: "Administration" },
  "/settings": { title: "Company Settings", subtitle: "Legal profile, GSTIN, IEC code, bank details & themes", category: "Administration" },
};

export default function MainLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { userProfile, tenant, role, logout } = useAuth();

  const currentPath = location.pathname;
  const pageInfo = PAGE_TITLES[currentPath] || {
    title: tenant?.companyName || "Artisan Cloud",
    subtitle: "Enterprise Manufacturing ERP",
    category: "Workspace",
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  // Responsive sidebar collapse states
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // Prevent body scroll when mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const toggleDesktop = () => setCollapsed((c) => !c);

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const displayName = userProfile?.displayName || userProfile?.email || "User";
  const initial = displayName.charAt(0).toUpperCase() || "U";

  return (
    <>
      <style>{`
        @media print {
          .rms-sidebar,
          aside,
          .layout-header,
          .layout-backdrop {
            display: none !important;
          }
          .layout-root, .layout-content, .layout-page {
            display: block !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
        }

        .layout-root {
          display: flex;
          height: 100vh;
          width: 100%;
          overflow: hidden;
          background-color: var(--bg-primary);
        }

        .layout-content {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-width: 0;
          height: 100vh;
          overflow: hidden;
          background-color: var(--bg-primary);
        }

        .layout-header {
          height: 64px;
          min-height: 64px;
          background-color: var(--bg-surface);
          border-bottom: 1px solid var(--border-color);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 16px;
          flex-shrink: 0;
          z-index: 100;
          box-shadow: var(--shadow-card);
        }

        .layout-backdrop {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(4px);
          z-index: 190;
        }

        @media (max-width: 1023px) {
          .layout-backdrop.show {
            display: block;
          }
        }
      `}</style>

      {/* Mobile Backdrop */}
      <div
        className={`layout-backdrop${mobileOpen ? " show" : ""}`}
        onClick={() => setMobileOpen(false)}
      />

      <div className="layout-root">
        {/* ── Sidebar Component */}
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />

        {/* ── Main Panel */}
        <div className="layout-content">
          {/* ── Top Header */}
          <header className="layout-header">
            <div className="flex items-center gap-3 min-w-0">
              {/* Desktop Collapse Toggle */}
              <button
                type="button"
                onClick={toggleDesktop}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden lg:flex w-9 h-9 rounded-xl items-center justify-center border transition-colors cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] border-[var(--border-color)]"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Mobile Hamburger Toggle */}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                title="Open navigation menu"
                className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] border-[var(--border-color)]"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Page Title & Breadcrumb Indicator */}
              <div className="text-left min-w-0">
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-wider text-[var(--primary)] px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20">
                    {pageInfo.category}
                  </span>
                  <h2 className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate tracking-tight">
                    {pageInfo.title}
                  </h2>
                </div>
                <p className="hidden md:block text-[11px] text-[var(--text-secondary)] font-medium truncate mt-0.5">
                  {pageInfo.subtitle}
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              {/* Theme Switcher */}
              <ThemeToggle />

              {/* Today Date Badge */}
              <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-secondary)]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>{today}</span>
              </div>

              {/* Notification Popover */}
              <NotificationBell />

              {/* User Profile Chip */}
              <div className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-xl border bg-[var(--bg-secondary)]/50 border-[var(--border-color)] select-none">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center flex-shrink-0 shadow-sm">
                  {initial}
                </div>
                <div className="hidden sm:block text-left leading-tight min-w-0">
                  <div className="text-[11px] font-extrabold text-[var(--text-primary)] truncate max-w-[120px]">
                    {displayName}
                  </div>
                  <div className="text-[9px] font-black text-[var(--primary)] uppercase tracking-wider">
                    {role}
                  </div>
                </div>
              </div>

              {/* Header Logout Button */}
              <button
                type="button"
                id="header-logout-btn"
                onClick={handleLogout}
                title="Sign out / Logout"
                className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-extrabold transition-all duration-150 cursor-pointer shadow-sm
                  bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 border border-rose-500/20"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          {/* ── Scrollable Page Canvas */}
          <main className="layout-page flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 lg:p-6 text-left">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}