# ARTISAN CLOUD — COMPLETE UI COLOR & THEME AUDIT REPORT

**Project:** `D:\AllProjects\Handicraft-SaaS`  
**Date:** 2026-10-16  
**Auditor:** Senior UI/UX Designer & SaaS Design System Architect  
**Scope:** Complete inspection of 35+ ERP routes, shared layouts, navigation, forms, modals, tables, and analytics.

---

## 1. Executive Summary

A comprehensive visual and technical audit of the Artisan Cloud Handicraft Manufacturing SaaS was conducted. The application comprises over 35 ERP modules spanning procurement, inventory, BOM, production, job work, quality control, dispatch, billing, and platform administration.

### Primary Audit Findings:
1. **Severe Inconsistency Between Layout and Pages:**
   - `MainLayout.jsx` had a hardcoded light beige background (`background: #f8f4f0;`) and pure white header (`#ffffff`).
   - Concurrently, all Phase 4, Phase 5, and Phase 6 manufacturing pages (`Dashboard.jsx`, `Products.jsx`, `BOM.jsx`, `ProductionOrders.jsx`, `ShopFloorBoard.jsx`, `Purchases.jsx`, `Invoices.jsx`, `Settings.jsx`, etc.) were hardcoded with dark slate backgrounds (`bg-slate-900`, `bg-slate-950`, `border-slate-800`).
   - Legacy and Phase 1-3 pages (`Staff.jsx`, `Tables.jsx`, `StudentVerification.jsx`) were hardcoded with white backgrounds (`bg-white`, `border-slate-200`).
   - This created jarring visual seams where a light header sat atop a dark container, or navigation between pages caused dramatic screen flashes from dark slate to blinding white.

2. **Severe Contrast & Readability Bugs:**
   - `Dashboard.jsx` (Line 298): Page title `h1` used `text-slate-100`. In a light background container, this resulted in white text on an off-white background (contrast ratio **~1.1:1**, severely failing WCAG AA).
   - Form inputs across manufacturing pages used `bg-slate-950 border border-slate-800 text-slate-200` with unstyled placeholder text, rendering placeholders invisible in multiple browser configurations.
   - Native `<select>` dropdowns: Windows and Chromium browsers render native select option lists with the operating system default background (often white) while text colors inherited dark values, causing white-on-white text in dropdown popups.
   - Status badges used low-contrast opacity combinations (e.g., `bg-amber-500/20 text-amber-300`) that wash out completely against light surfaces.

3. **Complete Absence of Global Theme Switching:**
   - No `ThemeContext` or theme state provider existed.
   - No theme switcher existed in `MainLayout` header, `Settings`, `Login`, or `Register`.
   - `index.html` contained hardcoded restaurant management metadata (`RMS — Restaurant Management System`) and lacked an anti-flash theme script.
   - OS dark/light mode preference (`prefers-color-scheme`) was entirely ignored.

---

## 2. Page-by-Page Audit Matrix

| Page / Route | Primary Background | Text Colors Used | Major Contrast & UI Issues Identified |
| :--- | :--- | :--- | :--- |
| **Login (`/login`)** | `from-slate-950 to-indigo-950` | `text-slate-900`, `text-slate-600` | Right form container hardcoded to `bg-white`; in dark mode, stark white box clashes with dark gradient; no theme switcher. |
| **Register (`/register`)** | `from-slate-950 to-indigo-950` | `text-slate-900`, `text-slate-600` | Main form container hardcoded `bg-white border-slate-100`; step indicators unreadable on white; inputs lack dark mode styling. |
| **Dashboard (`/dashboard`)** | `bg-slate-900` inside `#f8f4f0` | `text-slate-100`, `text-slate-400` | Header title `text-slate-100` invisible on light canvas; dark slate cards clash with `#f8f4f0` layout wrapper. |
| **Products (`/products`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100`, `text-slate-300` | Filter bar and table headers hardcoded dark; image placeholders wash out; pagination controls lack light mode styling. |
| **Raw Materials (`/raw-materials`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100`, `text-slate-400` | Stock threshold progress bars have low contrast borders; unit selector dropdown options unreadable. |
| **BOM (`/bom`)** | `bg-slate-900` | `text-slate-100`, `text-slate-300` | Tree hierarchy lines (`border-slate-800`) invisible in light canvas; cost breakdown badges wash out. |
| **Purchases & GRN (`/purchases`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100`, `text-slate-400` | PO item addition modal hardcoded dark; invoice upload dropzone border contrast fails 3:1. |
| **Production Orders (`/production-orders`)**| `bg-slate-900` | `text-slate-100` | Production status pill badges (`bg-blue-500/20 text-blue-400`) have insufficient contrast against white surfaces. |
| **Shop Floor Kanban (`/shop-floor`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100`, `text-slate-300` | Kanban lane headers clash with page canvas; stage completion checkmarks wash out. |
| **Artisans & Karigars (`/artisans`)** | `bg-slate-900` | `text-slate-100`, `text-slate-400` | Piece-rate ledger modal and skill rating stars have inconsistent colors; artisan bank account inputs unstyled for light mode. |
| **Job Work (`/job-work`)** | `bg-slate-900` | `text-slate-100` | Challan preview table headers blend into row backgrounds; vendor contact chips hardcoded dark. |
| **Quality Control (`/quality-control`)** | `bg-slate-900` | `text-slate-100`, `text-slate-400` | Inspection checklists pass/fail toggle buttons have low active contrast; defect photo placeholders unstyled. |
| **Finished Goods (`/finished-goods`)** | `bg-slate-900` | `text-slate-100` | Batch valuation cards hardcoded dark; QR code background container lacks border definition. |
| **Production Costing (`/production-costing`)**| `bg-slate-900` | `text-slate-100` | Cost element percentage distribution bars have poor color differentiation. |
| **Buyers & CRM (`/buyers`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100` | Credit limit bar indicator washes out; buyer GSTIN verification tag has low contrast. |
| **Quotations (`/quotations`)** | `bg-slate-900` | `text-slate-100` | Proforma print preview modal lacks proper light mode paper style; currency toggle buttons unreadable. |
| **Sales Orders (`/sales-orders`)** | `bg-slate-900` | `text-slate-100`, `text-slate-400` | Order timeline steps blend into card background; payment terms dropdown text unreadable. |
| **Invoices (`/invoices`)** | `bg-slate-900` | `text-slate-100` | Tax breakdown summary cards hardcoded dark; invoice table row hover state indistinct. |
| **Packing Lists (`/packing-lists`)** | `bg-slate-900` | `text-slate-100` | CBM calculator inputs have invisible borders in light mode; container net weight badge contrast poor. |
| **Dispatch & Logistics (`/dispatch`)** | `bg-slate-900` | `text-slate-100` | Transporter docket tracking timeline blends into background; shipping mark textarea unstyled. |
| **Payments & Outstandings (`/payments`)** | `bg-slate-900` | `text-slate-100` | Aging buckets (0-30, 31-60, 60-90, 90+) color accents clash with layout background. |
| **Inventory & Stock (`/inventory`)** | `bg-slate-900` | `text-slate-100` | Low-stock alert cards have red border on dark background that hurts readability. |
| **Suppliers (`/suppliers`)** | `bg-slate-900` | `text-slate-100` | Payment terms dropdown and rating stars have poor contrast against background. |
| **Warehouses (`/warehouses`)** | `bg-slate-900` | `text-slate-100` | Storage bin grid visualization lacks clear cell boundaries. |
| **Manufacturing Reports (`/manufacturing-reports`)** | `bg-slate-900` | `text-slate-100` | Chart grid lines (`rgba(255,255,255,0.05)`) invisible in light canvas; axis tick labels dark. |
| **Subscription Plans (`/subscription-plans`)** | `bg-slate-900` | `text-slate-100` | Pricing tier cards hardcoded dark; feature checkmarks wash out against light surfaces. |
| **Company Settings (`/settings`)** | `bg-slate-900`, `bg-slate-950` | `text-slate-100` | Tab navigation buttons and all form inputs hardcoded dark slate; no theme configuration tab. |
| **Platform Super Admin (`/platform-admin`)** | `bg-slate-900` | `text-slate-100` | Global tenant table, MRR metrics, and tenant suspension modals hardcoded dark slate. |
| **Team & Staff (`/staff`)** | `bg-white`, `bg-slate-50` | `text-slate-900`, `text-slate-600` | Hardcoded light mode; blinding white in dark room; role badges clash with dark sidebar. |
| **Customer Menu / Orders / POS** | `bg-white` | `text-slate-900` | Legacy restaurant screens hardcoded light mode with orange accents. |

---

## 3. Component & Layout Audit

### 3.1 MainLayout (`src/layouts/MainLayout.jsx`)
- **Root Background:** Hardcoded `background: #f8f4f0;` inside `<style>` block.
- **Top Header:** Hardcoded `background: #ffffff; border-bottom: 1px solid #e8e0d5;`.
- **Header Elements:**
  - Sidebar toggle buttons: `background: #faf7f4; border: 1px solid #e8e0d5; color: #555;`
  - Title & subtitle: `color: #1c1c2e;` and `color: #888;`
  - Profile chip: `color: #0f172a;`
- **Missing Elements:** No Theme Switcher component anywhere in the header.

### 3.2 Sidebar Navigation (`src/layouts/Sidebar.jsx`)
- **Sidebar Container:** Hardcoded `background: #0f172a; border-right: 1px solid #1e293b;`.
- **Navigation Links:** `.sb-row` hardcoded `color: #94a3b8;` with hover `background: #1e293b; color: #fff;`.
- **Active Navigation:** Hardcoded `background: #f97316; color: #fff;`.
- **Theme Awareness:** Completely static dark sidebar; in a full Light Mode, does not adapt to cohesive surface styling or provide user feedback.

### 3.3 Form Inputs, Native Selects, Textareas
- Form controls across 25+ pages use `bg-slate-950 border border-slate-800 text-slate-200`.
- **Browser Autofill:** Default Chrome/Edge autofill styles (`:-webkit-autofill`) force pale yellow or light blue backgrounds with black text, completely breaking the dark UI aesthetic.
- **Native Selects:** `<select>` controls lacked dark styling on `<option>` tags, leading to white background dropdown popups with unreadable text on Windows.
- **Placeholder Text:** `placeholder:text-slate-400` washes out on white surfaces and is nearly invisible on dark backgrounds without explicit opacity.

### 3.4 Data Tables
- Table headers (`<thead>`) on many pages use `bg-slate-950/80` with `text-slate-400`. In light mode, this dark header on light background creates high cognitive load.
- Table borders (`divide-slate-800`) are invisible in light mode.
- Empty states and pagination footers lack semantic background variables.

### 3.5 Charts & Analytics (Chart.js)
- `Dashboard.jsx`, `ManufacturingReports.jsx`, `Reports.jsx` register Chart.js scales with hardcoded tick colors (`#64748b`), grid line colors (`rgba(255, 255, 255, 0.05)`), and legend labels (`#94a3b8`).
- When viewed in light mode, the light grid lines are invisible, and tick labels have low contrast.
- Chart instances do not listen to theme change events, requiring manual page reload to adopt new palette styles.

---

## 4. Remediation Plan

1. **Global CSS Custom Property System (`src/index.css`):**
   - Implement the exact recommended semantic color tokens for Light Mode and Dark Mode.
   - Configure Tailwind CSS v4 `@custom-variant dark (&:where(.dark, .dark *));`.
   - Provide cascading base styles for `body`, `input`, `select`, `textarea`, `table`, `th`, `td`, `modal`, `button`, and `autofill`.
   - Implement smart utility class remapping so that existing `bg-slate-900`, `bg-white`, `border-slate-800`, `border-slate-200` automatically adapt to the active theme tokens.

2. **Global Theme Provider & Switcher (`ThemeContext.jsx` & `ThemeToggle.jsx`):**
   - Provide Light, Dark, and System (OS sync via `matchMedia`) modes.
   - Persist to `localStorage.getItem('artisan_theme')`.
   - Embed anti-flash inline script in `index.html` `<head>`.
   - Add theme switchers in:
     - Header (`MainLayout.jsx`)
     - Settings page (`Settings.jsx`)
     - Login page (`Login.jsx`)
     - Registration page (`Register.jsx`)

3. **Chart.js Theme Sync (`chartTheme.js`):**
   - Create a reactive theme synchronization helper for Chart.js defaults (grid, ticks, tooltips, legends) that re-renders charts instantly upon theme toggle.

4. **Automated Visual Verification:**
   - Execute Playwright real-browser tests in Light Mode, Dark Mode, and System Mode across all routes.
   - Verify zero contrast violations, zero white-on-white or dark-on-dark text, and clean persistence across reloads.
