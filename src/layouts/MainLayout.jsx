import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';

const PAGE_TITLES = {
    '/dashboard':   { title: 'Dashboard',        subtitle: 'Overview of your restaurant today' },
    '/pos-billing': { title: 'POS Billing',      subtitle: 'Point-of-sale order management' },
    '/tables':      { title: 'Table Management', subtitle: 'Monitor & assign restaurant tables' },
    '/orders':      { title: 'Orders',           subtitle: 'Track all incoming & outgoing orders' },
    '/kitchen':     { title: 'Kitchen Display',  subtitle: 'Live KOT view for the kitchen team' },
    '/menu':        { title: 'Menu Management',  subtitle: 'Add, edit & manage food items' },
    '/customers':   { title: 'Customers',        subtitle: 'Manage customer profiles & history' },
    '/staff':       { title: 'Staff Management', subtitle: 'Employees, roles & shift control' },
    '/reports':     { title: 'Reports & Analytics', subtitle: 'Sales trends and performance data' },
    '/settings':    { title: 'Settings',         subtitle: 'Restaurant configuration & preferences' },
};

export default function MainLayout() {
    const location = useLocation();
    const pageInfo = PAGE_TITLES[location.pathname] || { title: 'RMS Portal', subtitle: '' };

    // Desktop: collapsed (icon-only) state
    const [collapsed, setCollapsed] = useState(false);
    // Mobile: drawer open state
    const [mobileOpen, setMobileOpen] = useState(false);

    // Close mobile drawer on route change
    useEffect(() => {
        setMobileOpen(false);
    }, [location.pathname]);

    // Close drawer on Escape key
    useEffect(() => {
        const handleKey = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, []);

    // Prevent body scroll when mobile drawer is open
    useEffect(() => {
        document.body.style.overflow = mobileOpen ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [mobileOpen]);

    const toggleDesktop = () => setCollapsed(c => !c);

    const today = new Date().toLocaleDateString('en-IN', {
        weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
    });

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
                    .layout-root {
                        display: block !important;
                        height: auto !important;
                        background: #ffffff !important;
                        overflow: visible !important;
                    }
                    .layout-content {
                        display: block !important;
                        height: auto !important;
                        overflow: visible !important;
                    }
                    .layout-page {
                        overflow: visible !important;
                        height: auto !important;
                        padding: 0 !important;
                    }
                }

                .layout-root {
                    display: flex;
                    height: 100vh;
                    width: 100%;
                    background: #f8f4f0;
                    overflow: hidden;
                }

                /* ── Mobile backdrop */
                .layout-backdrop {
                    display: none;
                    position: fixed; inset: 0;
                    background: rgba(28,28,46,0.5);
                    z-index: 199;
                    backdrop-filter: blur(2px);
                    animation: fadeIn 0.2s ease;
                }
                .layout-backdrop.show { display: block; }
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

                /* ── Content panel */
                .layout-content {
                    flex: 1; display: flex; flex-direction: column;
                    height: 100%; overflow: hidden; min-width: 0;
                }

                /* ── Top Header */
                .layout-header {
                    background: #ffffff;
                    border-bottom: 1px solid #e2e8f0;
                    height: 58px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 0 24px;
                    flex-shrink: 0;
                    box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.04);
                    gap: 12px;
                }

                /* Desktop toggle (collapse sidebar) */
                .hdr-desktop-toggle {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 36px; height: 36px; border-radius: 8px;
                    background: none; border: none;
                    color: #64748b; cursor: pointer; transition: all 0.2s;
                    flex-shrink: 0;
                }
                .hdr-desktop-toggle:hover { background: #fff5ec; color: #f97316; }

                /* Mobile hamburger — shows only on mobile */
                .hdr-mobile-ham {
                    display: none;
                    align-items: center; justify-content: center;
                    width: 36px; height: 36px; border-radius: 8px;
                    background: none; border: none;
                    color: #f97316; cursor: pointer; transition: all 0.2s;
                    flex-shrink: 0;
                }
                .hdr-mobile-ham:hover { background: #fff5ec; }
                @media (max-width: 900px) {
                    .hdr-desktop-toggle { display: none; }
                    .hdr-mobile-ham { display: flex; }
                }

                /* Page title */
                .hdr-title-wrap { flex: 1; min-width: 0; }
                .hdr-title {
                    font-size: 15px; font-weight: 800; color: #0f172a;
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                .hdr-subtitle {
                    font-size: 11px; color: #f97316; font-weight: 600; margin-top: 1px;
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                }
                @media (max-width: 640px) {
                    .hdr-subtitle { display: none; }
                    .layout-header { padding: 0 14px; }
                }

                /* Right controls */
                .hdr-right {
                    display: flex; align-items: center; gap: 10px; flex-shrink: 0;
                }
                .hdr-date {
                    font-size: 11.5px; color: #94a3b8; font-weight: 600;
                    display: flex; align-items: center; gap: 5px;
                    white-space: nowrap;
                }
                @media (max-width: 768px) { .hdr-date { display: none; } }

                .hdr-divider { width: 1px; height: 26px; background: #e2e8f0; }
                @media (max-width: 640px) { .hdr-divider { display: none; } }

                .hdr-bell {
                    width: 36px; height: 36px; border-radius: 50%;
                    background: #fff5ec; border: none; color: #f97316;
                    cursor: pointer; display: flex; align-items: center;
                    justify-content: center; position: relative; transition: background 0.2s;
                }
                .hdr-bell:hover { background: #ffe0c0; }
                .hdr-bell-dot {
                    position: absolute; top: 7px; right: 8px;
                    width: 7px; height: 7px; border-radius: 50%;
                    background: #f43f5e; border: 1.5px solid #fff;
                }

                .hdr-profile {
                    display: flex; align-items: center; gap: 8px;
                    cursor: default;
                }
                .hdr-avatar {
                    width: 34px; height: 34px; border-radius: 50%;
                    background: linear-gradient(135deg, #f97316, #ea580c);
                    display: flex; align-items: center; justify-content: center;
                    font-weight: 800; color: #fff; font-size: 14px;
                    border: 2px solid #fff;
                    box-shadow: 0 4px 12px rgba(249,115,22,0.25); flex-shrink: 0;
                }
                .hdr-profile-info { line-height: 1; }
                .hdr-profile-name { font-size: 12.5px; font-weight: 800; color: #0f172a; }
                .hdr-profile-role { font-size: 10px; color: #f97316; font-weight: 700; text-transform: uppercase; }
                @media (max-width: 480px) { .hdr-profile-info { display: none; } }

                /* ── Page scrollable area */
                .layout-page {
                    flex: 1; overflow-y: auto; overflow-x: hidden;
                    -webkit-overflow-scrolling: touch;
                }
            `}</style>

            {/* Mobile backdrop */}
            <div
                className={`layout-backdrop${mobileOpen ? ' show' : ''}`}
                onClick={() => setMobileOpen(false)}
            />

            <div className="layout-root">
                {/* ── Sidebar (desktop: sticky; mobile: fixed drawer) */}
                <Sidebar
                    collapsed={collapsed}
                    mobileOpen={mobileOpen}
                    onClose={() => {
                        setMobileOpen(false);
                        // On desktop, toggle collapse instead
                    }}
                />

                {/* ── Main panel */}
                <div className="layout-content">

                    {/* ── Header */}
                    <header className="layout-header">
                        {/* Desktop sidebar collapse toggle */}
                        <button className="hdr-desktop-toggle" onClick={toggleDesktop} title="Toggle sidebar">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} width={20} height={20}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
                            </svg>
                        </button>

                        {/* Mobile hamburger */}
                        <button className="hdr-mobile-ham" onClick={() => setMobileOpen(true)} title="Open menu">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} width={22} height={22}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
                            </svg>
                        </button>

                        {/* Page title */}
                        <div className="hdr-title-wrap">
                            <div className="hdr-title">{pageInfo.title}</div>
                            <div className="hdr-subtitle">{pageInfo.subtitle}</div>
                        </div>

                        {/* Right side */}
                        <div className="hdr-right">
                            <div className="hdr-date">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={13} height={13}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                                </svg>
                                {today}
                            </div>

                            <button className="hdr-bell" title="Notifications">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                                </svg>
                                <span className="hdr-bell-dot"/>
                            </button>

                            <div className="hdr-divider"/>

                            <div className="hdr-profile">
                                <div className="hdr-avatar">K</div>
                                <div className="hdr-profile-info">
                                    <div className="hdr-profile-name">Krishna Sharma</div>
                                    <div className="hdr-profile-role">Owner</div>
                                </div>
                            </div>
                        </div>
                    </header>

                    {/* ── Page content */}
                    <main className="layout-page">
                        <Outlet />
                    </main>

                </div>
            </div>
        </>
    );
}