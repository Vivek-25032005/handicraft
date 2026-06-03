export const ROLE_PAGES = {
    Admin: [
        'dashboard', 'pos-billing', 'orders', 'tables', 'kitchen', 
        'menu', 'customers', 'reports', 'settings', 'staff', 'student-verification', 'receipt-preview'
    ],
    Manager: [
        'dashboard', 'pos-billing', 'orders', 'tables', 'kitchen', 
        'menu', 'customers', 'reports', 'staff', 'student-verification', 'receipt-preview'
    ],
    Cashier: [
        'dashboard', 'pos-billing', 'orders', 'tables', 'menu', 'customers', 'receipt-preview'
    ],
    Waiter: [
        'tables', 'orders', 'menu', 'customers', 'receipt-preview'
    ],
    Chef: [
        'kitchen', 'orders'
    ],
    'Kitchen Staff': [
        'kitchen', 'orders'
    ]
};

export const getDefaultLandingPage = (role) => {
    const r = String(role).trim().toLowerCase();
    if (r === 'admin') return '/dashboard';
    if (r === 'manager') return '/dashboard';
    if (r === 'cashier') return '/dashboard';
    if (r === 'waiter') return '/tables';
    if (r === 'chef' || r === 'kitchen staff') return '/kitchen';
    return '/dashboard'; // fallback
};

export const isPageAllowed = (role, path) => {
    if (!role) return false;
    const r = String(role).trim();
    
    // Normalize role name to match keys in ROLE_PAGES
    let normalizedRole = 'Admin';
    const lowerRole = r.toLowerCase();
    if (lowerRole === 'admin') normalizedRole = 'Admin';
    else if (lowerRole === 'manager') normalizedRole = 'Manager';
    else if (lowerRole === 'cashier') normalizedRole = 'Cashier';
    else if (lowerRole === 'waiter') normalizedRole = 'Waiter';
    else if (lowerRole === 'chef') normalizedRole = 'Chef';
    else if (lowerRole === 'kitchen staff') normalizedRole = 'Kitchen Staff';
    else return false;

    const allowedPages = ROLE_PAGES[normalizedRole] || [];
    
    // Extract path segment (e.g., "/dashboard" -> "dashboard")
    const cleanPath = path.replace(/^\//, '').split('/')[0];
    if (!cleanPath) return true; // root path, handled by default redirect
    
    return allowedPages.includes(cleanPath);
};
