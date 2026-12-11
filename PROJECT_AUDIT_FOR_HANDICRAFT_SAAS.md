# Comprehensive Project Audit & Technical Architecture Report
**From Restaurant Management System to Handicraft Manufacturing SaaS**

- **Audit Date:** October 2026
- **Audited Project:** Restaurant Management System (RMS) / The Food Therapy (`restaurant-rms`)
- **Primary Source Path:** `D:\AllProjects\TFT softare complete wirh firebase` / `d:\AllProjects\Handicraft-SaaS`
- **Target System:** Multi-Tenant Handicraft Manufacturing ERP & SaaS (Domestic & Export)
- **Architectural Auditor:** Senior Full Stack Architect (React, Firebase, ERP & SaaS)
- **Status:** Read-Only Analysis Complete

---

## 1. Executive Summary

A comprehensive architectural and code-level audit was conducted on the existing **Restaurant Management System (RMS)**. The software is a client-side React 19 single-page application initially configured around a `json-server` mock REST API (`db.json`) and later wired directly to **Google Cloud Firestore** via the Firebase Web SDK v12.

### Key Audit Findings:
1. **Core Domain Focus:** The current application is 100% specialized for restaurant operations—table layouts, dine-in vs. takeaway workflows, Kitchen Order Tickets (KOT), thermal receipt printing, restaurant GST (SAC 996331), and customer food ordering via table QR codes.
2. **Multi-Tenancy Status:** **Zero multi-tenancy.** All Firestore collections (`orders`, `tables`, `customers`, `staff`, `settings`, `menuItems`) operate globally under a single root namespace. There is no concept of `tenantId`, `organizationId`, or company isolation.
3. **Critical Security Vulnerabilities:**
   - **Hardcoded Admin Backdoor:** The Administrator credentials (`admin` / `admin@7878`) are hardcoded directly into frontend client code ([Login.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx#L21-L26)).
   - **Plaintext Password Storage:** Staff passwords are stored unencrypted in Firestore ([Login.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx#L41-L42), [api.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L290-L305)).
   - **Absence of Real Authentication:** Firebase Authentication (`firebase/auth`) is not initialized. Session management relies entirely on unsigned mock JWT strings stored in browser `localStorage`.
   - **Missing Security Rules:** There are no `firestore.rules` in the repository, exposing the database to unrestricted public write/delete operations if deployed in test mode.
4. **Manufacturing Capabilities:** **Completely absent.** There is no inventory tracking, no raw materials, no Bill of Materials (BOM), no production stage routing, no artisan/labour ledger, no job work challans, no packing/CBM calculator, and no export documentation.
5. **Reusability Verdict:** Approximately **15%** of the codebase (visual layout scaffolding, Tailwind styling patterns, and general table/form design) can be adapted. However, the data layer, authentication, business logic, and order state machines must be **rebuilt from scratch** using a clean, multi-tenant SaaS architecture.

---

## 2. Current Technology Stack

| Layer | Technology | Version | Evaluation / Architecture Notes |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React | `^19.2.6` | Modern React 19; functional components with hooks (`useState`, `useEffect`). No legacy class components. |
| **DOM Engine** | React DOM | `^19.2.6` | Client-side rendering in [main.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/main.jsx). |
| **Build Tool & Bundler** | Vite | `^8.0.12` | Extremely fast HMR with `@vitejs/plugin-react` `^6.0.1`. Modern ES modules (`type: "module"`). |
| **Language** | JavaScript (JSX) | ES2022+ | Plain JavaScript. No TypeScript enforcement (though `@types/react` is installed as a devDependency). |
| **Routing** | React Router DOM | `^7.15.1` | Declarative client-side routing in [AppRoutes.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/routes/AppRoutes.jsx) using `<Routes>` and `<Route>`. |
| **Styling & CSS** | Tailwind CSS + PostCSS | `^4.3.0` | Modern Tailwind CSS v4 (`@tailwindcss/postcss` `^4.3.0`). Custom styles in [index.css](file:///d:/AllProjects/Handicraft-SaaS/src/index.css) and [App.css](file:///d:/AllProjects/Handicraft-SaaS/src/App.css). |
| **Icons** | React Icons & Inline SVGs | `^5.6.0` | Mix of `react-icons` and hand-crafted inline SVG paths for dashboard metrics and sidebar items. |
| **Charts & Analytics** | Chart.js & React-Chartjs-2 | `4.5.1` / `5.3.1` | Used in [Dashboard.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Dashboard.jsx) and [Reports.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Reports.jsx) for sales trends and volume graphs. |
| **Database & BaaS** | Firebase Cloud Firestore | `^12.14.0` | Modular Firestore SDK v12 in [firebase.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/firebase.js). Used for all live CRUD operations. |
| **Legacy Mock Backend** | json-server | `^0.17.4` | Configured via `npm run mock-api` targeting [db.json](file:///d:/AllProjects/Handicraft-SaaS/db.json) and [routes.json](file:///d:/AllProjects/Handicraft-SaaS/routes.json). |
| **HTTP Client** | Axios | `^1.16.1` | Configured in [apiClient.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/apiClient.js) with JWT interceptors, but currently bypassed by [api.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js). |
| **State Management** | Local State & localStorage | N/A | No Redux, Zustand, or React Context. State is fragmented across individual component instances and browser `localStorage`. |

---

## 3. Project Folder Architecture

```
d:\AllProjects\Handicraft-SaaS\
├── .env.development                  # Environment variable: VITE_API_URL=http://localhost:5000/api
├── .git/                             # Git version control metadata
├── .gitattributes                    # Git line endings configuration
├── .gitignore                        # Git ignore rules (node_modules, dist, etc.)
├── db.json                           # 34KB Local mock database seed with 9 root entities
├── eslint.config.js                  # ESLint configuration
├── index.html                        # HTML entry point with Google Fonts preconnect
├── json-server.json                  # json-server port and config
├── netlify.toml                      # Netlify single-page redirect rule (/* -> /index.html 200)
├── package.json                      # Dependencies and npm scripts
├── package-lock.json                 # Locked dependency tree
├── postcss.config.js                 # PostCSS configuration for Tailwind v4
├── public/                           # Static assets
├── routes.json                       # Mock API route rewrites (/api/menu -> /menuItems)
├── tailwind.config.js                # Tailwind CSS configuration
├── vite.config.js                    # Vite configuration
│
├── scripts/                          # Maintenance and helper scripts
│   ├── delete-dummy-customers.js     # Cleans seeded customers from Cloud Firestore
│   ├── list-customers.js             # Diagnostic script listing customer phone numbers
│   ├── patch-lodash-id.cjs           # Postinstall patch for json-server lodash dependency
│   └── update-menu.js                # Bulk menu item update script
│
└── src/                              # Main application source code
    ├── assets/                       # Image assets (e.g., logo.png)
    ├── components/                   # Shared UI wrapper components
    │   ├── DefaultRedirect.jsx       # Redirects root '/' to role-specific landing page
    │   └── ProtectedRoute.jsx        # Route guard checking localStorage 'role'
    │
    ├── layouts/                      # Layout wrappers
    │   ├── MainLayout.jsx            # Desktop/mobile shell, top bar, dynamic title
    │   └── Sidebar.jsx               # Navigation bar with role-based link filtering
    │
    ├── pages/                        # View controllers (15 pages)
    │   ├── Billing.jsx               # [Stub] Unused 11-line placeholder
    │   ├── Customer.jsx              # Customer directory & purchase history
    │   ├── CustomerMenu.jsx          # Public customer QR ordering view
    │   ├── Dashboard.jsx             # Key sales KPI widgets & Chart.js graph
    │   ├── KitchenDisplay.jsx        # Live KOT kitchen queue
    │   ├── Login.jsx                 # User sign-in with phone/password & hardcoded admin
    │   ├── Menu.jsx                  # Dish and food category management
    │   ├── Orders.jsx                # Order history and status tracker
    │   ├── POSBilling.jsx            # Point-of-sale checkout, discount capping, tax calculation
    │   ├── Receipt.jsx               # 80mm thermal receipt preview & print formatter
    │   ├── Reports.jsx               # Sales analytics & CA-ready GSTR report export
    │   ├── Settings.jsx              # Restaurant profile, GSTIN, promo codes, data backup
    │   ├── Staff.jsx                 # Staff roster, salary, shift, and role management
    │   ├── StudentVerification.jsx   # Student discount card ID verification
    │   └── Tables.jsx                # Table layout editor, section manager, QR code generator
    │
    ├── routes/
    │   └── AppRoutes.jsx             # React Router routing table
    │
    ├── services/                     # Data access layer
    │   ├── api.js                    # Firestore CRUD services (Menu, Orders, Tables, Customers, Staff)
    │   ├── apiClient.js              # Unused Axios HTTP client with mock interceptors
    │   ├── dbMigrator.js             # Startup Firestore auto-seeding engine
    │   └── firebase.js               # Firebase App & Firestore initialization
    │
    ├── utils/
    │   └── permissions.js            # Role-page permission map & default landing resolver
    │
    ├── App.css                       # Unused Vite template CSS residue
    ├── App.jsx                       # Root component with Firestore seeder barrier
    ├── index.css                     # Global Tailwind import and typography styles
    └── main.jsx                      # React application bootstrap
```

---

## 4. Complete Existing Module Inventory

### 4.1 Authentication & User Roles
- **Primary Files:** [Login.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx), [ProtectedRoute.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/components/ProtectedRoute.jsx), [permissions.js](file:///d:/AllProjects/Handicraft-SaaS/src/utils/permissions.js)
- **Status:** **Insecure / Non-Production.**
- **Description:** Authenticates users via client-side queries against the `staff` Firestore collection matching the `phone` field. Administrators bypass the database via hardcoded credentials (`admin` / `admin@7878`). On success, a fake token (`mock_jwt_token_admin_9999`) and role are set in `localStorage`.
- **Firebase Collections:** `staff`
- **Dependencies:** React Router DOM, Firestore `getDocs`.
- **Verdict:** Must be completely rebuilt using **Firebase Authentication (Identity Platform)** and server-verified JWT claims.

### 4.2 Point of Sale (POS) Billing & Invoices
- **Primary Files:** [POSBilling.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/POSBilling.jsx) (64KB), [Billing.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Billing.jsx) (unused stub)
- **Status:** **Working (Restaurant-specific).**
- **Description:** Complete cart management, category filtering, search, add/remove items, order type selection (DineIn vs. Takeaway), discount voucher application, loyalty point redemption, and GST tax calculation. On checkout, updates or creates an order in Firestore, syncs loyalty points to the customer record, and writes receipt data to `localStorage`.
- **Firebase Collections:** `menuItems`, `categories`, `tables`, `orders`, `customers`, `settings`, `students`
- **Dependencies:** [api.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js)
- **Verdict:** Modify core cart/invoice calculation logic to support B2B Wholesale and Export Invoicing with HSN codes, multiple currencies, and payment terms.

### 4.3 Order Management
- **Primary Files:** [Orders.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Orders.jsx) (15KB)
- **Status:** **Working.**
- **Description:** Displays order cards filtered by status (Active, Completed, Cancelled). Allows updating status (`Pending` -> `Preparing` -> `Completed`), permanent deletion, and printing invoices directly.
- **Firebase Collections:** `orders`, `settings`, `menuItems`
- **Dependencies:** [api.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js)
- **Verdict:** Rebuild into **Sales Order Management (Domestic & Export)** with production link, shipping status, and partial payment tracking.

### 4.4 Kitchen Display System (KDS / KOT)
- **Primary Files:** [KitchenDisplay.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/KitchenDisplay.jsx) (15KB)
- **Status:** **Working (Restaurant-specific).**
- **Description:** Kanban-style interface for kitchen chefs showing pending and preparing orders. Allows chefs to click "Mark Ready" or "Complete". Does not use real-time listeners; requires manual reload or mount to refresh.
- **Firebase Collections:** `orders`
- **Dependencies:** [ordersService](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L116)
- **Verdict:** Remove restaurant KOT logic; rebuild into **Shop-Floor Manufacturing Stage Execution & Work-In-Progress (WIP) Tracking**.

### 4.5 Table Management & QR Ordering
- **Primary Files:** [Tables.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Tables.jsx) (66KB), [CustomerMenu.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/CustomerMenu.jsx) (40KB)
- **Status:** **Working (Restaurant-specific).**
- **Description:** Floor layout management (Indoor, Outdoor, Rooftop), capacity tracking, table status (Free, Occupied), dynamic QR code generation (`/customer-menu?table=Table%201`), and active order editing. `CustomerMenu.jsx` is a public mobile ordering portal for customers.
- **Firebase Collections:** `tables`, `orders`, `menuItems`, `categories`, `settings`
- **Dependencies:** [api.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js)
- **Verdict:** **Remove completely.** Not applicable to manufacturing.

### 4.6 Product / Menu Management
- **Primary Files:** [Menu.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Menu.jsx) (30KB)
- **Status:** **Working.**
- **Description:** CRUD interface for menu items (name, category, price, veg/non-veg flag, preparation time, image URL) and category management (add, rename, delete).
- **Firebase Collections:** `menuItems`, `categories`
- **Dependencies:** [menuService](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L31), [categoriesService](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L403)
- **Verdict:** Rebuild into **Product & Item Master** supporting SKU, Finished Goods vs. Raw Materials, dimensions, finishes, variants, and Bill of Materials (BOM).

### 4.7 Customer Management & Loyalty
- **Primary Files:** [Customer.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Customer.jsx) (23KB)
- **Status:** **Working.**
- **Description:** Customer directory with search, order frequency, total spend, loyalty points, and purchase history modal.
- **Firebase Collections:** `customers`, `orders`
- **Dependencies:** [customersService](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L252), [ordersService](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L116)
- **Verdict:** Modify and expand into **B2B Customer / Buyer CRM** supporting credit limits, GSTIN, export buyer codes, billing/shipping addresses, and payment terms.

### 4.8 Supplier Management & Purchasing
- **Status:** **NON-EXISTENT (0% implemented).**
- **Findings:** A search across the entire codebase reveals zero references to suppliers, vendors, purchase orders, material procurement, or goods receipt notes (GRN).
- **Verdict:** **NEW Module Required.** Must build complete Purchase Management from scratch.

### 4.9 Inventory & Stock Management
- **Status:** **NON-EXISTENT (0% implemented).**
- **Findings:** Only a single toggle (`lowStockAlert: false`) exists in [Settings.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Settings.jsx#L51). There is no inventory tracking, stock deduction on sale, batch ledger, or warehouse location management.
- **Verdict:** **NEW Module Required.** Critical requirement for raw materials and finished goods.

### 4.10 GST & Tax Reporting
- **Primary Files:** [Reports.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Reports.jsx) (lines 500–750)
- **Status:** **Working (Restaurant SAC 996331 only).**
- **Description:** Computes CGST and SGST at a single uniform rate (default 5%) on completed orders. Generates daily tax ledger, exports CA-ready CSV, and prints tax summaries.
- **Firebase Collections:** `orders`, `settings`
- **Verdict:** Rebuild to support **Multi-Rate GST (5%, 12%, 18%, 28%), IGST for interstate sales, HSN Codes (e.g., Wood 4420, Metal 8306, Textiles 6304), and Zero-Rated Export Invoicing (LUT/Bond)**.

### 4.11 Reports & Analytics
- **Primary Files:** [Reports.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Reports.jsx) (121KB), [Dashboard.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Dashboard.jsx) (18KB)
- **Status:** **Working.**
- **Description:** Sales volume charts, date range filtering (Today, Weekly, Monthly, Custom Range), average order value, top-selling items, and customer order breakdowns.
- **Firebase Collections:** `orders`, `tables`, `customers`, `menuItems`, `settings`
- **Verdict:** Modify UI shells to display **Manufacturing KPIs** (Production output, Material wastage %, Order delivery timelines, Artisan piece-rate payouts, and Export revenue).

### 4.12 PDF & Printing
- **Primary Files:** [Receipt.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Receipt.jsx) (12KB)
- **Status:** **Partially implemented (Thermal Print only).**
- **Description:** Formats a receipt for 80mm thermal printers using `@media print` CSS and `window.print()`. The "Download PDF" button triggers a dummy browser alert (`alert('Receipt PDF download started...')`).
- **Dependencies:** None (No `jspdf` or `pdfmake` installed).
- **Verdict:** Rebuild using **standard PDF generation libraries (`@react-pdf/renderer` or server-side Puppeteer)** for Tax Invoices, Packing Lists, Delivery Challans, and Production Job Cards.

### 4.13 Settings & System Configuration
- **Primary Files:** [Settings.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Settings.jsx) (91KB)
- **Status:** **Working.**
- **Description:** Six-tab configuration console: General Settings, Discounts/Promo codes, Receipt Template, Payment Gateways (Cash/UPI/Card toggles), User Management, and JSON Data Backup download.
- **Firebase Collections:** `settings` (doc ID `1`), `staff`
- **Verdict:** Modify into **Company & SaaS Settings** (Company profile, GSTIN, IEC code, Bank accounts, Subscription plan, Tenant users, and Workflow stages).

### 4.14 Student Verification
- **Primary Files:** [StudentVerification.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/StudentVerification.jsx) (15KB)
- **Status:** **Working (Restaurant-specific).**
- **Description:** Verifies student discount cards for a 20% POS discount.
- **Verdict:** **Remove completely.** Irrelevant to B2B manufacturing.

---

## 5. Firebase Architecture Review

### 5.1 Initialization & Configuration
Firebase is initialized in [src/services/firebase.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/firebase.js):
```javascript
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAvRIsrB6tmuE7uGxhs2TqpQI_ekbxNghY",
  authDomain: "swastikrestrobill.firebaseapp.com",
  projectId: "swastikrestrobill",
  storageBucket: "swastikrestrobill.firebasestorage.app",
  messagingSenderId: "595463838512",
  appId: "1:595463838512:web:9299d2573eb5bcf4b586f5",
  measurementId: "G-0YP0DLKLKJ"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
```

#### Observations:
1. **Hardcoded Credentials:** Firebase config keys are hardcoded in the source file instead of being injected via environment variables (`import.meta.env.VITE_FIREBASE_API_KEY`, etc.).
2. **Missing Services:** Only Cloud Firestore is initialized. `getAuth`, `getStorage`, and `getFunctions` are not imported or configured.

### 5.2 Firestore Collections & Document Structures

| Collection | Document ID Format | Core Fields | Relationships / Foreign Keys |
| :--- | :--- | :--- | :--- |
| `settings` | Fixed `"1"` | `restaurantName`, `gstNumber`, `gstPercentage`, `address`, `discounts[]`, `currency` | Single global singleton document. |
| `categories` | Auto or String ID | `name`, `sortOrder`, `isActive` | Referenced by `menuItems.category`. |
| `menuItems` | Auto or String ID | `name`, `category`, `price`, `imageUrl`, `status`, `costPrice`, `taxRate`, `isVeg` | Referenced by string name in `orders.orderItems`. |
| `tables` | Auto or String ID | `name`, `capacity`, `section`, `status`, `qrCode`, `currentOrderId` | Embedded in `orders.tableId`. |
| `orders` | Auto ID | `orderNumber`, `tableName`, `tableId`, `customerName`, `orderItems[]`, `subTotal`, `taxAmount`, `grandTotal`, `status`, `paymentMethod`, `placedAt`, `completedAt` | Denormalized items stored as strings (e.g., `"2 x Margherita Pizza"`). |
| `customers` | Auto ID | `name`, `phone`, `loyaltyPoints`, `totalOrders`, `totalSpend`, `createdAt` | Linked via `customerName` or `phone`. |
| `staff` | Auto ID | `name`, `phone`, `email`, `password`, `passwordHash`, `role`, `shift`, `salaryMonthly`, `status` | Contains unencrypted passwords. |
| `students` | Auto ID | `cardName`, `cardNumber`, `age`, `phone`, `verifiedAt` | Isolated verification collection. |

### 5.3 Database Real-Time Listeners & Performance
- **Zero Real-Time Listeners:** The application contains **zero instances of `onSnapshot`**. Every view performs one-shot `getDocs` requests upon component mounting.
- **Read-Cost Blowout:** [Reports.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Reports.jsx#L101) and [Dashboard.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Dashboard.jsx#L51) download the entire `orders` collection into memory on every page load and perform client-side filtering. In a production SaaS with thousands of manufacturing orders, this will cause extreme latency and consume enormous Firestore read quotas.
- **Lack of Atomic Transactions:** In [POSBilling.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/POSBilling.jsx#L363-L411), creating an order, updating the order status, and mutating customer loyalty points are executed as separate, non-atomic calls without `runTransaction`. Network interruption mid-operation leaves data out of sync.

### 5.4 Firebase Storage & Cloud Functions
- **Firebase Storage:** Not implemented. All images are loaded via external URLs or placeholder strings.
- **Cloud Functions:** Absent. There is no serverless backend logic. All data validation, discounts, and database writes occur directly from the user's browser.

---

## 6. Authentication and Security Review

### 6.1 Vulnerability Matrix

| Vulnerability | Severity | Code Reference | Description |
| :--- | :--- | :--- | :--- |
| **Hardcoded Administrator Backdoor** | **CRITICAL** | [Login.jsx#L21-L26](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx#L21-L26) | Hardcoded check `username === "admin" && password === "admin@7878"`. Anyone inspecting the client bundle can gain full admin access. |
| **Plaintext Password Storage** | **CRITICAL** | [Login.jsx#L41-L42](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx#L41-L42), [api.js#L290](file:///d:/AllProjects/Handicraft-SaaS/src/services/api.js#L290) | Staff passwords are saved as plaintext strings in the `staff` collection under both `password` and `passwordHash` fields. |
| **Client-Side Authorization Bypass** | **HIGH** | [ProtectedRoute.jsx#L5-L10](file:///d:/AllProjects/Handicraft-SaaS/src/components/ProtectedRoute.jsx#L5-L10) | Route access is determined solely by reading `localStorage.getItem("role")`. Setting `localStorage.setItem("role", "Admin")` in browser DevTools bypasses all navigation restrictions. |
| **Missing Firebase Auth** | **HIGH** | [firebase.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/firebase.js) | No authentication tokens or Firebase Auth session state are used. Users have direct anonymous read/write access to Firestore. |
| **Missing Firestore Security Rules** | **CRITICAL** | Root directory | No `firestore.rules` file exists in the repository. If the live Firestore instance has default rules, any person with the project ID can delete or rewrite the entire database. |
| **Absence of Multi-Tenant Isolation** | **CRITICAL** | Entire codebase | Data records have no tenant scoping. If multiple manufacturing units share this database, every company will see every other company's clients, orders, and financial data. |

---

## 7. Reusability Classification: Restaurant RMS to Handicraft SaaS

| Existing Module / Feature | Classification | Technical Justification | Target Adaptation for Handicraft SaaS |
| :--- | :--- | :--- | :--- |
| **Authentication & Roles** | **REBUILD** | Insecure client-side check with hardcoded admin and plaintext passwords. | Rebuild with **Firebase Auth**, custom claims for `tenantId` and `role`, and server-side verification. |
| **POS Billing & Cart** | **MODIFY** | Solid cart UI, tax calculation, and discount structure. | Retain UI state flow; adapt from food items to **Finished Products, Wholesale pricing tiers, and Custom Quotes**. |
| **Menu / Catalog** | **REBUILD** | Simple flat list with restaurant tags (veg/non-veg, prep time). | Rebuild into **Product Master** supporting SKUs, variants, dimensions, finishings, and Bill of Materials (BOM). |
| **Table Management** | **REMOVE** | Purely restaurant-specific (tables, chairs, rooftop, QR scan). | Remove completely. |
| **Customer Menu (QR)** | **REMOVE** | Dine-in customer food ordering interface. | Remove or replace with a **B2B Buyer Digital Catalog / Wholesale Order Portal**. |
| **Kitchen KOT Display** | **REBUILD** | Simple pending/preparing ticket workflow. | Rebuild into **Shop-Floor Production Kanban** tracking manufacturing stages (Cutting, Carving, Polishing, Packing). |
| **Orders Module** | **MODIFY** | Clean table view with status filtering and receipt triggers. | Adapt into **Sales Orders & Export Shipments** tracker. |
| **Customer Directory** | **MODIFY** | Working customer cards, search, and spend aggregation. | Expand into **B2B Buyer CRM** with GSTIN, IEC, credit terms, and country/currency fields. |
| **Student Verification** | **REMOVE** | Restaurant discount feature. | Remove completely. |
| **Staff & Shifts** | **MODIFY** | Excellent UI cards, roles, and shift tracking. | Adapt for **Artisans, Factory Labour & Subcontractors** with piece-rate tracking. |
| **GST & Tax Reports** | **MODIFY** | Working CGST/SGST ledger and CSV export. | Upgrade from SAC 996331 to **Multi-Rate GST (HSN codes), IGST, and Export LUT filing**. |
| **Dashboard KPIs** | **MODIFY** | Clean Chart.js graph and KPI widget layout. | Retain layout; replace food metrics with **Manufacturing KPIs (Production output, Material wastage, Export volume)**. |
| **Receipt Preview** | **REBUILD** | 80mm thermal receipt with dummy PDF download. | Rebuild into a **Professional A4 Invoice, Delivery Challan & Packing List PDF Engine**. |
| **Settings Console** | **MODIFY** | Clean tabbed configuration UI. | Rebuild settings keys for **Company Profile, Export Codes (IEC/AD), Bank Accounts & Subscription Plans**. |
| **Raw Materials & Inventory** | **NEW** | Does not exist in the codebase. | Create **Raw Material Inventory & Stock Ledger** with reorder thresholds. |
| **Bill of Materials (BOM)** | **NEW** | Does not exist in the codebase. | Create multi-level BOM linking raw materials, hardware, and labour to finished products. |
| **Job Work & Outwork** | **NEW** | Does not exist in the codebase. | Create Subcontractor Challans, issue-of-goods tracking, and piece-rate settlement. |
| **Export Documentation** | **NEW** | Does not exist in the codebase. | Create Commercial Invoices, Packing Lists with CBM/Carton calculations, and Shipping Bill tracking. |
| **Multi-Tenancy & SaaS Plans**| **NEW** | Does not exist in the codebase. | Introduce `tenantId` isolation across all collections, Stripe/Razorpay subscriptions, and tenant onboarding. |

---

## 8. Missing Handicraft Manufacturing Features

To serve handicraft manufacturers (e.g., wooden furniture, brassware, iron handicrafts, textiles, pottery), the following modules must be developed from the ground up:

```mermaid
graph TD
    A[B2B Buyer / Export Customer] -->|Places Order| B(Sales Order & Commercial Proforma)
    B --> C{Production Planning}
    C -->|Explodes BOM| D[Raw Material Inventory]
    C -->|Issues Job Work| E[Artisans & Subcontractors]
    D -->|Material Consumption & Wastage| F[Shop-Floor Manufacturing Stages]
    E -->|Receives Finished Parts| F
    F --> G[Quality Control QC Inspection]
    G --> H[Finished Goods Inventory]
    H --> I[Packaging, Cartons & CBM Calculation]
    I --> J[Domestic GST / Export Shipping & Customs]
```

### 1. Multi-Tenant Architecture & Workspace Management
- Multiple independent handicraft companies running on the same SaaS.
- Full data isolation via Firebase security rules and `tenantId` scoping.
- Subscription billing tiers (Starter, Professional, Export Enterprise).

### 2. Raw Material & Inventory Management
- Tracking wood (logs, planks, sq. ft.), metals, brass fittings, resins, paints, packaging cartons, and hardware.
- Unit of Measurement (UOM) conversions (e.g., Board Feet, Cubic Feet / CFT, Kilograms, Running Meters).
- Real-time stock alerts and reorder levels.

### 3. Product Master & Bill of Materials (BOM)
- Product SKUs with variants (wood finish, dimensions, fabric options).
- Complete BOM specifying exact raw material consumption per unit (e.g., 1.5 CFT Sheesham wood, 200g lacquer, 8 brass screws, 1 corrugated carton).
- Production costing calculator (Raw Material Cost + Direct Artisan Labour + Overhead + Wastage = Cost Price).

### 4. Production Orders & Manufacturing Stage Routing
- Routing production orders through defined manufacturing stages:
  1. *Timber Seasoning & Treatment*
  2. *Rough Cutting & Sizing*
  3. *Hand Carving & Shaping*
  4. *Joinery & Assembly*
  5. *Hand Sanding & Polishing*
  6. *Fittings & Hardware Installation*
  7. *Final QC Inspection*
  8. *Export Packaging & Boxing*

### 5. Artisan & Labour Management (Piece-Rate / Dihaadi)
- Artisan master (woodworkers, carvers, painters, polishers).
- Piece-rate payout ledger: Tracking wages based on completed units or stages rather than just monthly salaries.
- Cash advances and weekly payout settlements.

### 6. Job Work & Subcontractor Tracking
- Issue of raw materials to external job workers (e.g., brass casting or fabric stitching).
- Job Work Delivery Challans (GST Rule 55 compliant).
- Wastage and scrap reconciliation upon material return.

### 7. Export Invoicing & Shipping Documentation
- Multi-currency support (USD, EUR, GBP, AED, INR).
- Commercial Invoice & Consular Invoice generation.
- Packing List with Carton dimensions, Net Weight, Gross Weight, and Total **CBM (Cubic Meters)** for container planning (20ft / 40ft High Cube containers).
- Port of Loading, Port of Discharge, Vessel name, and Letter of Credit (LC) tracking.
- Letter of Undertaking (LUT) export invoicing without IGST.

---

## 9. Technical Risks & Red Flags

1. **Catastrophic Security Risk (CVSS 9.8):**
   - The hardcoded credentials in `Login.jsx` and plaintext passwords in Firestore mean the existing code cannot be exposed to the public internet under any circumstances.
2. **Data Leakage in Multi-Tenancy:**
   - Attempting to add multi-tenancy as a simple field filter (`where("tenantId", "==", userTenant)`) in client code without strict **Firebase Security Rules** guarantees that any tech-savvy user can query or alter competitors' data.
3. **Firestore Read Quota Exhaustion:**
   - The current data-fetching pattern loads entire collections on component load. For an ERP with 10,000 orders, 5,000 inventory items, and 200 artisans, a single page reload will trigger 15,000+ document reads, leading to immediate Firestore quota exhaustion or massive bills.
4. **State Fragmentation & Performance Lag:**
   - The absence of a centralized client-side cache (Zustand or TanStack Query) means every page change triggers duplicate reads for `settings`, `customers`, and `items`.
5. **No Concurrency Control:**
   - Simultaneous edits to inventory or orders by multiple users will overwrite each other because Firestore transactions (`runTransaction`) are not implemented.

---

## 10. Recommended New Architecture

To build a production-grade, secure, multi-tenant SaaS for handicraft manufacturers, the architecture must transition to the following pattern:

```
┌─────────────────────────────────────────────────────────────────┐
│               React 19 + Vite Frontend SPA                     │
│  (Tailwind CSS v4 + React Router v7 + Lucide Icons + Zustand)   │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                    HTTPS Requests / Firebase SDK
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│         Authentication & Tenant Authorization Barrier          │
│   - Firebase Auth (Email/Password, Phone OTP, Google OAuth)     │
│   - Custom JWT Claims: { tenantId: "mfg_123", role: "Manager" } │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                  Google Cloud Firestore                         │
│                  Path-Based Tenancy Model:                      │
│                                                                 │
│   /tenants/{tenantId}/                                          │
│       ├── rawMaterials/{materialId}                             │
│       ├── products/{productId}/bom/{bomItemId}                  │
│       ├── productionOrders/{orderId}/stages/{stageId}           │
│       ├── artisans/{artisanId}/payouts/{payoutId}               │
│       ├── salesOrders/{orderId}                                 │
│       ├── invoices/{invoiceId}                                  │
│       ├── shipments/{shipmentId}                                │
│       └── settings/config                                       │
│                                                                 │
│   Firestore Security Rules enforce:                             │
│   request.auth.token.tenantId == tenantId                       │
└────────────────────────────────┬────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                Firebase Cloud Functions v2                      │
│   - PDF Document Generation (Invoices, Packing Lists)           │
│   - Atomic Inventory Deductions (runTransaction)                │
│   - Subscription & Billing Webhooks (Stripe / Razorpay)         │
│   - Audit Logging & Sequence Counters (INV-2026-001)            │
└─────────────────────────────────────────────────────────────────┘
```

### Core Architectural Upgrades:
1. **Tenancy Model:** Use hierarchical, path-based collections (`/tenants/{tenantId}/...`). This makes security rules simple, foolproof, and completely prevents data leaks between manufacturers.
2. **Authentication:** Standard Firebase Auth with Custom Claims injected via an Admin Cloud Function upon company creation.
3. **State Management:** Introduce **Zustand** for lightweight global UI and tenant state, paired with **TanStack Query (React Query)** for caching Firestore query results.
4. **Storage:** Firebase Storage for product design blueprints, CAD files, material photos, and signed dispatch notes.

---

## 11. Step-by-Step Migration Roadmap

```mermaid
timeline
    title 6-Phase Migration Roadmap: RMS to Handicraft SaaS
    Phase 1 : Workspace Isolation : Create clean repository clone : Configure fresh Firebase project : Strip mock json-server
    Phase 2 : Auth & Multi-Tenancy : Firebase Auth implementation : Custom claims : Path-based Firestore security rules : Company onboarding
    Phase 3 : Catalog & Inventory : Raw materials ledger : Finished products master : Multi-level BOM engine
    Phase 4 : Manufacturing Engine : Shop-floor stage routing : Artisan piece-rate tracking : Job work & subcontractor challans
    Phase 5 : B2B & Export Invoicing : Multi-rate GST invoices : Export packing list & CBM engine : Professional A4 PDF generation
    Phase 6 : Production Hardening : Cloud Functions for atomic stock : SaaS subscription billing : End-to-end user testing
```

### Phase 1: Clean Workspace Isolation (Zero Impact on Original Project)
1. Maintain the original restaurant repository as a frozen backup.
2. In the new workspace (`Handicraft-SaaS`), remove legacy artifacts:
   - Remove `db.json`, `routes.json`, `json-server.json`, `scripts/patch-lodash-id.cjs`.
   - Remove unused stub [Billing.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Billing.jsx) and unused [apiClient.js](file:///d:/AllProjects/Handicraft-SaaS/src/services/apiClient.js).
3. Connect a completely fresh, dedicated Firebase project in `.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`

### Phase 2: Security, Authentication & Multi-Tenancy Core
1. Delete hardcoded admin bypass and plaintext password handling in [Login.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Login.jsx).
2. Implement **Firebase Authentication** (`signInWithEmailAndPassword`, `signOut`, password reset).
3. Implement tenant registration flow: Company registers -> Cloud Function creates company profile and assigns `{ tenantId, role: "Owner" }` custom claims to the user token.
4. Deploy robust `firestore.rules` guaranteeing strict tenant isolation:
   ```javascript
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /tenants/{tenantId}/{document=**} {
         allow read, write: if request.auth != null && request.auth.token.tenantId == tenantId;
       }
     }
   }
   ```

### Phase 3: Raw Materials, Products & Bill of Materials (BOM)
1. Create `RawMaterials` module: Name, Category (Wood, Brass, Chemical, Fabric), UOM, Unit Cost, Current Stock, Reorder Level.
2. Refactor [Menu.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Menu.jsx) into `ProductMaster`: SKU, Category, Dimensions, Base Price, Finish, Photo Gallery.
3. Build the **BOM Sub-Module**: Connect each finished product to a list of raw material requirements with exact quantity ratios.

### Phase 4: Production Lifecycle, Artisans & Subcontractors
1. Refactor [KitchenDisplay.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/KitchenDisplay.jsx) into `ShopFloorTracking`: Stage progression Kanban (Seasoning -> Cutting -> Carving -> Assembly -> Polishing -> Packing).
2. Refactor [Staff.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Staff.jsx) into `ArtisanManagement`: Track artisan skills, assigned job orders, completed quantities, and piece-rate wage calculations.
3. Add `JobWork`: Create delivery challans for external vendors, record outbound material, and log finished parts received.

### Phase 5: Domestic Sales, Export Documentation & PDF Engine
1. Refactor [POSBilling.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/POSBilling.jsx) into `B2BInvoicing`:
   - Customer selection with GSTIN / Country.
   - HSN Code selection and automatic CGST/SGST vs. IGST calculation.
   - Multi-currency toggle with exchange rate conversion for export orders.
2. Build **Export Shipping Module**:
   - Packaging Calculator: Input box dimensions (L x W x H in cm) -> Auto-compute **Cartons & Total CBM**.
   - Container load estimation (20ft = ~28 CBM, 40ft = ~58 CBM, 40ft HC = ~68 CBM).
3. Replace [Receipt.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Receipt.jsx) with a high-fidelity **A4 PDF Engine** using `@react-pdf/renderer` for Tax Invoices, Packing Lists, and Job Cards.

### Phase 6: Subscriptions, Analytics & Deployment
1. Update [Dashboard.jsx](file:///d:/AllProjects/Handicraft-SaaS/src/pages/Dashboard.jsx) with manufacturing analytics (WIP units, monthly sales, raw material inventory value, pending export shipments).
2. Implement SaaS subscription management (Free Trial, Standard, Enterprise limits).
3. Set up CI/CD deployment pipeline (Vite build on Vercel / Netlify / Firebase Hosting).

---

## 12. Final Recommendation

### Architectural Verdict: **Hybrid Migration (Retain UI Shell, Rebuild Data & Business Logic)**

| Aspect | Recommendation |
| :--- | :--- |
| **Keep / Retain** | The Vite build system, Tailwind CSS styling foundation, React Router layout hierarchy, and UI component structures (cards, modal patterns, tables, charts, and sidebar collapse system). |
| **Purge / Delete** | All restaurant-specific logic: Table layout editor, table QR generator, customer self-order menu, KOT tickets, student card discounts, mock `json-server`, and hardcoded admin authentication. |
| **Rebuild From Scratch**| The complete data access layer, Firebase Auth integration, multi-tenant path hierarchy, Firestore security rules, state management, and all manufacturing-specific domains (BOM, Inventory, Production Stages, Artisans, Export CBM & Packaging). |

This strategy allows you to capitalize on the polished, modern React UI look-and-feel of the existing application while eliminating all security flaws and establishing an enterprise-grade, scalable foundation for your **Handicraft Manufacturing SaaS**.
