# PRIVATE PILOT ONBOARDING & TRAINING GUIDE

**Project:** Handicraft Multi-Tenant Manufacturing SaaS  
**Audience:** Pilot Implementation Engineers, Plant Managers, Factory Owners & Operations Leads  
**Scope:** Private Pilot Onboarding for Domestic Furniture & Export Handicraft Manufacturers  
**Effective Period:** 30-Day Guided Pilot Run  

---

## 1. Governance, Authorization & Data Safety Protocol

Before initiating onboarding with any pilot manufacturing enterprise, the implementation team must execute the following safety controls:

1. **Explicit Company Authorization:** Obtain a signed *Private Pilot Participation Agreement* specifying:
   - Non-production/staging system parameters.
   - Authorized users and factory locations.
   - Explicit confirmation that payment processing remains in **sandbox simulation mode**.
2. **Zero Unauthorized Data Ingestion:** Real customer lists, vendor banking details, or proprietary design CAD files must **NEVER** be imported into staging or public clouds without written customer consent. Pilot testing must use realistic, obfuscated entity profiles.
3. **Data Segregation:** Each pilot enterprise receives an isolated tenant partition (e.g., `company-marwar-furniture`, `company-thar-exports`). No shared database tables or cross-tenant visibility.
4. **Backup & Rollback Assurance:** Point-in-time daily snapshots enabled on Firestore. In case of user error, tenant subcollections can be restored independently without affecting other tenants.

---

## 2. Onboarding Track A: Domestic Wooden Furniture Manufacturer

*Archetype: Solid Wood & Bone Inlay Furniture Maker (e.g., Jodhpur / Saharanpur domestic market).*

```mermaid
graph TD
    A[1. Provision Tenant & Owner Login] --> B[2. Configure Factory & GSTIN in Settings]
    B --> C[3. Setup Timber Yards & Warehouses]
    C --> D[4. Ingest Raw Timber & Fittings Catalog]
    D --> E[5. Build Multi-Stage BOMs with Wastage]
    E --> F[6. Register Master Artisans & Piece-Rates]
    F --> G[7. Run Production Batch Order]
    G --> H[8. Conduct QC Inspection & Stock FG]
    H --> I[9. Issue Sales Order, GST Invoice & Payment]
```

### Step 1: Account Creation & Owner Access
- Navigate to the onboarding registration URL: `/register`.
- Register the primary enterprise account:
  - Enterprise Name: `Marwar Woodcrafts & Inlay Pvt Ltd`
  - Business Type: `Domestic Solid Wood & Inlay Furniture`
  - Currency: `INR (₹)`
  - Owner Email: `owner@marwarwoodcrafts.in`
- Log in and verify that the Owner badge and company name appear in the top-left sidebar header.

### Step 2: Factory Legal & Compliance Setup
- Navigate to **Company Settings** (`/settings`):
  - Enter Registered Address: `Plot No. 42, Heavy Industrial Area, Boranada, Jodhpur`.
  - Enter State: `Rajasthan`, GST State Code: `08`.
  - Enter GSTIN: `08AAACM1234F1Z5`, PAN: `AAACM1234F`.
  - Toggle **RCM Applicability**: Enable for tracking purchases from unregistered local timber fellers or casual Karigars under Section 9(3)/9(4) of the CGST Act.
  - Bank Account Details: Bank Name, Account Number, and IFSC Code for invoice remittance instructions.
  - Click **Save Settings** and verify the green success toast.

### Step 3: Warehouse Architecture
- Navigate to **Warehouses** (`/warehouses`):
  - Create Warehouse 1: `Jodhpur Timber & Raw Lumber Yard` (Type: `RAW_MATERIAL`, Location: Boranada Yard A).
  - Create Warehouse 2: `Finished Furniture Central Depot` (Type: `FINISHED_GOODS`, Location: Boranada Depot B).

### Step 4: Raw Material Catalog & Opening Stock
- Navigate to **Raw Materials** (`/raw-materials`):
  - Add `Seasoned Sheesham Wood (Dalbergia sissoo) Timber`: UOM `CUBIC_FEET`, Reorder Level: `50 CFT`, Unit Cost: `₹1,850`.
  - Add `Solid Brass Antique Cast Drawer Pulls`: UOM `PIECES`, Reorder Level: `100 PCS`, Unit Cost: `₹140`.
  - Add `Polyurethane Matte Natural Wood Sealer`: UOM `LITRES`, Reorder Level: `20 LTR`, Unit Cost: `₹420`.
- Record opening stock balances via Goods Receipt Note (GRN) under **Purchases & GRN** (`/purchases`).

### Step 5: Product Master & Bill of Materials (BOM)
- Navigate to **Products** (`/products`):
  - Create Finished Product: `Royal Jodhpur Sheesham 6-Seater Dining Table` (SKU: `FURN-TBL-001`, HSN: `94036000`, GST Rate: `18%`, Selling Price: `₹42,000`).
- Navigate to **Bill of Materials** (`/bom`):
  - Create BOM for `FURN-TBL-001` (Version: `1.0`):
    - Raw Material: Sheesham Wood Timber: `8.5 CFT` per table with `5%` expected saw-dust/cutting wastage.
    - Hardware: Solid Brass Pulls: `8 Pieces`.
    - Labor Operations: Wood Seasoning & Cutting (6 hrs @ ₹120/hr), Master Joinery (14 hrs @ ₹180/hr), Polishing (4 hrs @ ₹150/hr).
    - Factory Overhead: ₹1,200/table.
  - Activate BOM.

### Step 6: Artisan Setup & Shop-Floor Execution
- Navigate to **Artisans & Karigars** (`/artisans`):
  - Register Master Artisan: `Ramzan Mistri` (Skill: Master Wood Carving, Employment: `PIECE_RATE`, Rate: `₹850` per accepted table).
- Navigate to **Production Orders** (`/production-orders`):
  - Create Order: Batch of 10 Dining Tables for `WH-JODH-FG`.
  - Release Order: Verify raw lumber is atomically reserved from the timber yard.
- Navigate to **Shop Floor Kanban** (`/shop-floor`):
  - Move work orders through Kanban stages: Cutting $\rightarrow$ Joinery $\rightarrow$ Polishing $\rightarrow$ QC.
- Log Artisan Work: Record 10 units produced by Ramzan Mistri.

### Step 7: Quality Inspection (QC Gate) & Stock Receipt
- Navigate to **Quality Control** (`/quality-control`):
  - Inspect Batch: Record `10 Inspected`, `9 Accepted`, `0 Rejected`, `1 Rework`.
  - Confirm QC score: `90%`.
  - Approved 9 units are automatically receipted into `Finished Furniture Central Depot`.
  - Ramzan Mistri's earned wages automatically credit $9 \times ₹850 = ₹7,650$.

### Step 8: Domestic Sales, GST Invoicing & Payment Settlement
- Navigate to **Sales Orders** (`/sales-orders`):
  - Create order for `Urban Living Home Studios`, New Delhi (10 tables @ ₹42,000 = ₹420,000).
  - Tax Type: `INTER_STATE_IGST` (18% = ₹75,600). Total: ₹495,600.
  - Confirm Order: System reserves 9 tables in finished stock and flags 1 table shortage.
- Navigate to **GST & Export Invoices** (`/invoices`):
  - Generate Tax Invoice: Verify sequential numbering `INV/2026-27/0001` and tax breakdown.
- Navigate to **Payments & Outstandings** (`/payments`):
  - Customer transfers ₹442,500 via RTGS.
  - Record payment against `INV/2026-27/0001`. Verify remaining outstanding reflects ₹53,100.
  - Preview balanced General Ledger entry.

---

## 3. Onboarding Track B: Export Handicraft Manufacturer

*Archetype: Export House shipping brass lanterns and metal artefacts to Europe/USA (e.g., Jodhpur / Moradabad exporter).*

```mermaid
graph TD
    A[1. Provision Export Tenant in EUR/USD] --> B[2. Setup IEC, LUT & Customs Port in Settings]
    B --> C[3. Setup Raw Metal Depot & Bonded CFS]
    C --> D[4. Ingest Brass Sheets & Export Cartons]
    D --> E[5. Build Zero-Tax Export BOMs]
    E --> F[6. Issue External Job Work Challans]
    F --> G[7. Generate Export Order & LUT Invoice]
    G --> H[8. Calculate Master Carton CBM & Pack]
    H --> I[9. Dispatch Container & Settle SWIFT Forex]
```

### Step 1: Export Enterprise Setup & Customs Configuration
- Register tenant: `Thar Desert Artisans Export House`.
- Navigate to **Company Settings** (`/settings`):
  - Select Primary Operating Currency: `EUR (€)`.
  - In tab **Export & Customs**:
    - Enter 10-digit Import Export Code (IEC): `0819001234`.
    - Enter Letter of Undertaking (LUT) Number: `AD080326001245P`.
    - Enter LUT Expiry Date: `2027-03-31`.
    - Enter Default Port of Export: `INMUN1 (Mundra Port, Gujarat)`.
  - In tab **Bank & Invoicing Details**:
    - Enter Bank Name, Beneficiary Name, Account Number.
    - Enter SWIFT / BIC Code: `HDFCINBBXXX` (mandatory for overseas wire remittances).
    - Enter Statutory LUT Declaration: `"SUPPLY MEANT FOR EXPORT UNDER LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX (ARN: AD080326001245P)"`.
  - Save settings.

### Step 2: Export Warehouse Topology
- Navigate to **Warehouses** (`/warehouses`):
  - Warehouse 1: `Basni Brass Sheet & Ingot Storage` (Type: `RAW_MATERIAL`).
  - Warehouse 2: `Export Bonded Container Freight Station (CFS)` (Type: `FINISHED_GOODS`).

### Step 3: Raw Materials & Packaging Master
- Navigate to **Raw Materials** (`/raw-materials`):
  - Add `20-Gauge High-Purity Brass Sheet (CuZn37)`: UOM `KILOGRAMS`, Unit Cost: `₹580/kg`.
  - Add `Beveled Stained Amber Glass Inserts`: UOM `PIECES`, Unit Cost: `₹95/piece`.
  - Add `7-Ply Heavy Corrugated Export Master Shipping Carton`: UOM `PIECES`, Unit Cost: `₹185/carton`.

### Step 4: Finished Goods & Zero-Tax Export BOM
- Navigate to **Products** (`/products`):
  - Create Product: `Hand-Pierced Moroccan Brass Filigree Lantern` (SKU: `EXP-LNT-001`, HSN: `94055000`, Export Price: `€48.00 EUR`, GST Rate: `0% - Zero-Rated under LUT`).
- Navigate to **Bill of Materials** (`/bom`):
  - Define brass sheet weight (2.4 kg), glass inserts (4 pcs), master artisan piercing hours, and electro-bronze plating subcontracts.

### Step 5: External Job Work Subcontracting
- Navigate to **External Job Work** (`/job-work`):
  - Issue job work challan for antique bronze patina electroplating.
  - Reconcile inward receipt: Record accepted units and contractor charges.

### Step 6: Export Sales Order & LUT Zero-Tax Invoice
- Navigate to **Buyer & Customer CRM** (`/buyers`):
  - Add German Buyer: `Bavaria Home & Living GmbH`, Am Sandtorkai 48, 20457 Hamburg, Germany (EORI: `DE1234567890`, Currency: `EUR`).
- Navigate to **Sales Orders** (`/sales-orders`):
  - Create Order `EXP-2026-0001`: 120 lanterns @ €48.00 = `€5,760.00 EUR`.
  - Tax Type: `EXPORT_ZERO_RATED_LUT`. Tax Amount: `€0.00`.
- Navigate to **GST & Export Invoices** (`/invoices`):
  - Generate Export Invoice `EXP/2026-27/0001` with LUT statutory ARN printed on the face.

### Step 7: Packaging & CBM Container Calculation
- Navigate to **Packing & CBM Calc** (`/packing-lists`):
  - Define Master Shipping Carton: `60 cm` (Length) $\times$ `40 cm` (Width) $\times$ `30 cm` (Height).
  - Single Carton CBM: $\frac{60 \times 40 \times 30}{1,000,000} = 0.072\text{ m}^3$.
  - 6 lanterns per carton $\rightarrow$ 20 master cartons for 120 lanterns.
  - Total Consignment CBM: $20 \times 0.072 = \mathbf{1.440\text{ m}^3}$.
  - Enter Shipping Details: MSC Container `MSCU-9928102`, Customs Seal `IN-CUST-448201`, Gross Weight: `252 kg`.
  - Generate Export Packing List.

### Step 8: Dispatch & Overseas SWIFT Forex Settlement
- Navigate to **Dispatch & Logistics** (`/dispatch`):
  - Execute dispatch; release reserved stock from the Bonded CFS.
- Navigate to **Payments & Outstandings** (`/payments`):
  - German buyer wire arrives via SWIFT transfer: `€5,760 EUR`.
  - Booked exchange rate at order booking: `1 EUR = ₹90.00` (₹518,400).
  - Realized exchange rate at bank credit: `1 EUR = ₹91.50` (₹527,040).
  - Record payment: System automatically calculates **₹8,640 Forex Gain (Gain on Foreign Exchange)** and posts balanced ledger entries.

---

## 4. Role-Based Staff Training Matrix

| User Role | Assigned Pages | Key Operational Responsibilities & Training Focus |
|---|---|---|
| **Company Owner** | All Pages + Billing | Executive dashboard review, company settings, bank setups, and subscription quota monitoring. |
| **Plant Manager** | Dashboard, BOM, Production, QC, Inventory, Reports | Master production schedule, BOM approval, bottleneck identification, and gross margin analysis. |
| **Production Supervisor** | Production Orders, Shop Floor Kanban, Artisans, Job Work, QC | Daily work order release, artisan piece-rate logging, subcontractor challans, and QC pass/fail gates. |
| **Inventory Storekeeper** | Purchases & GRN, Raw Materials, Warehouses, Finished Goods | Material receiving against POs, inspection of lumber/metals, stock issue to shop-floor, reorder level alerts. |
| **Sales & Export Executive** | Buyers CRM, Quotations, Sales Orders, Invoices, Packing Lists, Dispatch | Domestic client pricing, export buyer communications, LUT order confirmation, CBM carton calculation, and dispatch tracking. |
| **Accounts & Compliance** | Invoices, Payments, Purchases, Artisans, Reports | GST tax compliance (CGST/SGST vs IGST), LUT ARN maintenance, artisan piece-rate payouts, customer outstanding aging, and Forex gain/loss reconciliation. |

---

## 5. Pilot Feedback Loop & Support Protocol

During the 30-day pilot:
- **Dedicated Implementation Slack / WhatsApp Channel:** Same-day triage for operational queries.
- **Weekly Production Audit:** Review raw material variance against actual finished goods yield.
- **Incident Severity SLA:**
  - P0 (System blocking factory dispatch): < 2 hours response.
  - P1 (Workflow disruption with workaround): < 8 hours resolution.
  - P2 (Calculation or usability suggestion): Logged for scheduled bi-weekly sprint release.
