# ARTISAN CLOUD — COMPLETE SOFTWARE UI/UX AUDIT REPORT

**Date:** 2026-10-16  
**Project:** `D:\AllProjects\Handicraft-SaaS`  
**Application Scope:** 35+ Multi-Tenant Manufacturing ERP Routes & Operations  
**Auditor:** Senior SaaS Product Designer & Enterprise ERP Usability Consultant  

---

## 1. Executive Summary

An exhaustive UI/UX and usability audit of Artisan Cloud was conducted across all 35+ routes, shared layouts, and core manufacturing workflows. While foundational multi-tenant data pipelines and Firebase emulators are established, the user experience exhibited significant friction points common in rapidly developed ERPs:

1. **Navigation Disorientation:** The sidebar displayed an unsegmented flat list of 24+ navigational links, causing visual overload and making core workflows (such as BOM, Purchases, and Production Orders) difficult to locate quickly.
2. **Missing Header Context:** `PAGE_TITLES` in `MainLayout.jsx` only recognized 10 legacy routes. Crucial manufacturing screens (e.g., `/products`, `/inventory`, `/bom`, `/purchases`, `/invoices`, `/quality-control`) defaulted to generic placeholder text ("Artisan Cloud — Manufacturing SaaS").
3. **Inconsistent Page Layouts & Typography:** Individual pages utilized ad-hoc heading sizes, inconsistent padding (`p-4` vs `p-8` vs `p-12`), mixed font families, and conflicting primary action buttons.
4. **Mobile & Tablet Overflow:** Several tabular data pages lacked responsive card fallbacks or overflow containers, leading to horizontal clipping on viewports under 768px.
5. **Component Duplication:** Tables, search filters, status badges, and modals were coded independently on each page without shared primitives, causing subtle visual inconsistencies between modules.
6. **Dark / Light Theme Inconsistencies:** Residual hardcoded utility classes (`bg-[#f4f7fe]`, `text-slate-900`, `bg-white`) caused contrast degradation on un-harmonized screens.

---

## 2. Page-by-Page Audit & Usability Findings

| Module / Route | Current Usability & Visual Issues | Priority | Planned UX Redesign |
| :--- | :--- | :--- | :--- |
| **Global Layout & Navigation** (`/`) | Flat list of 24 links; no categorization; no quick search; header missing titles for 20+ routes. | **Critical** | Group into 7 logical ERP sections (Overview, Masters, Procurement, Manufacturing, Sales & Export, Finance, Admin); collapsible categories; search bar; complete header dictionary. |
| **Dashboard** (`/dashboard`) | Overloaded cards with inconsistent heights; charts lacking responsive touch labels on small mobile. | **High** | Streamlined KPI StatCards; responsive grid (1 col mobile $\rightarrow$ 2 col tablet $\rightarrow$ 4 col desktop); clear quick-action bar. |
| **Product Master** (`/products`) | Cluttered form modal; table headers lack clear alignment; SKU search lacks instant debounce. | **High** | Unified `PageHeader` with "+ New Product" primary button; clean category pills; responsive table with image thumbnail fallback. |
| **Raw Materials** (`/raw-materials`) | Long forms with mixed units; minimum threshold alerts lack distinct status badges. | **High** | Segmented material categories (Timber, Metal/Brass, Lacquer, Hardware); visual low-stock indicator; standardized input units. |
| **Suppliers** (`/suppliers`) | Basic table; contact information crowded into narrow cells; no empty state illustration. | **Medium** | Clean card/table toggle; phone/email quick-actions; standardized `EmptyState` when no suppliers match query. |
| **Warehouses** (`/warehouses`) | Raw capacity indicators lack visual progress bars; location addresses overflow on mobile. | **Medium** | Visual utilization meters; clean warehouse cards; responsive modal for bin and shelf allocations. |
| **Inventory & Stock** (`/inventory`) | Heavy tabular display with 10+ columns; severe horizontal scrolling on mobile; valuation text small. | **Critical** | Summary stat cards (Total Valuation, Low Stock, Reserved Stock); responsive table with mobile-optimized card view; fast search. |
| **Bill of Materials** (`/bom`) | Complex nested BOM trees difficult to parse; cost calculation rows lack contrast. | **Critical** | Clean hierarchical item breakdown; unit cost badges; direct one-click duplicate BOM and export action. |
| **Production Orders** (`/production-orders`) | Status flags (Draft, Planned, In-Progress, Completed) use arbitrary badge styles; artisan assignment cluttered. | **High** | Standardized `StatusBadge` system; target vs actual progress bar; streamlined order creation modal with auto-fill BOM. |
| **Shop Floor Kanban** (`/shop-floor`) | Kanban columns cramped on viewports < 1024px; drag-and-drop handles hard to distinguish. | **High** | Smooth horizontal swipeable column lane on tablet/mobile; clean job cards with karigar avatars and time tracking. |
| **Artisans & Karigars** (`/artisans`) | Piece-rate ledger difficult to read; artisan craft skill tags inconsistent colors. | **Medium** | Craft specialty pills (Wood Carving, Inlay, Brass Cast); piece-rate payment tracker; quick contact buttons. |
| **External Job Work** (`/job-work`) | Vendor delivery dates and issue challans lack visual warning when overdue. | **High** | Overdue challan warning flags; material dispatch tracking; easy return entry flow. |
| **Quality Control (QC)** (`/quality-control`) | Pass/Fail counts lack distinct color differentiation; inspector notes cut off. | **High** | Clear inspection scorecard; visual pass/rework/reject breakdown with high-contrast color coding. |
| **Finished Goods** (`/finished-goods`) | Packaging status unclear; barcode/QR placeholder missing clear instructions. | **Medium** | Inspection-ready inventory cards; one-click "Create Packing List" shortcut; stock reservation pill. |
| **Buyer & Customer CRM** (`/buyers`) | International buyer details (Country, Currency, Incoterms) cramped; credit limit text muted. | **High** | Country flags / currency indicators; Incoterm tags (FOB, CIF, Ex-Works); export credit health badges. |
| **Quotations** (`/quotations`) | Proforma creation lacks item line preview; currency symbols hardcoded. | **High** | Clean multi-currency quotation builder; dynamic line calculation; status workflow (Draft $\rightarrow$ Sent $\rightarrow$ Approved). |
| **Sales Orders** (`/sales-orders`) | Export shipping terms not highlighted; shipment delivery dates easy to miss. | **High** | Clear order milestone tracker; domestic vs export tag; one-click transition to Commercial Invoice. |
| **GST & Export Invoices** (`/invoices`) | Tax breakout table dense; IRN/E-Way bill status difficult to spot; print layout crowded. | **Critical** | Tabbed views (All, Unpaid, Paid, Export); tax summary banner; print-optimized commercial invoice view. |
| **Packing & CBM Calc** (`/packing-lists`) | Container utilization (20ft / 40ft HC) math cramped; carton dimensions difficult to edit. | **High** | Visual CBM container fill meter; box count summary; carton breakdown with weight/dimension inputs. |
| **Dispatch & Logistics** (`/dispatch`) | Vehicle/container tracking number lack copy buttons; driver details disorganized. | **Medium** | Gate pass status cards; tracking number copy-to-clipboard button; carrier details layout. |
| **Payments & Ledger** (`/payments`) | Outstanding balances lack urgency cues; payment mode icons inconsistent. | **High** | Accounts receivable aging summary (0-30, 31-60, 60+ days); payment entry modal with auto-reconciliation. |
| **Manufacturing Reports** (`/manufacturing-reports`) | Reports list lacks quick date presets (Today, This Month, FY 2026-27); export buttons hidden. | **Medium** | Date range preset pill bar; quick CSV/PDF export buttons; clear metric trends. |
| **Teams** (`/staff`) | Card grid spacing erratic on small screens; role badges lacked consistent icons. | **Medium** | Clean grid; verified light/dark mode tokens; clear invitation modal with role descriptions. |
| **Subscription Plans** (`/subscription-plans`) | Feature comparison table text low contrast in dark mode; plan cards uneven heights. | **Medium** | Balanced pricing cards; active plan highlight banner; clear quota utilization bars. |
| **Company Settings** (`/settings`) | Tabs stacked vertically on mobile; GSTIN/IEC verification lack status indicators. | **Medium** | Responsive horizontal scrolling tab bar; clean input groups for Company Profile, Taxes & Bank Accounts. |
| **Platform Super Admin** (`/platform-admin`) | Tenant management table crowded; suspension switches lacked confirmation dialog. | **High** | Tenant health cards; confirmed tenant actions; tenant impersonation/audit modal. |

---

## 3. Systematic Improvement Plan

To transition Artisan Cloud into a world-class enterprise SaaS application, the following phases will be implemented:

1. **Foundational Design System:** Implement reusable primitives (`Button`, `Input`, `Select`, `PageHeader`, `DataTable`, `StatusBadge`, `StatCard`, `Modal`, `ConfirmDialog`, `EmptyState`, `LoadingSkeleton`) in `src/components/ui/`.
2. **Unified Navigation & AppShell:** Restructure `Sidebar.jsx` into 7 collapsible ERP modules with search, active indicators, and workspace badges. Update `MainLayout.jsx` with full route titles, breadcrumbs, and responsive header.
3. **Harmonized ERP Module Workflows:** Modernize and clean up key data tables, forms, and cards across all 35+ routes using the new components.
4. **Responsive Stress Testing:** Test viewports from 320px mobile to 1920px large desktop using Playwright, verifying zero overflow, accessible tap targets, and WCAG AA contrast.
5. **Comprehensive Verification:** Run production build, emulator unit and integration tests, and visual regression suites.
