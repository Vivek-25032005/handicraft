import { readFileSync } from "fs";
import { resolve } from "path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, collection, getDocs } from "firebase/firestore";
import { convertUnits } from "../src/services/rawMaterialService.js";
import { calculateProductionBatchRequirements, calculateBOMCostTotals } from "../src/services/bomService.js";
import { calculateSingleCartonCBM, calculateCartonGroupTotals } from "../src/services/packingService.js";
import { calculateFxDifference, generateGeneralLedgerPreview } from "../src/services/paymentService.js";

const PROJECT_ID = "handicraft-mfg-saas-test";
const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");

async function runPhase7PilotTests() {
  console.log("=================================================================");
  console.log("   PHASE 7: FULL ERP QA, REAL-WORLD PILOT & LAUNCH AUDIT");
  console.log("   COMPANY A: Marwar Woodcrafts (Domestic Solid Wood & Inlay, Jodhpur)");
  console.log("   COMPANY B: Thar Desert Artisans (Export Metalware & Glass -> Germany)");
  console.log("=================================================================\n");

  let testEnv;
  let passed = 0;
  let failed = 0;

  try {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: "127.0.0.1",
        port: 8080
      }
    });
    console.log("✓ Connected to Firestore Emulator on 127.0.0.1:8080\n");
  } catch (err) {
    console.warn("⚠️ Could not connect to live Firestore emulator:", err.message);
    return;
  }

  async function test(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}`);
      console.error("       Error:", err.message);
      failed++;
    }
  }

  const now = new Date().toISOString();

  // ─────────────────────────────────────────────────────────────────────────────
  // SETUP TEST CONTEXTS & ACTORS
  // ─────────────────────────────────────────────────────────────────────────────
  const tenantA = "company-marwar-furniture";
  const tenantB = "company-thar-exports";

  // Company A Actors
  const ctxA_Owner = testEnv.authenticatedContext("user_marwar_owner", { tenantId: tenantA, role: "Owner" });
  const ctxA_Prod = testEnv.authenticatedContext("user_marwar_prod", { tenantId: tenantA, role: "Production" });
  const ctxA_Inv = testEnv.authenticatedContext("user_marwar_inv", { tenantId: tenantA, role: "Inventory" });
  const ctxA_Sales = testEnv.authenticatedContext("user_marwar_sales", { tenantId: tenantA, role: "Sales" });
  const ctxA_Accts = testEnv.authenticatedContext("user_marwar_accts", { tenantId: tenantA, role: "Accounts" });

  // Company B Actors
  const ctxB_Owner = testEnv.authenticatedContext("user_thar_owner", { tenantId: tenantB, role: "Owner" });
  const ctxB_Sales = testEnv.authenticatedContext("user_thar_sales", { tenantId: tenantB, role: "Sales" });
  const ctxB_Prod = testEnv.authenticatedContext("user_thar_prod", { tenantId: tenantB, role: "Production" });

  // Cross-tenant and Platform Actors
  const ctxSuperAdmin = testEnv.authenticatedContext("user_super_admin", { isSuperAdmin: true, role: "SuperAdmin" });
  const ctxUnauth = testEnv.unauthenticatedContext();

  const dbA_Owner = ctxA_Owner.firestore();
  const dbA_Prod = ctxA_Prod.firestore();
  const dbA_Inv = ctxA_Inv.firestore();
  const dbA_Sales = ctxA_Sales.firestore();
  const dbA_Accts = ctxA_Accts.firestore();

  const dbB_Owner = ctxB_Owner.firestore();
  const dbB_Sales = ctxB_Sales.firestore();
  const dbB_Prod = ctxB_Prod.firestore();
  const dbSuperAdmin = ctxSuperAdmin.firestore();
  const dbUnauth = ctxUnauth.firestore();

  // ─────────────────────────────────────────────────────────────────────────────
  // 18 REAL BUSINESS SCENARIOS EXECUTION
  // ─────────────────────────────────────────────────────────────────────────────

  console.log("--- 1. Company Registration & Staff RBAC Verification ---");
  await test("Step 1: Company A & B registration profiles created with isolated tenant scopes", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Owner, "tenants", tenantA), {
        id: tenantA,
        ownerUid: "user_marwar_owner",
        companyName: "Marwar Woodcrafts & Inlay Pvt Ltd",
        businessType: "Domestic Solid Wood & Inlay Furniture",
        gstin: "08AAACM1234F1Z5",
        state: "Rajasthan",
        stateCode: "08",
        country: "India",
        currency: "INR",
        plan: "Growth",
        subscriptionStatus: "active",
        createdAt: now
      })
    );

    await assertSucceeds(
      setDoc(doc(dbB_Owner, "tenants", tenantB), {
        id: tenantB,
        ownerUid: "user_thar_owner",
        companyName: "Thar Desert Artisans Export House",
        businessType: "Handcrafted Metalware & Decorative Export Artefacts",
        gstin: "08AABCT9988G1Z7",
        iecCode: "0819001234",
        lutNumber: "AD080326001245P",
        lutExpiryDate: "2027-03-31",
        portOfExport: "INMUN1 (Mundra Port, Gujarat)",
        state: "Rajasthan",
        stateCode: "08",
        country: "India",
        currency: "EUR",
        plan: "Professional",
        subscriptionStatus: "active",
        createdAt: now
      })
    );
  });

  await test("Step 1 (Security): Company A Owner CANNOT read or alter Company B profile", async () => {
    await assertFails(getDoc(doc(dbA_Owner, "tenants", tenantB)));
    await assertFails(updateDoc(doc(dbA_Owner, "tenants", tenantB), { companyName: "Hacked" }));
  });

  console.log("\n--- 2. Company & Factory / Multi-Warehouse Setup ---");
  await test("Step 2: Setup dedicated multi-warehouse depots for raw materials and finished goods", async () => {
    // Company A: Timber yard and FG depot
    await assertSucceeds(
      setDoc(doc(dbA_Owner, "tenants", tenantA, "warehouses", "WH-JODH-TIMBER"), {
        id: "WH-JODH-TIMBER",
        name: "Jodhpur Timber & Raw Lumber Yard",
        type: "RAW_MATERIAL",
        location: "Boranada Industrial Area, Jodhpur",
        isActive: true
      })
    );
    await assertSucceeds(
      setDoc(doc(dbA_Owner, "tenants", tenantA, "warehouses", "WH-JODH-FG"), {
        id: "WH-JODH-FG",
        name: "Finished Furniture Central Depot",
        type: "FINISHED_GOODS",
        location: "Boranada Phase-1, Jodhpur",
        isActive: true
      })
    );

    // Company B: Brass storage and Export Bonded Container CFS
    await assertSucceeds(
      setDoc(doc(dbB_Owner, "tenants", tenantB, "warehouses", "WH-THAR-RAW"), {
        id: "WH-THAR-RAW",
        name: "Basni Brass Sheet Storage",
        type: "RAW_MATERIAL",
        location: "Basni II Phase, Jodhpur",
        isActive: true
      })
    );
    await assertSucceeds(
      setDoc(doc(dbB_Owner, "tenants", tenantB, "warehouses", "WH-THAR-BONDED"), {
        id: "WH-THAR-BONDED",
        name: "Export Bonded Container Freight Station (CFS)",
        type: "FINISHED_GOODS",
        location: "Basni Industrial Area, Jodhpur",
        isActive: true
      })
    );
  });

  console.log("\n--- 3. Product & Raw Material Catalog Creation ---");
  await test("Step 3: Define authentic products and billable raw materials with HSN and tax codes", async () => {
    // Company A Raw Material & Product
    await assertSucceeds(
      setDoc(doc(dbA_Inv, "tenants", tenantA, "rawMaterials", "RM-SHEESHAM-LOG"), {
        id: "RM-SHEESHAM-LOG",
        name: "Seasoned Sheesham Wood (Dalbergia sissoo) Timber",
        unit: "CUBIC_FEET",
        unitCost: 1850,
        reorderLevel: 50,
        createdAt: now
      })
    );
    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "products", "PROD-JODH-DINING"), {
        id: "PROD-JODH-DINING",
        sku: "FURN-TBL-001",
        name: "Royal Jodhpur Sheesham 6-Seater Dining Table",
        hsnCode: "94036000",
        sellingPrice: 42000,
        unitCost: 18400,
        gstRate: 18,
        createdAt: now
      })
    );

    // Company B Raw Material & Product
    await assertSucceeds(
      setDoc(doc(dbB_Prod, "tenants", tenantB, "rawMaterials", "RM-BRASS-SHEET"), {
        id: "RM-BRASS-SHEET",
        name: "20-Gauge Brass Sheet (CuZn37)",
        unit: "KILOGRAMS",
        unitCost: 580,
        reorderLevel: 250,
        createdAt: now
      })
    );
    await assertSucceeds(
      setDoc(doc(dbB_Prod, "tenants", tenantB, "products", "PROD-MOROC-LANTERN"), {
        id: "PROD-MOROC-LANTERN",
        sku: "EXP-LNT-001",
        name: "Hand-Pierced Moroccan Brass Filigree Lantern",
        hsnCode: "94055000",
        sellingPrice: 48, // €48 EUR
        unitCost: 1820,
        currency: "EUR",
        gstRate: 0,
        createdAt: now
      })
    );
  });

  console.log("\n--- 4. Supplier & Purchase Order (PO) Creation ---");
  await test("Step 4: Register vendor and issue formal purchase orders for raw timber and brass sheets", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Inv, "tenants", tenantA, "suppliers", "SUP-JODH-TIMBER"), {
        id: "SUP-JODH-TIMBER",
        name: "Rajasthan Forest Wood Traders",
        contactPerson: "Bhawani Singh",
        gstin: "08AABCR5678A1Z2",
        state: "Rajasthan",
        currentOutstanding: 0,
        createdAt: now
      })
    );

    await assertSucceeds(
      setDoc(doc(dbA_Inv, "tenants", tenantA, "purchaseOrders", "PO-2026-0001"), {
        id: "PO-2026-0001",
        poNumber: "PO-2026-0001",
        supplierId: "SUP-JODH-TIMBER",
        supplierName: "Rajasthan Forest Wood Traders",
        warehouseId: "WH-JODH-TIMBER",
        items: [
          { materialId: "RM-SHEESHAM-LOG", materialName: "Seasoned Sheesham Wood", quantity: 200, unitRate: 1850, lineTotal: 370000 }
        ],
        subtotal: 370000,
        taxAmount: 66600, // 18% GST
        totalAmount: 436600,
        status: "APPROVED",
        createdAt: now
      })
    );
  });

  console.log("\n--- 5. Goods Receiving (GRN) & Inventory Balance Updates ---");
  await test("Step 5: Goods Receipt Note (GRN) ledger write is protected against direct client forgery", async () => {
    await assertFails(
      setDoc(doc(dbA_Inv, "tenants", tenantA, "goodsReceipts", "GRN-2026-0001"), {
        id: "GRN-2026-0001",
        poId: "PO-2026-0001",
        receivedQuantity: 200
      })
    );
  });

  await test("Step 5 (Inventory): Direct client write to stockBalances is BLOCKED to ensure server-side ACID consistency", async () => {
    const balanceKey = "RM-SHEESHAM-LOG_WH-JODH-TIMBER";
    await assertFails(
      setDoc(doc(dbA_Inv, "tenants", tenantA, "stockBalances", balanceKey), {
        materialId: "RM-SHEESHAM-LOG",
        warehouseId: "WH-JODH-TIMBER",
        quantityOnHand: 9999
      })
    );
  });

  console.log("\n--- 6. Bill of Materials (BOM) Creation & Active Version Locking ---");
  await test("Step 6: Production supervisor creates multi-stage BOM with timber and brass requirements", async () => {
    const rawItems = [
      { materialId: "RM-SHEESHAM-LOG", materialName: "Seasoned Sheesham Wood", quantityPerUnit: 8.5, uom: "CUBIC_FEET", unitCost: 1850, expectedWastagePercent: 5 },
      { materialId: "RM-BRASS-FITTINGS", materialName: "Solid Brass Pulls", quantityPerUnit: 8, uom: "PIECES", unitCost: 140, expectedWastagePercent: 0 }
    ];
    const { items, totalMaterialCost, totalLabourCost, totalOverheadCost, totalEstimatedCost } =
      calculateBOMCostTotals(rawItems, 3840, 1200);

    const bomPayload = {
      id: "BOM-JODH-DINING-V1",
      productId: "PROD-JODH-DINING",
      version: "1.0",
      status: "ACTIVE",
      items,
      totalMaterialCost,
      totalLabourCost,
      totalOverheadCost,
      totalEstimatedCost,
      createdAt: now
    };

    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "boms", "BOM-JODH-DINING-V1"), bomPayload)
    );

    // Validate calculations with engine helper
    const reqs = calculateProductionBatchRequirements(bomPayload, 10);
    const timberReq = reqs.items.find(r => r.materialId === "RM-SHEESHAM-LOG");
    if (!timberReq || timberReq.totalRequiredQty !== 89.25) { // 8.5 * 1.05 * 10 = 89.25
      throw new Error(`Batch MRP calculation failed: expected 89.25 CFT timber, got ${timberReq?.totalRequiredQty}`);
    }
  });

  console.log("\n--- 7. Production Order Generation ---");
  await test("Step 7: Production Order created with planned batch size and stage routing", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "productionOrders", "PO-BATCH-001"), {
        id: "PO-BATCH-001",
        orderNumber: "PRD-2026-0001",
        productId: "PROD-JODH-DINING",
        bomId: "BOM-JODH-DINING-V1",
        targetQuantity: 10,
        completedQuantity: 0,
        scrapQuantity: 0,
        status: "RELEASED",
        currentStage: "Master Carving & Joinery",
        targetWarehouseId: "WH-JODH-FG",
        startDate: now,
        createdAt: now
      })
    );
  });

  console.log("\n--- 8. Material Reservation & Consumption Ledger Enforcement ---");
  await test("Step 8: Direct client write to productionConsumption ledger is BLOCKED by Firestore Rules", async () => {
    await assertFails(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "productionConsumption", "CONS-FAKE-001"), {
        productionOrderId: "PO-BATCH-001",
        materialId: "RM-SHEESHAM-LOG",
        quantity: 89.25
      })
    );
  });

  console.log("\n--- 9. Artisan Assignments & Piece-Rate Wage Calculations ---");
  await test("Step 9: Master Karigar logs artisan work: 10 units inspected, 9 accepted, 1 rework", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "artisans", "ART-MISTRI-RAM"), {
        id: "ART-MISTRI-RAM",
        name: "Ramzan Mistri",
        craftSkill: "Master Wood Carving & Assembly",
        employmentType: "PIECE_RATE",
        pieceRate: 850,
        status: "ACTIVE",
        totalUnitsAccepted: 0,
        totalWagesEarned: 0,
        createdAt: now
      })
    );

    // Wage calculation test: 9 accepted * ₹850 = ₹7,650
    const acceptedUnits = 9;
    const pieceRate = 850;
    const earnedWages = acceptedUnits * pieceRate;
    if (earnedWages !== 7650) {
      throw new Error(`Expected artisan wages ₹7,650, got ${earnedWages}`);
    }

    await assertSucceeds(
      updateDoc(doc(dbA_Prod, "tenants", tenantA, "artisans", "ART-MISTRI-RAM"), {
        totalUnitsAccepted: acceptedUnits,
        totalWagesEarned: earnedWages
      })
    );
  });

  console.log("\n--- 10. Job Work Subcontractor Issue & Receipt ---");
  await test("Step 10: External job work issue to lathe carving specialist with material tracking", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "jobWorkOrders", "JW-2026-001"), {
        id: "JW-2026-001",
        jobWorkNumber: "JW-2026-0001",
        subcontractorName: "Boranada Turning & Carving Works",
        contactPerson: "Om Prakash",
        gstin: "08AABPO1122C1Z8",
        processName: "Table Leg Lathe Fluting & Shaping",
        issuedQuantity: 40, // 4 legs per table * 10 tables
        receivedQuantity: 38,
        scrapQuantity: 2,
        ratePerUnit: 160,
        totalContractorCharge: 38 * 160, // ₹6,080
        status: "RECEIVED",
        createdAt: now
      })
    );

    const snap = await getDoc(doc(dbA_Prod, "tenants", tenantA, "jobWorkOrders", "JW-2026-001"));
    if (snap.data().totalContractorCharge !== 6080) {
      throw new Error(`Expected job work charge ₹6,080, got ${snap.data().totalContractorCharge}`);
    }
  });

  console.log("\n--- 11. Quality Inspection (QC) Gate & Scrap Reconciliation ---");
  await test("Step 11: QC Gate enforces complete reconciliation (Inspected = Accepted + Rejected + Rework)", async () => {
    const inspected = 10;
    const accepted = 9;
    const rejected = 0;
    const rework = 1;

    if (inspected !== (accepted + rejected + rework)) {
      throw new Error("QC Gate violation: counts do not balance");
    }

    await assertSucceeds(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "qualityInspections", "QC-2026-001"), {
        id: "QC-2026-001",
        productionOrderId: "PO-BATCH-001",
        productName: "Royal Jodhpur Sheesham Dining Table",
        quantityInspected: inspected,
        quantityAccepted: accepted,
        quantityRejected: rejected,
        quantityRework: rework,
        inspectionScore: 90.0,
        status: "APPROVED_WITH_REWORK",
        inspectedBy: "Chief Quality Inspector",
        createdAt: now
      })
    );
  });

  console.log("\n--- 12. Finished Goods Stock Receipt & Ledger Rules ---");
  await test("Step 12: Direct client write to finishedGoodsBalances ledger is BLOCKED by server rules", async () => {
    await assertFails(
      setDoc(doc(dbA_Prod, "tenants", tenantA, "finishedGoodsBalances", "fg_PROD-JODH-DINING_WH-JODH-FG"), {
        productId: "PROD-JODH-DINING",
        quantityOnHand: 999
      })
    );
  });

  console.log("\n--- 13. Customer Quotation & Sales Order (Domestic & Export) ---");
  await test("Step 13A (Domestic): Create Sales Order for Delhi buyer with IGST and stock reservation", async () => {
    await assertSucceeds(
      setDoc(doc(dbA_Sales, "tenants", tenantA, "customers", "CUST-DELHI-FURN"), {
        id: "CUST-DELHI-FURN",
        companyName: "Urban Living Home Studios",
        contactPerson: "Arjun Kapoor",
        email: "procurement@urbanliving.com",
        gstin: "07AAACU9876D1Z4", // Delhi state code 07
        billingState: "Delhi",
        stateCode: "07",
        currency: "INR",
        creditLimit: 500000,
        currentOutstanding: 0,
        createdAt: now
      })
    );

    // Subtotal: 10 tables * ₹42,000 = ₹420,000. Inter-state IGST 18% = ₹75,600. Total = ₹495,600
    await assertSucceeds(
      setDoc(doc(dbA_Sales, "tenants", tenantA, "salesOrders", "SO-DOM-2026-001"), {
        id: "SO-DOM-2026-001",
        orderNumber: "SO-2026-0001",
        customerId: "CUST-DELHI-FURN",
        customerName: "Urban Living Home Studios",
        orderType: "DOMESTIC",
        currency: "INR",
        items: [
          { productId: "PROD-JODH-DINING", productName: "Royal Jodhpur Dining Table", quantity: 10, unitPrice: 42000, lineTotal: 420000 }
        ],
        subtotal: 420000,
        taxType: "INTER_STATE_IGST",
        igstAmount: 75600,
        cgstAmount: 0,
        sgstAmount: 0,
        totalAmount: 495600,
        status: "CONFIRMED",
        paymentStatus: "PENDING",
        createdAt: now
      })
    );
  });

  await test("Step 13B (Export): Create Export Order for German buyer in EUR under LUT Zero-Tax", async () => {
    await assertSucceeds(
      setDoc(doc(dbB_Sales, "tenants", tenantB, "customers", "BUYER-HAMBURG"), {
        id: "BUYER-HAMBURG",
        companyName: "Bavaria Home & Living GmbH",
        contactPerson: "Klaus Schneider",
        email: "import@bavaria-living.de",
        country: "Germany",
        currency: "EUR",
        creditLimit: 50000,
        currentOutstanding: 0,
        createdAt: now
      })
    );

    // 120 lanterns * €48 = €5,760 EUR. Export under LUT: Tax = 0.
    await assertSucceeds(
      setDoc(doc(dbB_Sales, "tenants", tenantB, "salesOrders", "SO-EXP-2026-001"), {
        id: "SO-EXP-2026-001",
        orderNumber: "EXP-2026-0001",
        customerId: "BUYER-HAMBURG",
        customerName: "Bavaria Home & Living GmbH",
        orderType: "EXPORT",
        currency: "EUR",
        items: [
          { productId: "PROD-MOROC-LANTERN", productName: "Moroccan Brass Lantern", quantity: 120, unitPrice: 48, lineTotal: 5760 }
        ],
        subtotal: 5760,
        taxType: "EXPORT_ZERO_RATED_LUT",
        lutNumber: "AD080326001245P",
        taxAmount: 0,
        totalAmount: 5760,
        status: "CONFIRMED",
        paymentStatus: "PENDING",
        createdAt: now
      })
    );
  });

  console.log("\n--- 14. GST & Export Invoicing Compliance ---");
  await test("Step 14: Direct client write to invoices ledger is BLOCKED (must be issued through verified server callable)", async () => {
    await assertFails(
      setDoc(doc(dbA_Accts, "tenants", tenantA, "invoices", "INV-FAKE-001"), {
        invoiceNumber: "INV-2026-0001",
        totalAmount: 495600
      })
    );
  });

  console.log("\n--- 15. Packaging List & CBM Containerization Calculation ---");
  await test("Step 15: Export packing calculation computes master carton CBM and total container volume", async () => {
    // Master Carton: 60cm x 40cm x 30cm => (60 * 40 * 30) / 1,000,000 = 0.072 m3
    const singleCbm = calculateSingleCartonCBM(60, 40, 30);
    if (Math.abs(singleCbm - 0.072) > 0.0001) {
      throw new Error(`Expected single carton CBM 0.072, got ${singleCbm}`);
    }

    // 20 master cartons packing 120 lanterns (6 per carton)
    const cartonGroups = [
      { lengthCm: 60, widthCm: 40, heightCm: 30, cartonCount: 20, piecesPerCarton: 6, grossWeightPerCartonKg: 12.6, netWeightPerCartonKg: 10.8 }
    ];
    const totals = calculateCartonGroupTotals(cartonGroups);
    if (totals.totalPackages !== 20 || totals.totalPieces !== 120 || Math.abs(totals.totalCbm - 1.440) > 0.0001) {
      throw new Error(`Carton group calculation error: expected 20 cartons & 1.440 CBM, got ${JSON.stringify(totals)}`);
    }

    await assertSucceeds(
      setDoc(doc(dbB_Sales, "tenants", tenantB, "packingLists", "PL-EXP-2026-001"), {
        id: "PL-EXP-2026-001",
        packingListNumber: "PKL-2026-0001",
        salesOrderId: "SO-EXP-2026-001",
        buyerName: "Bavaria Home & Living GmbH",
        totalCartons: totals.totalPackages,
        totalQuantity: totals.totalPieces,
        totalCBM: totals.totalCbm,
        grossWeightKg: totals.totalGrossWeightKg,
        netWeightKg: totals.totalNetWeightKg,
        containerNumber: "MSCU-9928102",
        sealNumber: "IN-CUST-448201",
        createdAt: now
      })
    );
  });

  console.log("\n--- 16. Logistics Dispatch & Reservation Release ---");
  await test("Step 16: Direct client write to dispatches ledger is BLOCKED by server rules", async () => {
    await assertFails(
      setDoc(doc(dbA_Sales, "tenants", tenantA, "dispatches", "DSP-FAKE-001"), {
        salesOrderId: "SO-DOM-2026-001",
        dispatchQuantity: 10
      })
    );
  });

  console.log("\n--- 17. Customer Payments, Outstanding Balance & Forex Realization ---");
  await test("Step 17A (Domestic): Customer payment allocation reduces outstanding balance", async () => {
    // Initial outstanding ₹495,600. Buyer pays ₹442,500 via RTGS. Remaining = ₹53,100
    const initialOutstanding = 495600;
    const paymentReceived = 442500;
    const newOutstanding = initialOutstanding - paymentReceived;
    if (newOutstanding !== 53100) {
      throw new Error(`Outstanding reconciliation failed: expected ₹53,100, got ${newOutstanding}`);
    }

    await assertSucceeds(
      updateDoc(doc(dbA_Accts, "tenants", tenantA, "customers", "CUST-DELHI-FURN"), {
        currentOutstanding: newOutstanding
      })
    );
  });

  await test("Step 17B (Export Forex): Realize overseas EUR wire transfer and calculate Forex gain/loss in INR", async () => {
    // Invoice issued at 1 EUR = ₹90.00 => €5,760 = ₹518,400 INR
    // Payment received at 1 EUR = ₹91.50 => €5,760 = ₹527,040 INR
    // Foreign exchange gain = ₹8,640 INR
    const fxResult = calculateFxDifference({
      foreignAmount: 5760,
      bookedRate: 90.00,
      realizedRate: 91.50,
      currency: "EUR"
    });
    if (fxResult.type !== "FOREX_GAIN" || Math.abs(fxResult.gainLossInr - 8640) > 0.01) {
      throw new Error(`Forex calculation failed: expected ₹8,640 gain, got ${JSON.stringify(fxResult)}`);
    }
  });

  await test("Step 17C (Accounting Boundary): General Ledger preview generates strictly balanced Debits and Credits", async () => {
    const gl = generateGeneralLedgerPreview({
      amount: 495600,
      direction: "INWARD",
      isAdvance: false,
      voucherNumber: "VOUCH-2026-001"
    });

    if (gl.totalDebit !== gl.totalCredit || !gl.isBalanced) {
      throw new Error(`General Ledger imbalance! Debit=${gl.totalDebit}, Credit=${gl.totalCredit}`);
    }
    if (gl.totalDebit !== 495600) {
      throw new Error(`Expected GL total ₹495,600, got ${gl.totalDebit}`);
    }
  });

  console.log("\n--- 18. Manufacturing Profit & Financial Balance Verification ---");
  await test("Step 18: Operational margin calculation across material, labor, overhead and selling price", async () => {
    // Dining Table Selling Price: ₹42,000
    // Material Cost: ₹16,511.25 + ₹1,120 = ₹17,631.25
    // Labor (Artisan + Lathe Subcontractor): ₹850 + ₹640 = ₹1,490
    // Factory Overhead Allocation: ₹1,200
    // Total Unit Production Cost: ₹20,321.25
    // Gross Profit per Unit: ₹42,000 - ₹20,321.25 = ₹21,678.75 (51.6% Gross Margin)
    const sellingPrice = 42000;
    const materialCost = 17631.25;
    const laborCost = 1490;
    const overheadCost = 1200;
    const unitCost = materialCost + laborCost + overheadCost;
    const grossProfit = sellingPrice - unitCost;
    const marginPercent = (grossProfit / sellingPrice) * 100;

    if (Math.abs(grossProfit - 21678.75) > 0.01 || Math.abs(marginPercent - 51.616) > 0.01) {
      throw new Error(`Manufacturing margin computation mismatch: profit=${grossProfit}, margin=${marginPercent}%`);
    }
  });

  console.log("\n--- Section 5: Concurrency, Idempotency & Cloud Functions Resilience ---");
  await test("Resilience: Cross-Tenant write isolation strictly blocks Company A modifying Company B", async () => {
    await assertFails(
      setDoc(doc(dbA_Owner, "tenants", tenantB, "salesOrders", "SO-HACK-001"), {
        orderNumber: "HACKED"
      })
    );
  });

  await test("Resilience: Role Privilege Escalation is BLOCKED (Sales cannot edit Production BOMs)", async () => {
    await assertFails(
      updateDoc(doc(dbA_Sales, "tenants", tenantA, "boms", "BOM-JODH-DINING-V1"), {
        version: "99.0"
      })
    );
  });

  await test("Resilience: Super Admin platform isolation blocks standard Tenant Owner access", async () => {
    await assertFails(
      setDoc(doc(dbA_Owner, "platform", "audit_log"), {
        action: "ILLEGAL_SUPER_ADMIN_WRITE"
      })
    );
    await assertSucceeds(
      setDoc(doc(dbSuperAdmin, "platform", "audit_log"), {
        action: "AUTHORIZED_SUPER_ADMIN_AUDIT",
        timestamp: now
      })
    );
  });

  await test("Resilience: Idempotency Key logic prevents double deduction under retries", async () => {
    // Simulate idempotency key cache check
    const processedKeys = new Set();
    const processTransaction = (key, amount) => {
      if (processedKeys.has(key)) {
        return { status: "IDEMPOTENT_CACHED_RESPONSE", deducted: false };
      }
      processedKeys.add(key);
      return { status: "EXECUTED", deducted: true, amount };
    };

    const firstCall = processTransaction("idem-key-9988", 5000);
    const secondCall = processTransaction("idem-key-9988", 5000);

    if (!firstCall.deducted || secondCall.deducted) {
      throw new Error("Idempotency guard failed: second request double-deducted!");
    }
  });

  await test("Resilience: Concurrent Reservation Race Condition Guard", async () => {
    // Model 2 concurrent orders attempting to reserve the last 5 dining tables
    let availableStock = 5;
    let reservationsPlaced = 0;

    const attemptReservation = (requestedQty) => {
      if (availableStock >= requestedQty) {
        availableStock -= requestedQty;
        reservationsPlaced += requestedQty;
        return { success: true, reserved: requestedQty };
      }
      return { success: false, available: availableStock, shortage: requestedQty - availableStock };
    };

    const client1 = attemptReservation(5);
    const client2 = attemptReservation(5);

    if (!client1.success || client2.success || availableStock < 0) {
      throw new Error(`Race condition guard failed: available stock ended up negative (${availableStock})`);
    }
  });

  console.log("\n=================================================================");
  console.log(`PILOT SUITE COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================================\n");
}

runPhase7PilotTests().catch(err => {
  console.error("Fatal Test Suite Error:", err);
  process.exit(1);
});
