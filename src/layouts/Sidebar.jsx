import React, { useState, useMemo } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isPageAllowedForRole, ROLE_CONFIG } from '../utils/roles';

/**
 * Enterprise SaaS Grouped Navigation Structure
 */
const NAVIGATION_GROUPS = [
  {
    id: "overview",
    title: "Overview",
    icon: "📊",
    items: [
      {
        name: "Dashboard",
        path: "/dashboard",
        iconColor: "#3b82f6",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        ),
      },
      {
        name: "Manufacturing Hub",
        path: "/production-dashboard",
        iconColor: "#f97316",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "masters",
    title: "Masters",
    icon: "🏛️",
    items: [
      {
        name: "Product Master",
        path: "/products",
        iconColor: "#ea580c",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        name: "Raw Materials",
        path: "/raw-materials",
        iconColor: "#f59e0b",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7M4 7c0-2 1-3 3-3h10c2 0 3 1 3 3M4 7h16" />
          </svg>
        ),
      },
      {
        name: "Suppliers",
        path: "/suppliers",
        iconColor: "#06b6d4",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        name: "Buyers & CRM",
        path: "/buyers",
        iconColor: "#10b981",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        name: "Warehouses",
        path: "/warehouses",
        iconColor: "#3b82f6",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        ),
      },
      {
        name: "Artisans & Karigars",
        path: "/artisans",
        iconColor: "#0284c7",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        ),
      },
      {
        name: "Inventory & Stock",
        path: "/inventory",
        iconColor: "#10b981",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "procurement",
    title: "Procurement",
    icon: "🛒",
    items: [
      {
        name: "Purchases & GRN",
        path: "/purchases",
        iconColor: "#d97706",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "manufacturing",
    title: "Manufacturing",
    icon: "⚙️",
    items: [
      {
        name: "Bill of Materials (BOM)",
        path: "/bom",
        iconColor: "#6366f1",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        ),
      },
      {
        name: "Production Orders",
        path: "/production-orders",
        iconColor: "#ec4899",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        ),
      },
      {
        name: "Shop Floor Kanban",
        path: "/shop-floor",
        iconColor: "#8b5cf6",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
        ),
      },
      {
        name: "External Job Work",
        path: "/job-work",
        iconColor: "#2563eb",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        ),
      },
      {
        name: "Quality Control (QC)",
        path: "/quality-control",
        iconColor: "#10b981",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        ),
      },
      {
        name: "Finished Goods",
        path: "/finished-goods",
        iconColor: "#0d9488",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
          </svg>
        ),
      },
      {
        name: "Production Costing",
        path: "/production-costing",
        iconColor: "#9333ea",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "sales",
    title: "Sales & Export",
    icon: "📦",
    items: [
      {
        name: "Quotations & Proforma",
        path: "/quotations",
        iconColor: "#2563eb",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        ),
      },
      {
        name: "Sales Orders",
        path: "/sales-orders",
        iconColor: "#db2777",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
        ),
      },
      {
        name: "GST & Export Invoices",
        path: "/invoices",
        iconColor: "#7c3aed",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        ),
      },
      {
        name: "Packing & CBM Calc",
        path: "/packing-lists",
        iconColor: "#0284c7",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        name: "Dispatch & Logistics",
        path: "/dispatch",
        iconColor: "#ea580c",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "finance",
    title: "Finance",
    icon: "💳",
    items: [
      {
        name: "Payments & Ledger",
        path: "/payments",
        iconColor: "#059669",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        name: "Manufacturing Reports",
        path: "/manufacturing-reports",
        iconColor: "#0284c7",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        ),
      },
    ],
  },
  {
    id: "admin",
    title: "Administration",
    icon: "🛡️",
    items: [
      {
        name: "Teams",
        path: "/staff",
        iconColor: "#0d9488",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
          </svg>
        ),
      },
      {
        name: "Subscription Plans",
        path: "/subscription-plans",
        iconColor: "#ca8a04",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        name: "Company Settings",
        path: "/settings",
        iconColor: "#64748b",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        name: "Super Admin Hub",
        path: "/platform-admin",
        iconColor: "#e11d48",
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        ),
      },
    ],
  },
];

export default function Sidebar({ collapsed, mobileOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tenant, userProfile, role, logout } = useAuth();
  const [navSearch, setNavSearch] = useState("");
  const [collapsedSections, setCollapsedSections] = useState({});

  const toggleSection = (groupId) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleLogout = async () => {
    try {
      if (onClose) onClose();
      await logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      navigate("/login", { replace: true });
    }
  };

  const handleNavClick = () => {
    if (onClose) onClose();
  };

  // Filter navigation items by role and user search
  const visibleGroups = useMemo(() => {
    const q = navSearch.toLowerCase().trim();
    return NAVIGATION_GROUPS.map((group) => {
      const allowedItems = group.items.filter((item) => {
        const isPermitted = isPageAllowedForRole(role, item.path);
        if (!isPermitted) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q)
        );
      });
      return {
        ...group,
        items: allowedItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [role, navSearch]);

  const sidebarWidth = collapsed ? 68 : 260;

  return (
    <>
      <style>{`
        .rms-sidebar {
          width: ${sidebarWidth}px;
          min-width: ${sidebarWidth}px;
          background-color: var(--bg-surface);
          border-right: 1px solid var(--border-color);
          height: 100vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          position: sticky;
          top: 0;
          flex-shrink: 0;
          box-shadow: var(--shadow-card);
          transition: width 0.2s ease, min-width 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
          z-index: 200;
        }

        @media (max-width: 1023px) {
          .rms-sidebar {
            position: fixed !important;
            left: 0; top: 0;
            height: 100vh !important;
            width: 280px !important;
            min-width: 280px !important;
            transform: translateX(-100%);
            transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1) !important;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5) !important;
          }
          .rms-sidebar.mobile-open {
            transform: translateX(0) !important;
          }
        }
      `}</style>

      <aside className={`rms-sidebar${mobileOpen ? " mobile-open" : ""}`}>
        {/* ── Brand Header */}
        <div className="h-16 flex items-center justify-between px-3.5 border-b border-[var(--border-color)] flex-shrink-0 bg-[var(--bg-surface)]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-lg flex-shrink-0 shadow-sm shadow-blue-500/20">
              🏺
            </div>
            {!collapsed && (
              <div className="flex flex-col text-left overflow-hidden min-w-0">
                <span className="text-xs font-black text-[var(--text-primary)] truncate tracking-tight">
                  {tenant?.companyName || "Artisan Cloud"}
                </span>
                <span className="text-[9px] font-extrabold text-[var(--primary)] uppercase tracking-wider truncate">
                  Manufacturing ERP
                </span>
              </div>
            )}
          </div>

          {!collapsed && (
            <button
              onClick={onClose || (() => {})}
              className="lg:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* ── Optional Quick Search (Expanded Mode Only) */}
        {!collapsed && (
          <div className="p-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 flex-shrink-0">
            <div className="relative flex items-center">
              <span className="absolute left-2.5 text-[var(--text-muted)] text-xs">
                🔍
              </span>
              <input
                type="text"
                placeholder="Find ERP module..."
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-color)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
              />
              {navSearch && (
                <button
                  type="button"
                  onClick={() => setNavSearch("")}
                  className="absolute right-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Scrollable Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto p-2 space-y-3.5 select-none text-left">
          {visibleGroups.map((group) => {
            const isCollapsed = Boolean(collapsedSections[group.id]) && !navSearch;

            return (
              <div key={group.id} className="space-y-1">
                {/* Group Heading */}
                {!collapsed && (
                  <button
                    type="button"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleSection(group.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer rounded-lg transition-colors group"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{group.icon}</span>
                      <span>{group.title}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-bold">
                        {group.items.length}
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className={`w-3 h-3 text-[var(--text-muted)] transition-transform duration-200 ${
                        isCollapsed ? "-rotate-90" : "rotate-0"
                      }`}
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                )}

                {/* Group Links */}
                {(!isCollapsed || collapsed) && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={handleNavClick}
                        title={collapsed ? item.name : undefined}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                            isActive
                              ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-extrabold shadow-sm shadow-blue-500/25"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
                          } ${collapsed ? "justify-center px-0 py-2.5" : ""}`
                        }
                      >
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{
                            color: item.iconColor,
                            backgroundColor: `${item.iconColor}15`,
                          }}
                        >
                          {item.icon}
                        </div>

                        {!collapsed && (
                          <span className="truncate flex-1 text-left">
                            {item.name}
                          </span>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* ── Workspace Status Badge (Expanded Mode Only) */}
        {!collapsed && (
          <div className="mx-2.5 mb-2 p-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/50 text-left flex items-center justify-between text-[10px] font-bold">
            <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Workspace Active</span>
            </div>
            <span className="text-[var(--primary)] font-extrabold uppercase">
              {role}
            </span>
          </div>
        )}

        {/* ── Footer with High-Contrast Logout Button */}
        <div className="p-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex-shrink-0">
          <button
            type="button"
            id="sidebar-logout-btn"
            onClick={handleLogout}
            title="Sign out / Logout"
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold transition-all duration-150 cursor-pointer
              bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-sm
              ${collapsed ? "justify-center px-0" : "justify-start"}`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="w-4 h-4 flex-shrink-0">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}