// ─────────────────────────────────────────────────────────────────────────────
// src/utils/roles.js
// Multi-Tenant RBAC Definitions for Handicraft Manufacturing SaaS
// ─────────────────────────────────────────────────────────────────────────────

export const ROLES = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MANAGER: "Manager",
  PRODUCTION: "Production",
  INVENTORY: "Inventory",
  SALES: "Sales",
  ACCOUNTS: "Accounts"
};

export const ROLE_CONFIG = {
  Owner: {
    label: "Company Owner",
    color: "#7c3aed",
    bg: "rgba(124, 58, 237, 0.12)",
    border: "rgba(124, 58, 237, 0.3)",
    emoji: "👑",
    description: "Full control over company account, billing, staff, and all operations."
  },
  Admin: {
    label: "Administrator",
    color: "#0ea5e9",
    bg: "rgba(14, 165, 233, 0.12)",
    border: "rgba(14, 165, 233, 0.3)",
    emoji: "🛡️",
    description: "Operational administrator. Manages team, inventory, production, and sales."
  },
  Manager: {
    label: "Plant / General Manager",
    color: "#10b981",
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.3)",
    emoji: "🧑‍💼",
    description: "Oversees daily manufacturing workflows, orders, and production schedules."
  },
  Production: {
    label: "Production Supervisor",
    color: "#f97316",
    bg: "rgba(249, 115, 22, 0.12)",
    border: "rgba(249, 115, 22, 0.3)",
    emoji: "⚙️",
    description: "Manages shop-floor stages, wood/metal carving, artisan assignments, and QC."
  },
  Inventory: {
    label: "Store / Inventory Manager",
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.3)",
    emoji: "📦",
    description: "Controls raw materials (timber, brass, lacquer), hardware, and finished goods."
  },
  Sales: {
    label: "Sales & Export Executive",
    color: "#ec4899",
    bg: "rgba(236, 72, 153, 0.12)",
    border: "rgba(236, 72, 153, 0.3)",
    emoji: "💼",
    description: "Manages B2B domestic buyers, export orders, shipments, and proforma invoices."
  },
  Accounts: {
    label: "Accounts & Finance",
    color: "#6366f1",
    bg: "rgba(99, 102, 241, 0.12)",
    border: "rgba(99, 102, 241, 0.3)",
    emoji: "📊",
    description: "Oversees GST tax filings, export invoices, payments, and artisan piece-rates."
  }
};

// Accessible pages per role
export const ROLE_PAGE_PERMISSIONS = {
  Owner: [
    "dashboard", "production-dashboard", "production-orders", "shop-floor", 
    "artisans", "job-work", "quality-control", "finished-goods", "production-costing",
    "purchases", "buyers", "quotations", "sales-orders", "invoices", "packing-lists", "dispatch", "payments",
    "manufacturing-reports", "subscription-plans", "platform-admin",
    "products", "raw-materials", "suppliers", "warehouses", 
    "inventory", "bom", "pos-billing", "orders", "kitchen", "menu", 
    "customers", "reports", "settings", "staff", "receipt-preview"
  ],
  Admin: [
    "dashboard", "production-dashboard", "production-orders", "shop-floor", 
    "artisans", "job-work", "quality-control", "finished-goods", "production-costing",
    "purchases", "buyers", "quotations", "sales-orders", "invoices", "packing-lists", "dispatch", "payments",
    "manufacturing-reports", "subscription-plans", "platform-admin",
    "products", "raw-materials", "suppliers", "warehouses", 
    "inventory", "bom", "pos-billing", "orders", "kitchen", "menu", 
    "customers", "reports", "settings", "staff", "receipt-preview"
  ],
  Manager: [
    "dashboard", "production-dashboard", "production-orders", "shop-floor", 
    "artisans", "job-work", "quality-control", "finished-goods", "production-costing",
    "purchases", "buyers", "quotations", "sales-orders", "invoices", "packing-lists", "dispatch", "payments",
    "manufacturing-reports",
    "products", "raw-materials", "suppliers", "warehouses", 
    "inventory", "bom", "pos-billing", "orders", "kitchen", 
    "customers", "reports", "receipt-preview"
  ],
  Production: [
    "dashboard", "production-dashboard", "production-orders", "shop-floor", 
    "artisans", "job-work", "quality-control", "finished-goods", "production-costing",
    "purchases", "packing-lists", "manufacturing-reports",
    "bom", "products", "raw-materials", "inventory", "orders", "kitchen"
  ],
  Inventory: [
    "dashboard", "purchases", "finished-goods", "inventory", "raw-materials", "warehouses", "products", "suppliers", "production-orders", "dispatch", "packing-lists", "manufacturing-reports"
  ],
  Sales: [
    "dashboard", "buyers", "quotations", "sales-orders", "invoices", "packing-lists", "dispatch", "payments", "manufacturing-reports",
    "finished-goods", "products", "pos-billing", "orders", "customers", "receipt-preview"
  ],
  Accounts: [
    "dashboard", "invoices", "payments", "purchases", "sales-orders", "production-costing", "artisans", "job-work", "inventory", "suppliers", "pos-billing", "orders", "customers", "reports", "manufacturing-reports", "receipt-preview"
  ]
};

export const getDefaultLandingPageForRole = (role) => {
  const r = String(role || "Owner").trim();
  switch (r) {
    case "Production":
      return "/production-dashboard"; // Manufacturing Command Hub
    case "Inventory":
      return "/purchases"; // Procurement & Stock
    case "Sales":
      return "/sales-orders"; // Domestic & Export Sales
    case "Accounts":
      return "/invoices"; // Invoicing & Receivables
    case "Owner":
    case "Admin":
    case "Manager":
    default:
      return "/dashboard";
  }
};

export const isPageAllowedForRole = (role, path) => {
  if (!role) return false;
  const cleanPath = path.replace(/^\//, "").split("/")[0];
  if (!cleanPath || cleanPath === "") return true;

  const allowed = ROLE_PAGE_PERMISSIONS[role] || [];
  return allowed.includes(cleanPath);
};
