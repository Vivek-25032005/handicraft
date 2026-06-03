import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import logoImg from '../assets/logo.png';
import { isPageAllowed } from '../utils/permissions';

const NAV_ITEMS = [
    { name: 'Dashboard', path: '/dashboard', iconColor: '#e67e22', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg> },
    { name: 'POS Billing', path: '/pos-billing', iconColor: '#27ae60', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg> },
    { name: 'Orders', path: '/orders', iconColor: '#2980b9', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg> },
    { name: 'Tables', path: '/tables', iconColor: '#8e44ad', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg> },
    { name: 'Kitchen', path: '/kitchen', iconColor: '#c0392b', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" /></svg> },
    { name: 'Menu', path: '/menu', iconColor: '#d35400', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg> },
    { name: 'Customers', path: '/customers', iconColor: '#16a085', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
    { name: 'Staff', path: '/staff', iconColor: '#1abc9c', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" /></svg> },
    { name: 'Reports', path: '/reports', iconColor: '#f39c12', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg> },
    { name: 'Student Verify', path: '/student-verification', iconColor: '#9b59b6', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /><path strokeLinecap="round" strokeLinejoin="round" d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7" /></svg> },
    { name: 'Settings', path: '/settings', iconColor: '#7f8c8d', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={18} height={18}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
];

export default function Sidebar({ collapsed, mobileOpen, onClose }) {
    const navigate = useNavigate();
    const role = localStorage.getItem("role") || "Admin";

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('staffName');
        localStorage.removeItem('staffPhone');
        navigate('/login');
    };

    const handleNavClick = () => {
        // Close mobile drawer on nav click
        if (onClose) onClose();
    };

    const sidebarWidth = collapsed ? 64 : 240;
    const allowedNavItems = NAV_ITEMS.filter(item => isPageAllowed(role, item.path));

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Outfit:wght@800;900&family=Montserrat:wght@800;900&display=swap');

                .rms-sidebar {
                    width: ${sidebarWidth}px;
                    min-width: ${sidebarWidth}px;
                    background: #0f172a;
                    border-right: 1px solid #1e293b;
                    height: 100vh;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                    position: sticky;
                    top: 0;
                    flex-shrink: 0;
                    box-shadow: 10px 0 30px rgba(0,0,0,0.15);
                    transition: width 0.25s ease, min-width 0.25s ease;
                    z-index: 200;
                }
                @media (max-width: 900px) {
                    .rms-sidebar {
                        position: fixed !important;
                        left: 0; top: 0;
                        height: 100vh !important;
                        width: 240px !important;
                        min-width: 240px !important;
                        transform: translateX(-100%);
                        transition: transform 0.28s cubic-bezier(0.4,0,0.2,1) !important;
                        box-shadow: 6px 0 30px rgba(0,0,0,0.3) !important;
                    }
                    .rms-sidebar.mobile-open {
                        transform: translateX(0) !important;
                    }
                }

                /* Header */
                .sb-header {
                    background: #0f172a; /* Slate black matching the premium circular logo background */
                    border-bottom: 2px solid #d4af37; /* Clean, matching gold border accent */
                    height: 68px; /* Taller, more spacious and high-end header */
                    display: flex;
                    align-items: center;
                    justify-content: ${collapsed ? 'center' : 'space-between'};
                    padding: 0 ${collapsed ? 10 : 14}px;
                    flex-shrink: 0;
                    transition: all 0.25s ease;
                }
                .sb-logo-wrap {
                    display: flex; align-items: center; gap: 4px; overflow: hidden; /* Very snug space to integrate with logo */
                }
                .sb-logo-img {
                    width: ${collapsed ? '38px' : '44px'}; /* Larger, much clearer size for visibility */
                    height: ${collapsed ? '38px' : '44px'};
                    border-radius: 50%;
                    object-fit: cover;
                    border: 1.8px solid #d4af37; /* Elegant gold border matching the logo accents */
                    box-shadow: 0 0 10px rgba(212, 175, 55, 0.45);
                    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
                    background: #000;
                    flex-shrink: 0;
                    
                    /* Crucial styling to completely prevent browser recalculation flicker/blink on hover */
                    backface-visibility: hidden;
                    -webkit-backface-visibility: hidden;
                    transform: translate3d(0, 0, 0);
                    image-rendering: -webkit-optimize-contrast; /* Keeps image extremely crisp */
                }
                .sb-logo-img:hover {
                    transform: scale(1.08) translate3d(0, 0, 0); /* Extremely smooth micro-scale (no rotation to prevent aliasing flicker) */
                    border-color: #ffe082;
                    box-shadow: 0 0 15px rgba(212, 175, 55, 0.75);
                }
                .sb-brand {
                    font-family: 'Outfit', 'Montserrat', 'Inter', sans-serif; /* Clean, geometric, high-end look */
                    font-size: 24px; /* Upgraded size to perfectly balance the 44px height logo */
                    font-weight: 900; 
                    color: #fff;
                    letter-spacing: 0.5px; /* Clean modern tight spacing */
                    text-transform: uppercase;
                    white-space: nowrap; 
                    overflow: hidden;
                    transition: opacity 0.2s;
                    opacity: ${collapsed ? 0 : 1};
                    width: ${collapsed ? 0 : 'auto'};
                    margin-top: 1px; /* Align perfectly with center of circular logo */
                    
                    /* Luxe metallic gold text gradient */
                    background: linear-gradient(135deg, #ffe082 0%, #d4af37 50%, #b38f00 100%);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    filter: drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.5));
                }
                .sb-toggle {
                    background: none; border: none; color: rgba(255,255,255,0.7);
                    cursor: pointer; padding: 6px; border-radius: 6px;
                    display: flex; align-items: center; transition: all 0.2s;
                    flex-shrink: 0;
                }
                .sb-toggle:hover { color: #d4af37; background: rgba(212,175,55,0.1); }

                /* Section label */
                .sb-label {
                    font-size: 10px; font-weight: 800; color: #64748b;
                    letter-spacing: 1.5px; text-transform: uppercase;
                    padding: 16px 14px 6px;
                    display: ${collapsed ? 'none' : 'block'};
                }

                /* Nav list */
                .sb-nav {
                    flex: 1; overflow-y: auto; overflow-x: hidden;
                }
                .sb-nav::-webkit-scrollbar { width: 3px; }
                .sb-nav::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }

                /* Row */
                .sb-row {
                    display: flex;
                    align-items: center;
                    gap: ${collapsed ? 0 : 11}px;
                    padding: ${collapsed ? '12px 0' : '11.5px 14px'};
                    justify-content: ${collapsed ? 'center' : 'flex-start'};
                    text-decoration: none;
                    border-bottom: 1px solid #1e293b;
                    transition: all 0.2s ease;
                    position: relative;
                    cursor: pointer;
                }
                .sb-row:hover           { background-color: #1e293b !important; }
                .sb-row:hover .sb-text  { color: #ffffff; }
                .sb-row.active-nav {
                    background: linear-gradient(90deg, #1e293b 0%, #0f172a 100%) !important;
                    border-left: 3.5px solid #f97316;
                }
                .sb-row.active-nav .sb-text { color: #ffffff !important; }
                .sb-row.active-nav .sb-icon-box { background: rgba(249,115,22,0.15) !important; color: #f97316 !important; }
                .sb-row.active-nav .sb-chevron { color: rgba(255,255,255,0.4); }

                /* Icon box */
                .sb-icon-box {
                    width: 30px; height: 30px; border-radius: 7px;
                    display: flex; align-items: center; justify-content: center;
                    flex-shrink: 0; color: #94a3b8; transition: background 0.2s;
                }

                /* Text & chevron */
                .sb-text {
                    font-size: 13.5px; font-weight: 700; color: #94a3b8;
                    white-space: nowrap; flex: 1; overflow: hidden;
                    opacity: ${collapsed ? 0 : 1}; transition: opacity 0.2s;
                }
                .sb-chevron {
                    color: #475569; flex-shrink: 0;
                    opacity: ${collapsed ? 0 : 1}; transition: opacity 0.2s;
                }

                /* Tooltip when collapsed */
                @media (min-width: 901px) {
                    .sb-row:hover .sb-tooltip {
                        display: ${collapsed ? 'flex' : 'none'};
                    }
                }
                .sb-tooltip {
                    display: none;
                    position: absolute; left: 72px; top: 50%;
                    transform: translateY(-50%);
                    background: #1e293b; color: white;
                    font-size: 12px; font-weight: 600;
                    padding: 5px 12px; border-radius: 7px;
                    white-space: nowrap; z-index: 9999;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    pointer-events: none;
                }
                .sb-tooltip::before {
                    content: '';
                    position: absolute; right: 100%; top: 50%; transform: translateY(-50%);
                    border: 5px solid transparent;
                    border-right-color: #1e293b;
                }

                /* Footer */
                .sb-footer {
                    border-top: 1px solid rgba(212, 175, 55, 0.15); /* Luxe gold border */
                    background: #090d16; /* Contrasting darker background than upper sidebar (#0f172a) */
                    flex-shrink: 0;
                    display: flex;
                    flex-direction: column;
                }
                .sb-logout-btn {
                    display: flex; align-items: center; 
                    gap: ${collapsed ? 0 : 10}px;
                    padding: ${collapsed ? '14px 0' : '14px 14px'};
                    justify-content: ${collapsed ? 'center' : 'flex-start'};
                    width: 100%; background: none; border: none;
                    cursor: pointer; transition: all 0.2s ease;
                }
                .sb-logout-btn:hover { 
                    background: rgba(244, 63, 94, 0.1); 
                }
                .sb-logout-icon {
                    width: 30px; height: 30px; border-radius: 7px;
                    background: rgba(244, 63, 94, 0.1); color: #f43f5e;
                    display: flex; align-items: center; justify-content: center;
                    flex-shrink: 0;
                    transition: transform 0.2s ease;
                }
                .sb-logout-btn:hover .sb-logout-icon {
                    transform: translateX(-2px);
                }
                .sb-logout-text {
                    font-size: 13.5px; font-weight: 700; color: #f43f5e;
                    white-space: nowrap;
                    opacity: ${collapsed ? 0 : 1}; transition: opacity 0.2s;
                }
                .sb-footer-credits {
                    padding: 10px 14px;
                    background: #05070a; /* Deepest black for strong bottom grounding */
                    border-top: 1px solid #111827;
                    text-align: center;
                    font-size: 9.5px;
                    font-weight: 600;
                    color: #576574;
                    letter-spacing: 0.8px;
                    text-transform: uppercase;
                    transition: all 0.25s ease;
                    white-space: nowrap;
                    overflow: hidden;
                }
                .credit-brand {
                    color: #d4af37; /* Gold themed brand color */
                    font-weight: 800;
                }
                .credit-brand-short {
                    color: #d4af37;
                    font-weight: 900;
                    font-size: 10.5px;
                    letter-spacing: 0.5px;
                }
            `}</style>

            <aside className={`rms-sidebar${mobileOpen ? ' mobile-open' : ''}`}>
                {/* ── Brand */}
                <div className="sb-header">
                    <div className="sb-logo-wrap">
                        <img src={logoImg} className="sb-logo-img" alt="TFT Logo" />
                        <span className="sb-brand">TFT</span>
                    </div>
                    {!collapsed && (
                        <button className="sb-toggle" onClick={onClose || (() => { })}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} width={20} height={20}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    )}
                </div>

                <div className="sb-label">Main Menu</div>

                {/* ── Nav */}
                <nav className="sb-nav">
                    {allowedNavItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            onClick={handleNavClick}
                            className={({ isActive }) => `sb-row${isActive ? ' active-nav' : ''}`}
                        >
                            <div className="sb-icon-box" style={{ background: `${item.iconColor}18`, color: item.iconColor }}>
                                {item.icon}
                            </div>
                            <span className="sb-text">{item.name}</span>
                            <span className="sb-chevron">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} width={13} height={13}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                </svg>
                            </span>
                            <div className="sb-tooltip">{item.name}</div>
                        </NavLink>
                    ))}
                </nav>

                {/* ── Footer */}
                <div className="sb-footer">
                    <button className="sb-logout-btn" onClick={handleLogout}>
                        <div className="sb-logout-icon">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={17} height={17}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                        </div>
                        {!collapsed && <span className="sb-logout-text">Logout</span>}
                    </button>
                    <div className="sb-footer-credits">
                        {!collapsed ? (
                            <span>Build by <span className="credit-brand">Swastic IT Solution</span></span>
                        ) : (
                            <span className="credit-brand-short">SIS</span>
                        )}
                    </div>
                </div>
            </aside>
        </>
    );
}