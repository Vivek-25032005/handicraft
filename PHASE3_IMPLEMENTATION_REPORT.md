# PHASE 3 IMPLEMENTATION REPORT — HANDICRAFT ERP
**Multi-Tenant Manufacturing SaaS: Product Master, Raw Materials, Inventory Engine & BOM**

- **Project:** `D:\AllProjects\Handicraft-SaaS`
- **Architect:** Senior React, Firebase and Manufacturing ERP Architect
- **Dedicated Project ID:** `handicraft-mfg-saas`
- **Date:** October 15, 2026
- **Status:** Complete & Fully Validated against Local Emulator Suite

---

## 1. Executive Summary

Phase 3 transitions the SaaS platform from a foundational multi-tenant authentication shell into an **industrial-grade Handicraft Manufacturing ERP**. The implementation establishes the core operational backbone for domestic and export handicraft manufacturers, including:

1. **Product Master:** Technical specifications, unique SKU generation and collision prevention, dimensional and weight units, multi-tier categories, finish types, variants, and tenant-isolated Firebase Storage image uploads.
2. **Raw Material Management:** Wood/Timber (CFT, Board Feet), Brass/Iron (KG, GMS), Fabrics (MTR, SQFT), Paints/Finishes (LTR, ML) with an **explicit dimensional conversion engine** that rejects physically incompatible conversions.
3. **Supplier Master:** Vendor directory, GSTIN and PAN tax attributes, material categories supplied, and B2B commercial payment terms.
4. **Warehouse & Multi-Facility Management:** Support for multiple factory facilities (Sawmills, Carving Units, Finishing Sheds, Central Warehouses) with rack/aisle/bin storage coordinates.
5. **Auditable Inventory Engine:** A strictly ledger-based, transactionally secure inventory system. **Direct client writes to `stockBalances`, `stockMovements`, and `stockAdjustments` are blocked by Firestore Security Rules (`allow write: if false`)**. All stock inward, outward issue, warehouse transfer, and physical count reconciliations execute through Cloud Functions v2 with ACID Firestore transactions, idempotency keys, and strict negative stock prevention.
6. **Bill of Materials (BOM) & MRP Engine:** Versioned manufacturing recipes incorporating raw material net quantities, expected wastage allowances (e.g., 5–10% saw cutting kerf or slag loss), artisan labour costs, factory overhead, and an interactive **Material Requirement Planning (MRP) batch calculator**. Activated BOM versions are strictly **immutable**.

---

## 2. Updated Project Architecture & Folder Structure

```
D:\AllProjects\Handicraft-SaaS
├── .env / .env.local              # Dedicated handicraft-mfg-saas environment configs
├── firebase.json                  # Firestore, Storage, Functions, and Emulator port mappings
├── firestore.rules                # Least-privilege multi-tenant security rules
├── storage.rules                  # Multi-tenant isolated storage rules (5MB image limit)
├── package.json                   # Dependencies (React 19, Firebase 12, Vite 8, Tailwind CSS)
│
├── functions/                     # Cloud Functions v2 Backend
│   ├── package.json
│   └── index.js                   # registerCompany, inviteStaffMember, postStockMovement, adjustStock, activateBOM
│
├── tests/                         # Automated Emulator Test Suite
│   └── multi-tenant-security.test.mjs  # 19 comprehensive security & calculation tests
│
├── scripts/
│   └── run-security-tests.cmd     # Windows batch executor for Firebase emulators:exec
│
├── src/
│   ├── services/                  # Business Logic & Data Access Layer
│   │   ├── firebase.js            # Initialized db, auth, storage, and functions
│   │   ├── productService.js      # Product CRUD, duplicate SKU validator, Storage uploads
│   │   ├── rawMaterialService.js  # Raw materials CRUD, explicit dimensional UOM converter
│   │   ├── supplierService.js     # Supplier master & payment terms
│   │   ├── warehouseService.js    # Facility directory & storage bin coordinates
│   │   ├── inventoryService.js    # Client interface to transactional Cloud Functions
│   │   └── bomService.js          # BOM versioning, costing breakdown, MRP batch planning
│   │
│   ├── pages/                     # Modern Manufacturing ERP Screens
│   │   ├── Products.jsx           # Product Master, variants, category manager, photos
│   │   ├── RawMaterials.jsx       # Raw Materials directory, live UOM conversion tool
│   │   ├── Suppliers.jsx          # Vendor master, GSTIN tracking, payment terms
│   │   ├── Warehouses.jsx         # Multi-warehouse management & location coordinates
│   │   ├── Inventory.jsx          # Real-time stock balances, audit ledger, Inward/Outward/Transfer modals
│   │   └── BOM.jsx                # Versioned BOM builder, cost visualizer, MRP calculator
│   │
│   ├── routes/
│   │   └── AppRoutes.jsx          # Tenant-aware protected routes with dynamic RBAC guards
│   ├── layouts/
│   │   └── Sidebar.jsx            # Modern dark-mode navigation with role-filtered ERP links
│   └── utils/
│       └── roles.js               # 7 Manufacturing RBAC roles and page-level ACLs
```

---

## 3. Firestore Collections and Data Schemas

All ERP documents reside under the company tenant partition: `/tenants/{tenantId}/...`

### A. Product Master (`/tenants/{tenantId}/products/{productId}`)
```typescript
interface Product {
  id: string;                         // Auto-generated Firestore document ID
  tenantId: string;                   // Tenant partition key
  name: string;                       // e.g. "Carved Sheesham Dining Table"
  sku: string;                        // Unique SKU, uppercase (e.g. "WD-TBL-001")
  category: string;                   // e.g. "Handcrafted Furniture"
  subcategory: string;                // e.g. "Dining Tables"
  productType: "Finished Goods" | "Semi-Finished / Sub-Assembly";
  materialType: string;               // e.g. "Wood / Timber", "Brass", "Fabric"
  dimensions: {
    length: number;
    width: number;
    height: number;
    unit: "cm" | "inches" | "mm";
  };
  weight: {
    value: number;
    unit: "kg" | "grams" | "lbs";
  };
  finish: string;                     // e.g. "Natural Raw", "Wax Polish", "Matte Lacquer"
  hsnCode: string;                    // e.g. "9403.60"
  sellingPrice: number;               // In INR / Company Currency
  estimatedManufacturingCost: number; // Synced automatically from Active BOM
  activeBomId: string | null;         // Reference to activated BOM document
  activeBomVersion: string | null;    // e.g. "v1.0"
  status: "Active" | "Draft" | "Archived";
  description: string;
  photos: string[];                   // Firebase Storage download URLs
  variants: Array<{ name: string; sku: string; price: number }>;
  createdAt: string;                  // ISO 8601 string
  updatedAt: string;
}
```

### B. Raw Materials (`/tenants/{tenantId}/rawMaterials/{materialId}`)
```typescript
interface RawMaterial {
  id: string;
  tenantId: string;
  code: string;                       // Unique material code (e.g. "RM-WD-001")
  name: string;                       // e.g. "Sheesham Timber Log Grade-A"
  category: "Wood / Timber" | "Brass" | "Iron / Metal" | "Fabric / Textile" | 
            "Paint" | "Polish / Lacquer" | "Hardware" | "Packing materials" | "Custom / Other";
  uom: string;                        // Stock Keeping Unit: "CFT" | "KG" | "MTR" | "LTR" | "PCS"
  purchaseUnit: string;               // Inward purchasing unit
  stockUnit: string;                  // System consumption unit
  conversionRatio: number;            // 1 Purchase Unit = X Stock Units
  standardUnitCost: number;           // Standard cost per stock unit in INR
  minimumStockLevel: number;          // Threshold for automated low-stock warnings
  preferredSupplierId: string;
  preferredSupplierName: string;
  status: "Active" | "Inactive";
  hsnCode: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
```

### C. Suppliers (`/tenants/{tenantId}/suppliers/{supplierId}`)
```typescript
interface Supplier {
  id: string;
  tenantId: string;
  name: string;                       // Vendor commercial business name
  contactPerson: string;
  phone: string;
  email: string;
  gstin: string;                      // Indian GST Identification Number
  pan: string;
  materialCategories: string[];       // Supplied categories
  paymentTerms: "100% Advance" | "50% Advance / 50% on Dispatch" | "Net 15 Days" | "Net 30 Days" | "Net 60 Days";
  address: {
    street: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  status: "Active" | "Inactive";
  notes: string;
  createdAt: string;
  updatedAt: string;
}
```

### D. Warehouses (`/tenants/{tenantId}/warehouses/{warehouseId}`)
```typescript
interface Warehouse {
  id: string;
  tenantId: string;
  code: string;                       // e.g. "WH-MAIN", "WH-SAWMILL", "WH-FINISH"
  name: string;
  type: string;                       // e.g. "Raw Material Yard / Sawmill", "Assembly Hub"
  factoryAssociation: string;         // e.g. "Plant 1", "Unit 2"
  address: string;
  city: string;
  state: string;
  capacityNote: string;
  storageLocations: string[];         // Racks, Aisles, Bays, Bins coordinates
  status: "Active" | "Inactive";
  createdAt: string;
  updatedAt: string;
}
```

### E. Stock Balances (`/tenants/{tenantId}/stockBalances/{materialId_warehouseId}`)
*Note: Direct browser writes are blocked. Updated solely via Cloud Function transactions.*
```typescript
interface StockBalance {
  id: string;                         // `${materialId}_${warehouseId}`
  tenantId: string;
  materialId: string;
  materialName: string;
  materialCode: string;
  category: string;
  warehouseId: string;
  warehouseName: string;
  uom: string;
  quantityOnHand: number;             // Total physical stock present
  quantityReserved: number;           // Allocated to active production orders
  quantityAvailable: number;          // quantityOnHand - quantityReserved (Must be >= 0)
  standardCost: number;
  totalValuation: number;             // quantityOnHand * standardCost
  updatedAt: string;
}
```

### F. Stock Movements Ledger (`/tenants/{tenantId}/stockMovements/{movementId}`)
*Note: Immutable ledger entries with idempotency keys.*
```typescript
interface StockMovement {
  id: string;                         // Idempotency key
  tenantId: string;
  type: "OPENING_STOCK" | "INWARD" | "OUTWARD" | "TRANSFER" | "ADJUSTMENT";
  materialId: string;
  materialName: string;
  warehouseId: string;
  warehouseName: string;
  toWarehouseId: string | null;       // Populated for TRANSFER movements
  toWarehouseName: string | null;
  quantity: number;
  uom: string;
  unitCost: number;
  totalCost: number;
  referenceType: "PO" | "PROD_ORDER" | "STOCK_ADJ" | "MANUAL";
  referenceId: string;
  notes: string;
  idempotencyKey: string;
  performedByUid: string;
  performedByName: string;
  timestamp: string;
}
```

### G. Bill of Materials (`/tenants/{tenantId}/boms/{bomId}`)
```typescript
interface BOM {
  id: string;
  tenantId: string;
  productId: string;
  productName: string;
  sku: string;
  version: string;                    // e.g. "v1.0", "v2.0"
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  items: Array<{
    materialId: string;
    materialName: string;
    materialCode: string;
    category: string;
    uom: string;
    quantityPerUnit: number;          // Net material consumption per finished product
    expectedWastagePercent: number;   // e.g. 5% or 8% loss allowance
    effectiveQuantityPerUnit: number; // quantityPerUnit * (1 + expectedWastagePercent / 100)
    unitCost: number;
    itemCost: number;                 // effectiveQuantityPerUnit * unitCost
  }>;
  totalMaterialCost: number;          // Sum of itemCost
  totalLabourCost: number;            // Direct artisan carving, polishing, assembly
  totalOverheadCost: number;          // Factory power, tool wear, consumables
  totalEstimatedCost: number;         // totalMaterialCost + totalLabourCost + totalOverheadCost
  notes: string;
  createdByUid: string;
  activatedAt?: string;
  activatedByUid?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

## 4. Cloud Functions v2 Architecture

All operations are defined in `functions/index.js` using Firebase Functions v2 Callable format:

| Function Name | Roles Permitted | Atomic Transaction Guarantees |
| :--- | :--- | :--- |
| `registerCompany` | Public / Onboarding | Provisions company document, initial Owner account, and sets claims. |
| `inviteStaffMember` | Owner, Admin | Provisions staff profile with tenant assignment and assigned RBAC claims. |
| `postStockMovement` | Owner, Admin, Manager, Inventory, Production | **ACID Transaction via `db.runTransaction`:**<br>1. Validates `idempotencyKey`; ignores duplicates without re-posting.<br>2. Reads material, source warehouse, and balance.<br>3. **Strict Negative Stock Guard:** Rejects `OUTWARD` or `TRANSFER` if available stock < requested quantity.<br>4. Atomically updates source balance and destination balance (for transfers).<br>5. Creates immutable ledger entry in `stockMovements`.<br>6. Logs event to `inventoryAuditLogs`. |
| `adjustStock` | Owner, Admin, Manager, Inventory | **ACID Transaction via `db.runTransaction`:**<br>1. Verifies mandatory audit reason.<br>2. Verifies new quantity &ge; reserved quantity.<br>3. Computes variance (`newQuantity - currentOnHand`).<br>4. Updates `stockBalances`.<br>5. Records adjustment in `stockAdjustments` and posts `ADJUSTMENT` movement ledger entry. |
| `activateBOM` | Owner, Admin, Manager, Production | **ACID Transaction via `db.runTransaction`:**<br>1. Ensures BOM is in `DRAFT` state.<br>2. Finds previously active BOM for the product and transitions it to `ARCHIVED`.<br>3. Sets target BOM to `ACTIVE` (making it permanently immutable).<br>4. Updates the finished product document with `activeBomId` and `estimatedManufacturingCost`. |

---

## 5. Security Rules Implementation

### Firestore Rules (`firestore.rules`)
1. **Tenant Isolation:** All operations enforce `request.auth.token.tenantId == tenantId` or verified user document claims.
2. **Server-Only Inventory Mutation:**
   ```javascript
   match /stockBalances/{id} {
     allow read: if isTenantMember(tenantId);
     allow write: if false; // DIRECT BROWSER WRITES BLOCKED!
   }
   match /stockMovements/{id} {
     allow read: if isTenantMember(tenantId);
     allow write: if false; // IMMUTABLE LEDGER!
   }
   match /stockAdjustments/{id} {
     allow read: if isTenantMember(tenantId);
     allow write: if false; // AUDIT PROTECTED!
   }
   ```
3. **BOM Immutability:**
   ```javascript
   match /boms/{bomId} {
     allow read: if isTenantMember(tenantId);
     allow create: if canManageProduction(tenantId);
     // Only DRAFT BOMs can be updated; ACTIVE versions are strictly immutable!
     allow update: if canManageProduction(tenantId) && resource.data.status == 'DRAFT';
     // Only DRAFT BOMs can be deleted!
     allow delete: if isAdmin(tenantId) && resource.data.status == 'DRAFT';
   }
   ```
4. **Least-Privilege Subcollections:**
   - `rawMaterials`: Write permitted only for Inventory, Admin, Owner.
   - `suppliers`: Write permitted only for Inventory, Accounts, Admin, Owner.
   - `warehouses`: Write permitted only for Inventory, Admin, Owner.
   - `products`: Write permitted for Production, Inventory, Admin, Owner.

### Storage Rules (`storage.rules`)
Tenant isolation is enforced under `/tenants/{tenantId}/products/{fileName}` with a 5MB image limit:
```javascript
match /tenants/{tenantId}/products/{fileName} {
  allow read: if request.auth != null && request.auth.token.tenantId == tenantId;
  allow write: if request.auth != null 
               && request.auth.token.tenantId == tenantId
               && request.resource.size < 5 * 1024 * 1024
               && request.resource.contentType.matches('image/.*');
}
```

---

## 6. Screens & Frontend Navigation

All screens follow a unified dark aesthetic (`#0f172a` slate palette with vibrant orange, amber, emerald, and purple accents), fully responsive on desktop and mobile:

| Route | Page Component | Key Capabilities |
| :--- | :--- | :--- |
| `/products` | `Products.jsx` | Full product master, SKU live duplicate check, multi-level category modal, variant creator, image upload to Firebase Storage, archive workflow. |
| `/raw-materials` | `RawMaterials.jsx` | Raw material catalog, reorder level alert badges, interactive **Unit Conversion Engine** widget with dimensional integrity validation. |
| `/suppliers` | `Suppliers.jsx` | Vendor directory, GSTIN & PAN tracking, material category tags, payment terms filter, contact details. |
| `/warehouses` | `Warehouses.jsx` | Multi-facility cards, facility type badges, factory unit assignments, rack/aisle/bin storage coordinate tags. |
| `/inventory` | `Inventory.jsx` | **Real-Time Balances Tab**, **Stock Movements Ledger Tab**, **Physical Reconciliations Tab**, total inventory valuation KPI in INR, Inward/Outward/Transfer/Adjust transaction modals calling Cloud Functions. |
| `/bom` | `BOM.jsx` | Versioned BOM cards, cost percentage visualizer bar (Materials vs Labour vs Overhead), draft recipe editor, **MRP Batch Production Calculator** (lot sizes 10–500 units with wastage buffers). |

---

## 7. Test Results (Automated Emulator Suite)

The security and business logic test suite was executed against the **Firebase Emulator Suite** (`127.0.0.1:8080`) using `npm run test:security`:

```
=================================================================
   AUTOMATED MULTI-TENANT SECURITY & ISOLATION TEST SUITE
   PHASE 3: PRODUCTS, RAW MATERIALS, INVENTORY & BOM
=================================================================

✓ Connected to Firestore Emulator on 127.0.0.1:8080

[PASS] Company A Owner can create their own tenant document
[PASS] SECURITY: Company B CANNOT read Company A tenant data
[PASS] SECURITY: Company B CANNOT write to Company A products catalog
[PASS] SECURITY: Unauthenticated user CANNOT read any tenant data
[PASS] Company A Owner can add products to their own catalog
[PASS] RBAC: Sales staff CANNOT write into production orders
[PASS] RBAC: Sales staff CAN create sales orders
[PASS] DEFAULT DENY: Legacy global /menuItems collection is completely blocked
[PASS] SECURITY: Company B CANNOT read Company A raw materials
[PASS] AUDIT INTEGRITY: Client direct write to stockBalances is STRICTLY DENIED
[PASS] AUDIT INTEGRITY: Client direct write to stockMovements is STRICTLY DENIED
[PASS] AUDIT INTEGRITY: Client direct write to stockAdjustments is STRICTLY DENIED
[PASS] BOM: Production supervisor CAN create DRAFT Bill of Materials
[PASS] BOM IMMUTABILITY: Client CANNOT modify an ACTIVE Bill of Materials
[PASS] BOM IMMUTABILITY: Client CANNOT delete an ACTIVE Bill of Materials
[PASS] RBAC: Sales executive CANNOT modify raw materials
[PASS] RBAC: Inventory manager CAN create raw materials
[PASS] CALCULATION: Explicit Unit Conversions maintain dimensional integrity
[PASS] CALCULATION: MRP batch requirement calculator computes wastage & costs accurately

=================================================================
TEST RESULTS: 19 PASSED, 0 FAILED
=================================================================
```

---

## 8. Build Results

Vite production build executed cleanly:
```bash
> handicraft-mfg-saas@1.0.0 build
> vite build

vite v8.0.14 building client environment for production...
transforming...✓ 87 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                     1.11 kB │ gzip:   0.59 kB
dist/assets/logo-COemoN3T.png     170.83 kB
dist/assets/index-o21jlsiz.css    110.74 kB │ gzip:  15.86 kB
dist/assets/index-B5Okr50B.js   1,300.38 kB │ gzip: 346.93 kB

✓ built in 992ms
```

---

## 9. Remaining Limitations

1. **Purchasing & Supplier Accounting:** While supplier master and payment terms are fully functional, formal Purchase Orders (PO lifecycle, goods receipt matching against vendor bills) belong to Phase 5.
2. **Shop Floor Stage Tracking:** Stock outward issues materials to production; however, multi-stage shop floor job cards (Seasoning &rarr; Carving &rarr; Sanding &rarr; Lacquering &rarr; QC) will be built in Phase 4.
3. **Automated Barcode / QR Scanning:** Warehouses support rack and bin coordinates, but camera-based QR/barcode scanning will be added in a mobile-focused update.

---

## 10. Phase 4 Recommendations

With the Product, Raw Material, Inventory, and BOM foundation verified, Phase 4 should focus on **Shop Floor Production & Job Work Management**:

1. **Production Orders & Job Work:** Issuing job orders against approved BOMs, tracking status from raw wood seasoning to finished packaging.
2. **Artisan / Karigar Management:** Piece-rate versus daily-rate artisan assignments, skill tracking (wood carvers, brass inlayers, lacquer polishers), and material issue tracking per artisan.
3. **Subcontractor / Job Work Chalan:** Managing external processes (kiln seasoning, metal casting, powder coating) with GST Job Work delivery chalans.
4. **Quality Control (QC) & Rejection Ledger:** Stage-gate inspection records before moving stock into Finished Goods.
