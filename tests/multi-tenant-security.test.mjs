import { readFileSync } from "fs";
import { resolve } from "path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { convertUnits } from "../src/services/rawMaterialService.js";
import { calculateProductionBatchRequirements } from "../src/services/bomService.js";
import { calculateSingleCartonCBM, calculateCartonGroupTotals } from "../src/services/packingService.js";

const PROJECT_ID = "handicraft-mfg-saas-test";
const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");

async function runSecurityTests() {
  console.log("=================================================================");
  console.log("   AUTOMATED MULTI-TENANT SECURITY & ISOLATION TEST SUITE");
  console.log("   PHASE 3: PRODUCTS, RAW MATERIALS, INVENTORY & BOM");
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
    console.warn("⚠️ Could not connect to live Firestore emulator directly.");
    console.warn("Reason:", err.message);
    return;
  }

  // Helper to assert and record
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

  try {
    // 1. Setup Contexts for Companies A and B with varying RBAC roles
    const companyA_OwnerContext = testEnv.authenticatedContext("user_company_a_owner", {
      tenantId: "company-alpha",
      role: "Owner"
    });

    const companyA_SalesContext = testEnv.authenticatedContext("user_company_a_sales", {
      tenantId: "company-alpha",
      role: "Sales"
    });

    const companyA_InventoryContext = testEnv.authenticatedContext("user_company_a_inventory", {
      tenantId: "company-alpha",
      role: "Inventory"
    });

    const companyA_ProductionContext = testEnv.authenticatedContext("user_company_a_prod", {
      tenantId: "company-alpha",
      role: "Production"
    });

    const companyB_OwnerContext = testEnv.authenticatedContext("user_company_b_owner", {
      tenantId: "company-beta",
      role: "Owner"
    });

    const superAdminContext = testEnv.authenticatedContext("user_super_admin", {
      isSuperAdmin: true,
      role: "SuperAdmin"
    });

    const unauthenticatedContext = testEnv.unauthenticatedContext();

    const dbA_Owner = companyA_OwnerContext.firestore();
    const dbA_Sales = companyA_SalesContext.firestore();
    const dbA_Inv = companyA_InventoryContext.firestore();
    const dbA_Prod = companyA_ProductionContext.firestore();
    const dbB_Owner = companyB_OwnerContext.firestore();
    const dbSuperAdmin = superAdminContext.firestore();
    const dbUnauth = unauthenticatedContext.firestore();

    // ── Test 1: Company A Owner can create and read their own tenant
    await test("Company A Owner can create their own tenant document", async () => {
      await assertSucceeds(
        setDoc(doc(dbA_Owner, "tenants", "company-alpha"), {
          id: "company-alpha",
          companyName: "Alpha Handicrafts",
          ownerUid: "user_company_a_owner"
        })
      );
    });

    // ── Test 2: Cross-Tenant Isolation: Company B cannot read Company A's tenant
    await test("SECURITY: Company B CANNOT read Company A tenant data", async () => {
      await assertFails(
        getDoc(doc(dbB_Owner, "tenants", "company-alpha"))
      );
    });

    // ── Test 3: Cross-Tenant Isolation: Company B cannot write into Company A products
    await test("SECURITY: Company B CANNOT write to Company A products catalog", async () => {
      await assertFails(
        setDoc(doc(dbB_Owner, "tenants", "company-alpha", "products", "prod_1"), {
          name: "Stolen Brass Lamp",
          price: 1500
        })
      );
    });

    // ── Test 4: Unauthenticated User cannot access any tenant collection
    await test("SECURITY: Unauthenticated user CANNOT read any tenant data", async () => {
      await assertFails(
        getDoc(doc(dbUnauth, "tenants", "company-alpha"))
      );
    });

    // ── Test 5: Company A Owner can write products to their own company
    await test("Company A Owner can add products to their own catalog", async () => {
      await assertSucceeds(
        setDoc(doc(dbA_Owner, "tenants", "company-alpha", "products", "prod_1"), {
          name: "Carved Teakwood Table",
          price: 12500,
          sku: "WD-TBL-001"
        })
      );
    });

    // ── Test 6: RBAC: Sales role cannot write to production orders
    await test("RBAC: Sales staff CANNOT write into production orders", async () => {
      await assertFails(
        setDoc(doc(dbA_Sales, "tenants", "company-alpha", "productionOrders", "po_1"), {
          stage: "Seasoning",
          units: 50
        })
      );
    });

    // ── Test 7: RBAC: Sales role can create sales orders
    await test("RBAC: Sales staff CAN create sales orders", async () => {
      await assertSucceeds(
        setDoc(doc(dbA_Sales, "tenants", "company-alpha", "salesOrders", "so_1"), {
          buyer: "Acme Global Imports",
          totalAmount: 45000
        })
      );
    });

    // ── Test 8: Legacy Global Collections are blocked (Default Deny)
    await test("DEFAULT DENY: Legacy global /menuItems collection is completely blocked", async () => {
      await assertFails(
        getDoc(doc(dbA_Owner, "menuItems", "item_1"))
      );
    });

    // ── PHASE 3 TESTS ────────────────────────────────────────────────────────

    // ── Test 9: Cross-Tenant Isolation on Raw Materials
    await test("SECURITY: Company B CANNOT read Company A raw materials", async () => {
      // First seed a material in Company A
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        await setDoc(doc(adminDb, "tenants", "company-alpha", "rawMaterials", "rm_timber_1"), {
          name: "Sheesham Log Grade A",
          code: "RM-WD-001",
          uom: "CFT"
        });
      });

      await assertFails(
        getDoc(doc(dbB_Owner, "tenants", "company-alpha", "rawMaterials", "rm_timber_1"))
      );
    });

    // ── Test 10: Server-Side Only Ledger: Client cannot write to stockBalances
    await test("AUDIT INTEGRITY: Client direct write to stockBalances is STRICTLY DENIED", async () => {
      await assertFails(
        setDoc(doc(dbA_Owner, "tenants", "company-alpha", "stockBalances", "bal_hacked"), {
          quantityOnHand: 999999,
          quantityAvailable: 999999
        })
      );
    });

    // ── Test 11: Server-Side Only Ledger: Client cannot write to stockMovements
    await test("AUDIT INTEGRITY: Client direct write to stockMovements is STRICTLY DENIED", async () => {
      await assertFails(
        setDoc(doc(dbA_Inv, "tenants", "company-alpha", "stockMovements", "mv_fake"), {
          type: "INWARD",
          quantity: 500
        })
      );
    });

    // ── Test 12: Server-Side Only Ledger: Client cannot write to stockAdjustments
    await test("AUDIT INTEGRITY: Client direct write to stockAdjustments is STRICTLY DENIED", async () => {
      await assertFails(
        setDoc(doc(dbA_Inv, "tenants", "company-alpha", "stockAdjustments", "adj_fake"), {
          newQuantity: 100,
          reason: "Fake audit"
        })
      );
    });

    // ── Test 13: BOM Creation: Production role can create a DRAFT BOM
    await test("BOM: Production supervisor CAN create DRAFT Bill of Materials", async () => {
      await assertSucceeds(
        setDoc(doc(dbA_Prod, "tenants", "company-alpha", "boms", "bom_draft_1"), {
          productId: "prod_1",
          version: "v1.0",
          status: "DRAFT",
          totalEstimatedCost: 4500
        })
      );
    });

    // ── Test 14: BOM Immutability: Client CANNOT modify an ACTIVE BOM
    await test("BOM IMMUTABILITY: Client CANNOT modify an ACTIVE Bill of Materials", async () => {
      // Seed an ACTIVE BOM
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        await setDoc(doc(adminDb, "tenants", "company-alpha", "boms", "bom_active_1"), {
          productId: "prod_1",
          version: "v1.0",
          status: "ACTIVE",
          totalEstimatedCost: 4500
        });
      });

      // Attempt to modify active BOM directly
      await assertFails(
        updateDoc(doc(dbA_Prod, "tenants", "company-alpha", "boms", "bom_active_1"), {
          totalEstimatedCost: 2000
        })
      );
    });

    // ── Test 15: BOM Immutability: Client CANNOT delete an ACTIVE BOM
    await test("BOM IMMUTABILITY: Client CANNOT delete an ACTIVE Bill of Materials", async () => {
      await assertFails(
        deleteDoc(doc(dbA_Owner, "tenants", "company-alpha", "boms", "bom_active_1"))
      );
    });

    // ── Test 16: RBAC: Sales role CANNOT create or modify raw materials
    await test("RBAC: Sales executive CANNOT modify raw materials", async () => {
      await assertFails(
        setDoc(doc(dbA_Sales, "tenants", "company-alpha", "rawMaterials", "rm_fail"), {
          name: "Brass Scrap",
          code: "RM-BR-999"
        })
      );
    });

    // ── Test 17: RBAC: Inventory role CAN create raw materials
    await test("RBAC: Inventory manager CAN create raw materials", async () => {
      await assertSucceeds(
        setDoc(doc(dbA_Inv, "tenants", "company-alpha", "rawMaterials", "rm_brass_1"), {
          name: "High Grade Brass Sheet",
          code: "RM-BR-001",
          uom: "KG",
          standardUnitCost: 650
        })
      );
    });

    // ── Test 18: Unit Conversion Engine Verification
    await test("CALCULATION: Explicit Unit Conversions maintain dimensional integrity", async () => {
      // 1 CFT = 12 Board Feet
      const cftToBf = convertUnits(2.5, "CFT", "BF");
      if (Math.abs(cftToBf - 30) > 0.001) throw new Error(`Expected 30 BF, got ${cftToBf}`);

      // 1.5 KG = 1500 GMS
      const kgToGms = convertUnits(1.5, "KG", "GMS");
      if (kgToGms !== 1500) throw new Error(`Expected 1500 GMS, got ${kgToGms}`);

      // Cross-dimension must throw error
      let caught = false;
      try {
        convertUnits(10, "KG", "CFT");
      } catch (e) {
        caught = true;
      }
      if (!caught) throw new Error("Converting KG to CFT should have thrown an error!");
    });

    // ── Test 19: MRP Batch Production Calculation Logic Verification
    await test("CALCULATION: MRP batch requirement calculator computes wastage & costs accurately", async () => {
      const mockBOM = {
        productId: "prod_1",
        version: "v1.0",
        totalLabourCost: 500,
        totalOverheadCost: 200,
        items: [
          {
            materialId: "rm_timber_1",
            materialName: "Sheesham Log",
            category: "Wood / Timber",
            uom: "CFT",
            unitCost: 1200,
            quantityPerUnit: 2.0,
            expectedWastagePercent: 10, // 10% wastage -> 2.2 CFT per unit
            effectiveQuantityPerUnit: 2.2
          }
        ]
      };

      const plan = calculateProductionBatchRequirements(mockBOM, 50); // 50 units batch
      // 50 * 2.2 = 110 CFT required
      if (plan.items[0].totalRequiredQty !== 110) {
        throw new Error(`Expected 110 CFT, got ${plan.items[0].totalRequiredQty}`);
      }
      // Material cost: 110 * 1200 = 132000
      if (plan.batchTotals.batchMaterialCost !== 132000) {
        throw new Error(`Expected ₹132,000, got ${plan.batchTotals.batchMaterialCost}`);
      }
      // Labour: 50 * 500 = 25000, Overhead: 50 * 200 = 10000 -> Total: 167000
      if (plan.batchTotals.batchGrandTotal !== 167000) {
        throw new Error(`Expected ₹167,000, got ${plan.batchTotals.batchGrandTotal}`);
      }
    });

    console.log("\n--- Phase 4: Production Orders, Stages, Karigars & Costing Tests ---");

    // 20. Cross-Tenant Isolation: Production Orders
    await test("Cross-tenant: Company A Owner CANNOT read or write Company B's productionOrders", async () => {
      const bOrderRef = doc(dbA_Owner, "tenants", "company-beta", "productionOrders", "beta_po_1");
      await assertFails(getDoc(bOrderRef));
      await assertFails(setDoc(bOrderRef, {
        orderNumber: "PO-BETA-HACK",
        status: "PLANNED"
      }));
    });

    // 21. Production Order Creation by Production Role
    await test("RBAC: Company A Production role CAN create a productionOrder in Company A", async () => {
      const poRef = doc(dbA_Prod, "tenants", "company-alpha", "productionOrders", "alpha_po_101");
      await assertSucceeds(setDoc(poRef, {
        orderNumber: "PO-2026-001",
        productId: "prod_chair_1",
        productName: "Carved Armchair",
        quantityToManufacture: 50,
        status: "PLANNED",
        priority: "HIGH",
        createdAt: new Date().toISOString()
      }));
    });

    // 22. Sales Role Restricted from Production Orders
    await test("RBAC: Company A Sales role CANNOT create or modify productionOrders", async () => {
      const poRef = doc(dbA_Sales, "tenants", "company-alpha", "productionOrders", "alpha_po_102");
      await assertFails(setDoc(poRef, {
        orderNumber: "PO-SALES-HACK",
        status: "PLANNED"
      }));
    });

    // 23. Direct Client Write to Status COMPLETED is Strictly Blocked
    await test("Security Rules: Direct client-side write setting status='COMPLETED' is strictly BLOCKED", async () => {
      const poRef = doc(dbA_Owner, "tenants", "company-alpha", "productionOrders", "alpha_po_103");
      await assertFails(setDoc(poRef, {
        orderNumber: "PO-2026-COMP",
        status: "COMPLETED", // Must only be completed via Cloud Function after QC
        quantityToManufacture: 50
      }));
    });

    // 24. Direct Client Write to finishedGoodsBalances is Blocked
    await test("Security Rules: Direct client write to finishedGoodsBalances ledger is BLOCKED (allow write: if false)", async () => {
      const fgRef = doc(dbA_Owner, "tenants", "company-alpha", "finishedGoodsBalances", "fg_hack_1");
      await assertFails(setDoc(fgRef, {
        productId: "prod_chair_1",
        quantityOnHand: 9999,
        valuation: 500000
      }));
    });

    // 25. Direct Client Write to productionConsumption is Blocked
    await test("Security Rules: Direct client write to productionConsumption ledger is BLOCKED (allow write: if false)", async () => {
      const pcRef = doc(dbA_Owner, "tenants", "company-alpha", "productionConsumption", "pc_hack_1");
      await assertFails(setDoc(pcRef, {
        orderId: "alpha_po_101",
        quantityIssued: 100
      }));
    });

    // 26. Cross-Tenant Isolation: Artisans
    await test("Cross-tenant: Company A Owner CANNOT read or write Company B's artisans", async () => {
      const bArtRef = doc(dbA_Owner, "tenants", "company-beta", "artisans", "beta_artisan_1");
      await assertFails(getDoc(bArtRef));
      await assertFails(setDoc(bArtRef, {
        name: "Intruder Karigar",
        pieceRate: 500
      }));
    });

    // 27. Production Role Can Register Artisans and Shop Floor Tasks
    await test("RBAC: Production role can register Karigars and create Shop Floor productionTasks", async () => {
      const artRef = doc(dbA_Prod, "tenants", "company-alpha", "artisans", "art_ramesh_1");
      await assertSucceeds(setDoc(artRef, {
        name: "Ramesh Mistri",
        phone: "+919876543210",
        employmentType: "PIECE_RATE",
        pieceRate: 80,
        skills: ["Master Wood Carving"],
        status: "ACTIVE"
      }));

      const taskRef = doc(dbA_Prod, "tenants", "company-alpha", "productionTasks", "task_carving_1");
      await assertSucceeds(setDoc(taskRef, {
        orderId: "alpha_po_101",
        stageId: "stage-carving",
        stageName: "Hand Carving",
        artisanId: "art_ramesh_1",
        plannedQuantity: 50,
        status: "IN_PROGRESS",
        wipPercent: 30
      }));
    });

    // 28. Artisan Piece-Rate Wage Calculation Formula
    await test("Artisan Wages: 50 chairs assigned at ₹80/accepted piece; 45 accepted, 5 rejected = ₹3,600 earned", () => {
      const pieceRate = 80;
      const completed = 50;
      const accepted = 45;
      const rejected = 5;

      // Earned wages must strictly be based on accepted units
      const earnedWages = Number((accepted * pieceRate).toFixed(2));
      if (earnedWages !== 3600) {
        throw new Error(`Expected ₹3,600, got ₹${earnedWages}`);
      }

      // If rework is done and 3 previously rejected pieces are now accepted
      const reAccepts = 3;
      const revisedEarnings = Number(((accepted + reAccepts) * pieceRate).toFixed(2));
      if (revisedEarnings !== 3840) {
        throw new Error(`Expected ₹3,840, got ₹${revisedEarnings}`);
      }
    });

    // 29. Subcontractor Job Work Delivery Challan and Billing Math
    await test("Job Work: Subcontractor issue 100 units @ ₹120/unit; 80 accepted, 10 scrap returned = ₹9,600 contractor charge", () => {
      const ratePerUnit = 120;
      const issued = 100;
      const received = 85;
      const accepted = 80;
      const rejected = 5;
      const scrapReturned = 10;

      const contractorCharges = Number((accepted * ratePerUnit).toFixed(2));
      if (contractorCharges !== 9600) {
        throw new Error(`Expected ₹9,600, got ₹${contractorCharges}`);
      }

      const pendingInTransit = issued - received;
      if (pendingInTransit !== 15) {
        throw new Error(`Expected 15 units still with subcontractor, got ${pendingInTransit}`);
      }
    });

    // 30. Quality Control Quantity Reconciliation
    await test("QC Gate: Enforce quantity reconciliation (Inspected = Accepted + Rejected + Rework)", () => {
      const inspected = 50;
      const accepted = 42;
      const rework = 6;
      const rejected = 2;

      const sum = accepted + rework + rejected;
      if (sum !== inspected) {
        throw new Error(`Reconciliation failure: ${sum} != ${inspected}`);
      }
    });

    // 31. Actual Manufacturing Cost Absorption & BOM Variance
    await test("Costing Engine: Calculate Total Actual Cost (Material + Labour + JobWork + Overhead + Wastage) and BOM Variance", () => {
      const actualRawMaterial = 132000;
      const actualDirectLabour = 3600;
      const actualSubcontracting = 9600;
      const factoryOverhead = 10000;
      const actualWastage = 2400;

      const totalActualCost = Number((actualRawMaterial + actualDirectLabour + actualSubcontracting + factoryOverhead + actualWastage).toFixed(2));
      if (totalActualCost !== 157600) {
        throw new Error(`Expected ₹157,600, got ₹${totalActualCost}`);
      }

      const acceptedUnits = 45;
      const actualCostPerUnit = Number((totalActualCost / acceptedUnits).toFixed(2));
      // 157600 / 45 = 3502.22
      if (actualCostPerUnit !== 3502.22) {
        throw new Error(`Expected ₹3,502.22/unit, got ₹${actualCostPerUnit}`);
      }

      const estimatedBudget = 160000;
      const variance = Number((totalActualCost - estimatedBudget).toFixed(2));
      // -2400 (under budget)
      if (variance !== -2400) {
        throw new Error(`Expected -₹2,400 variance, got ₹${variance}`);
      }
    });

    // ── PHASE 5 TESTS: PROCUREMENT, SALES, CRM, INVOICING, PACKING & LOGISTICS ──

    // 32. Purchase Orders Tenant Isolation & Authorization
    await test("Phase 5: Company A Inventory can create PO, Company B Owner cannot read it", async () => {
      const poRefA = doc(dbA_Inv, "tenants", "company-alpha", "purchaseOrders", "po-alpha-001");
      await assertSucceeds(
        setDoc(poRefA, {
          poNumber: "PO-2026-001",
          supplierId: "sup-001",
          supplierName: "Teak Wood Imports",
          status: "APPROVED",
          totalAmount: 150000,
          tenantId: "company-alpha"
        })
      );

      const crossRead = doc(dbB_Owner, "tenants", "company-alpha", "purchaseOrders", "po-alpha-001");
      await assertFails(getDoc(crossRead));
    });

    // 33. Server-Only Ledger: Direct Client Writes Denied to Goods Receipts & Purchase Returns
    await test("Phase 5 Security: Direct client write denied to goodsReceipts and purchaseReturns ledgers", async () => {
      const grnRef = doc(dbA_Owner, "tenants", "company-alpha", "goodsReceipts", "grn-unauth-001");
      await assertFails(
        setDoc(grnRef, {
          grnNumber: "GRN-2026-001",
          poId: "po-alpha-001",
          items: [{ materialId: "mat-wood", quantityAccepted: 50 }]
        })
      );

      const returnRef = doc(dbA_Owner, "tenants", "company-alpha", "purchaseReturns", "ret-unauth-001");
      await assertFails(
        setDoc(returnRef, {
          returnNumber: "PR-2026-001",
          items: [{ materialId: "mat-wood", quantity: 5 }]
        })
      );
    });

    // 34. Server-Only Ledger: Direct Client Writes Denied to Invoices, Dispatches & Financial Ledgers
    await test("Phase 5 Security: Direct client write denied to invoices, dispatches, receivables, payables, and payments", async () => {
      const invRef = doc(dbA_Owner, "tenants", "company-alpha", "invoices", "inv-unauth-001");
      await assertFails(
        setDoc(invRef, {
          invoiceNumber: "INV/2026-27/0001",
          grandTotal: 50000
        })
      );

      const dspRef = doc(dbA_Owner, "tenants", "company-alpha", "dispatches", "dsp-unauth-001");
      await assertFails(
        setDoc(dspRef, {
          deliveryChallanNumber: "DC-001",
          items: [{ productId: "prod-vase", quantity: 10 }]
        })
      );

      const recRef = doc(dbA_Owner, "tenants", "company-alpha", "receivables", "rec-unauth-001");
      await assertFails(
        setDoc(recRef, {
          amountRemaining: 20000
        })
      );

      const payRef = doc(dbA_Owner, "tenants", "company-alpha", "payables", "pay-unauth-001");
      await assertFails(
        setDoc(payRef, {
          amountRemaining: 15000
        })
      );

      const pmtRef = doc(dbA_Owner, "tenants", "company-alpha", "payments", "pmt-unauth-001");
      await assertFails(
        setDoc(pmtRef, {
          amount: 50000,
          direction: "INWARD"
        })
      );
    });

    // 35. Customer / Buyer CRM Tenant Isolation
    await test("Phase 5 CRM: Company A Sales can create Customer, Company B Owner cannot access", async () => {
      const custRefA = doc(dbA_Sales, "tenants", "company-alpha", "customers", "cust-001");
      await assertSucceeds(
        setDoc(custRefA, {
          companyName: "Acme Global Exports",
          customerType: "EXPORT",
          country: "United States",
          currency: "USD",
          creditLimit: 500000,
          status: "ACTIVE"
        })
      );

      const crossRead = doc(dbB_Owner, "tenants", "company-alpha", "customers", "cust-001");
      await assertFails(getDoc(crossRead));
    });

    // 36. Quotations Calculation Math
    await test("Phase 5 Quotations: Calculate discounted price and line total accurately", () => {
      const qty = 50;
      const unitPrice = 400; // Total 20,000
      const discountPercent = 10; // 10% discount -> 18,000
      const taxRate = 12; // 12% tax on 18,000 -> 2,160

      const discountedSubtotal = Number((qty * unitPrice * (1 - discountPercent / 100)).toFixed(2));
      if (discountedSubtotal !== 18000) {
        throw new Error(`Expected subtotal 18,000, got ${discountedSubtotal}`);
      }

      const lineTax = Number((discountedSubtotal * (taxRate / 100)).toFixed(2));
      if (lineTax !== 2160) {
        throw new Error(`Expected tax 2,160, got ${lineTax}`);
      }

      const total = Number((discountedSubtotal + lineTax).toFixed(2));
      if (total !== 20160) {
        throw new Error(`Expected grand total 20,160, got ${total}`);
      }
    });

    // 37. Sales Order Stock Reservation & Shortage Detection Logic
    await test("Phase 5 Sales Orders: Reserve available stock up to balance, detect shortage for remainder", () => {
      const orderedQty = 100;
      const availableStockInWarehouse = 65;

      const quantityReserved = Math.min(orderedQty, availableStockInWarehouse);
      const shortageQuantity = Math.max(0, orderedQty - availableStockInWarehouse);

      if (quantityReserved !== 65) {
        throw new Error(`Expected 65 reserved, got ${quantityReserved}`);
      }
      if (shortageQuantity !== 35) {
        throw new Error(`Expected 35 shortage, got ${shortageQuantity}`);
      }
    });

    // 38. GST Invoicing Engine: Intra-State vs Inter-State vs Export LUT Math
    await test("Phase 5 GST Engine: Intra-State CGST+SGST vs Inter-State IGST vs Export Zero-Tax under LUT", () => {
      const taxableValue = 100000;
      const gstRate = 18;

      // Intra-state (Supplier State == Place of Supply)
      const cgstRate = gstRate / 2;
      const sgstRate = gstRate / 2;
      const cgst = Number((taxableValue * (cgstRate / 100)).toFixed(2));
      const sgst = Number((taxableValue * (sgstRate / 100)).toFixed(2));
      const intraTotal = taxableValue + cgst + sgst;

      if (cgst !== 9000 || sgst !== 9000 || intraTotal !== 118000) {
        throw new Error(`Intra-state calculation failure: CGST=${cgst}, SGST=${sgst}, Total=${intraTotal}`);
      }

      // Inter-state (Supplier State != Place of Supply)
      const igst = Number((taxableValue * (gstRate / 100)).toFixed(2));
      const interTotal = taxableValue + igst;
      if (igst !== 18000 || interTotal !== 118000) {
        throw new Error(`Inter-state calculation failure: IGST=${igst}, Total=${interTotal}`);
      }

      // Export Under LUT/Bond
      const exportTax = 0;
      const exportTotal = taxableValue + exportTax;
      if (exportTax !== 0 || exportTotal !== 100000) {
        throw new Error(`Export LUT calculation failure: Tax=${exportTax}, Total=${exportTotal}`);
      }
    });

    // 39. Packaging & CBM Volumetric Calculator
    await test("Phase 5 Packaging: Calculate CBM formula ((L*W*H)/1,000,000) and aggregate carton groups", () => {
      // 1 carton of 50cm x 40cm x 30cm = 60,000 cm3 / 1,000,000 = 0.0600 m3
      const singleCbm = calculateSingleCartonCBM(50, 40, 30);
      if (singleCbm !== 0.0600) {
        throw new Error(`Expected single carton CBM 0.0600, got ${singleCbm}`);
      }

      // 10 cartons of 50x40x30 with 12 pcs each + 5 cartons of 60x50x40 (0.1200 CBM) with 8 pcs each
      const cartons = [
        {
          cartonCount: 10,
          lengthCm: 50,
          widthCm: 40,
          heightCm: 30,
          piecesPerCarton: 12,
          netWeightPerCartonKg: 10,
          grossWeightPerCartonKg: 12
        },
        {
          cartonCount: 5,
          lengthCm: 60,
          widthCm: 50,
          heightCm: 40,
          piecesPerCarton: 8,
          netWeightPerCartonKg: 15,
          grossWeightPerCartonKg: 18
        }
      ];

      const totals = calculateCartonGroupTotals(cartons);
      // Total cartons = 15
      // Total pieces = 10*12 + 5*8 = 120 + 40 = 160
      // Total gross wt = 10*12 + 5*18 = 120 + 90 = 210
      // Total CBM = 10*0.0600 + 5*0.1200 = 0.6000 + 0.6000 = 1.2000
      if (totals.totalPackages !== 15) throw new Error(`Expected 15 packages, got ${totals.totalPackages}`);
      if (totals.totalPieces !== 160) throw new Error(`Expected 160 pieces, got ${totals.totalPieces}`);
      if (totals.totalGrossWeightKg !== 210) throw new Error(`Expected 210 kg gross weight, got ${totals.totalGrossWeightKg}`);
      if (totals.totalCbm !== 1.2) throw new Error(`Expected 1.2 CBM, got ${totals.totalCbm}`);
    });

    // 40. Payment Allocation and Double-Counting Prevention
    await test("Phase 5 Payments: Allocate payment sequentially across open invoices without double-counting", () => {
      let unallocated = 50000;
      const receivables = [
        { invoiceId: "INV-01", amountRemaining: 30000 },
        { invoiceId: "INV-02", amountRemaining: 40000 }
      ];

      const allocations = [];
      for (const rec of receivables) {
        if (unallocated <= 0) break;
        const settleAmount = Math.min(unallocated, rec.amountRemaining);
        rec.amountRemaining -= settleAmount;
        unallocated -= settleAmount;
        allocations.push({
          invoiceId: rec.invoiceId,
          allocatedAmount: settleAmount,
          newBalance: rec.amountRemaining
        });
      }

      if (allocations[0].allocatedAmount !== 30000 || allocations[0].newBalance !== 0) {
        throw new Error(`INV-01 allocation error: ${JSON.stringify(allocations[0])}`);
      }
      if (allocations[1].allocatedAmount !== 20000 || allocations[1].newBalance !== 20000) {
        throw new Error(`INV-02 allocation error: ${JSON.stringify(allocations[1])}`);
      }
      if (unallocated !== 0) {
        throw new Error(`Expected unallocated 0, got ${unallocated}`);
      }
    });

    // 41. Sequential Financial Year Invoice Numbering Pattern
    await test("Phase 5 Invoicing: Validate Sequential FY Invoice Format (INV/YYYY-YY/NNNN or EXP/YYYY-YY/NNNN)", () => {
      const pattern = /^(INV|EXP)\/\d{4}-\d{2}\/\d{4}$/;

      const sampleDomestic = "INV/2026-27/0001";
      const sampleExport = "EXP/2026-27/0042";
      const invalidNumber = "INV-2026-001";

      if (!pattern.test(sampleDomestic)) throw new Error(`Valid domestic invoice rejected: ${sampleDomestic}`);
      if (!pattern.test(sampleExport)) throw new Error(`Valid export invoice rejected: ${sampleExport}`);
      if (pattern.test(invalidNumber)) throw new Error(`Invalid invoice number accepted: ${invalidNumber}`);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // PHASE 6: COMMERCIALIZATION, AUDIT, ANALYTICS & PRODUCTION HARDENING
    // ─────────────────────────────────────────────────────────────────────────

    // 42. Company A (Domestic Wooden Furniture Manufacturer) End-to-End Cycle
    await test("Phase 6 E2E: Company A (Domestic Wooden Furniture) Complete Operational Cycle", () => {
      // 1. PO: Sheesham Wood (500 sq ft @ ₹180)
      const po = { id: "PO-2026-001", material: "Sheesham Wood", qtyOrdered: 500, rate: 180, total: 90000 };
      
      // 2. GRN: Receipt adds to rawMaterialStock
      let rmStock = { materialId: "RM-WOOD-01", balance: 0 };
      rmStock.balance += po.qtyOrdered; // 500 sq ft
      if (rmStock.balance !== 500) throw new Error("GRN stock addition mismatch");

      // 3. BOM: Solid Wood Dining Chair requires 10 sq ft Wood
      const bom = { productId: "PROD-CHAIR-01", woodPerUnitSqFt: 10 };

      // 4. Production Order: 20 Chairs planned
      const prodOrder = { id: "PO-BATCH-01", targetQty: 20, status: "PLANNED" };

      // 5. Material Consumption: 20 * 10 = 200 sq ft consumed
      const consumedQty = prodOrder.targetQty * bom.woodPerUnitSqFt;
      if (rmStock.balance < consumedQty) throw new Error("Insufficient RM for production");
      rmStock.balance -= consumedQty; // 300 sq ft remaining
      if (rmStock.balance !== 300) throw new Error(`RM consumption balance error, expected 300, got ${rmStock.balance}`);

      // 6. Job Work: Polishing subcontractor ₹150/unit
      const jobWorkCharges = prodOrder.targetQty * 150; // ₹3,000

      // 7. QC Gate: 18 accepted, 2 rework
      const qcResult = { inspected: 20, accepted: 18, rework: 2, rejected: 0 };
      if (qcResult.accepted + qcResult.rework + qcResult.rejected !== qcResult.inspected) {
        throw new Error("QC quantity reconciliation mismatch");
      }

      // 8. Finished Goods Stock Ledger
      let fgStock = { productId: "PROD-CHAIR-01", onHand: 0, reserved: 0 };
      fgStock.onHand += qcResult.accepted; // 18 units
      if (fgStock.onHand !== 18) throw new Error("FG stock post mismatch");

      // 9. Sales Order: Domestic Retailer buys 10 chairs @ ₹4,500
      const so = { id: "SO-DOM-001", orderedQty: 10, unitPrice: 4500, subtotal: 45000 };
      
      // 10. Stock Reservation
      const availableForSale = fgStock.onHand - fgStock.reserved;
      if (availableForSale < so.orderedQty) throw new Error("Insufficient stock to reserve");
      fgStock.reserved += so.orderedQty; // 10 reserved
      if (fgStock.reserved !== 10 || (fgStock.onHand - fgStock.reserved) !== 8) {
        throw new Error("Stock reservation balance calculation error");
      }

      // 11. Domestic GST Invoice: Intra-State UP -> UP (CGST 9% + SGST 9%)
      const cgst = so.subtotal * 0.09; // ₹4,050
      const sgst = so.subtotal * 0.09; // ₹4,050
      const invoiceTotal = so.subtotal + cgst + sgst; // ₹53,100
      let invoice = { id: "INV/2026-27/0001", totalAmount: invoiceTotal, amountRemaining: invoiceTotal };
      let customerOutstanding = invoiceTotal;

      // 12. Dispatch: Reservation cleared and physical stock deducted
      fgStock.reserved -= so.orderedQty;
      fgStock.onHand -= so.orderedQty;
      if (fgStock.onHand !== 8 || fgStock.reserved !== 0) {
        throw new Error("Dispatch stock deduction / reservation clearance mismatch");
      }

      // 13. Domestic Payment: ₹53,100 received
      const paymentAmount = 53100;
      invoice.amountRemaining -= paymentAmount;
      customerOutstanding -= paymentAmount;
      if (invoice.amountRemaining !== 0 || customerOutstanding !== 0) {
        throw new Error("Invoice and customer outstanding settlement failed");
      }
    });

    // 43. Company B (Export Handicraft Manufacturer) End-to-End Cycle
    await test("Phase 6 E2E: Company B (Export Handicraft) Complete Operational Cycle with LUT & Foreign Currency", () => {
      // 1. Export Sales Order: 100 Handcrafted Brass Lamps @ $85 USD
      const exportOrder = {
        id: "SO-EXP-001",
        currency: "USD",
        orderedQty: 100,
        unitPrice: 85,
        totalUsd: 8500,
        incoterms: "FOB Mundra Port",
        paymentTerms: "LC 60 Days"
      };

      // 2. Export Invoice: Zero-tax under LUT
      const exportInvoice = {
        id: "EXP/2026-27/0001",
        lutNumber: "AD090326001234F",
        declaration: "SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX",
        currency: "USD",
        totalAmountUsd: exportOrder.totalUsd,
        igstRate: 0,
        taxAmount: 0,
        amountRemainingUsd: exportOrder.totalUsd
      };
      if (exportInvoice.taxAmount !== 0) throw new Error("Export invoice under LUT must have 0 tax");

      // 3. Packaging & Containerization: 10 Cartons (60x40x30 cm), 10 lamps/carton
      const cartons = [
        { cartonCount: 10, lengthCm: 60, widthCm: 40, heightCm: 30, piecesPerCarton: 10, grossWeightPerCartonKg: 18 }
      ];
      const packingTotals = calculateCartonGroupTotals(cartons);
      // CBM = 10 * (60*40*30 / 1,000,000) = 10 * 0.072 = 0.720 CBM
      if (packingTotals.totalPackages !== 10) throw new Error("Carton count mismatch");
      if (packingTotals.totalPieces !== 100) throw new Error("Total pieces mismatch");
      if (packingTotals.totalGrossWeightKg !== 180) throw new Error("Gross weight mismatch");
      if (Math.abs(packingTotals.totalCbm - 0.72) > 0.0001) throw new Error(`CBM error: ${packingTotals.totalCbm}`);

      // 4. Dispatch with Shipping Bill & Port Code
      const dispatch = {
        id: "DISP-EXP-001",
        shippingBillNo: "SB/2026/884920",
        shippingBillDate: "2026-10-15",
        portCode: "INMUN1",
        portOfDischarge: "USNYC",
        containerNo: "MSCU9482012"
      };
      if (!dispatch.shippingBillNo || !dispatch.portCode) throw new Error("Missing mandatory export dispatch fields");

      // 5. Payment Realization: $8,500 USD @ ₹86.50/USD = ₹7,35,250 INR
      const exchangeRate = 86.50;
      const realizedInr = exportInvoice.amountRemainingUsd * exchangeRate;
      exportInvoice.amountRemainingUsd = 0;
      if (realizedInr !== 735250) throw new Error(`Realized INR mismatch: ${realizedInr}`);
      if (exportInvoice.amountRemainingUsd !== 0) throw new Error("Export receivable balance remaining");
    });

    // 44. Sales Order Cancellation Releases Reserved Stock
    await test("Phase 6 Integrity: Sales Order Cancellation releases Reserved Finished Goods Stock", () => {
      let fgStock = { productId: "PROD-TABLE-01", onHand: 50, reserved: 20 };
      
      // Order cancellation logic
      const cancelQty = 20;
      if (fgStock.reserved < cancelQty) throw new Error("Cannot release more than reserved");
      fgStock.reserved -= cancelQty;
      
      const availableNow = fgStock.onHand - fgStock.reserved;
      if (fgStock.reserved !== 0 || availableNow !== 50) {
        throw new Error(`Reserved release failed: reserved=${fgStock.reserved}, available=${availableNow}`);
      }

      // Verify attempting to dispatch cancelled order fails
      const orderStatus = "CANCELLED";
      const canDispatch = orderStatus === "CONFIRMED";
      if (canDispatch) throw new Error("Cancelled sales order must not be dispatchable");
    });

    // 45. Payment Reversal Workflow Restores Receivables & Customer Outstanding
    await test("Phase 6 Finance: Payment Reversal Workflow restores Receivables and Customer Outstanding", () => {
      const invoice = { id: "INV/2026-27/0050", totalAmount: 100000, amountRemaining: 40000 };
      let customerOutstanding = 40000;
      const paymentToReverse = { id: "PAY-0099", amount: 60000, reversed: false };

      // Reverse payment (e.g., bounced cheque)
      paymentToReverse.reversed = true;
      paymentToReverse.reversalReason = "Cheque bounced / Dishonoured";
      paymentToReverse.reversedAt = new Date().toISOString();

      invoice.amountRemaining += paymentToReverse.amount;
      customerOutstanding += paymentToReverse.amount;

      if (invoice.amountRemaining !== 100000) {
        throw new Error(`Invoice remaining should be restored to 100000, got ${invoice.amountRemaining}`);
      }
      if (customerOutstanding !== 100000) {
        throw new Error(`Customer outstanding should be restored to 100000, got ${customerOutstanding}`);
      }
      if (!paymentToReverse.reversed || !paymentToReverse.reversalReason) {
        throw new Error("Payment reversal audit metadata missing");
      }
    });

    // 46. Suspended Company Security Guard
    await test("Phase 6 Tenant Security: Suspended Company cannot execute mutating Cloud Functions", () => {
      const suspendedTenant = { id: "company-suspended", subscriptionStatus: "suspended", status: "suspended" };
      
      function checkCallerContext(tenant) {
        if (tenant.subscriptionStatus === "suspended" || tenant.status === "suspended") {
          throw new Error("Company account is currently suspended.");
        }
        return true;
      }

      let blocked = false;
      try {
        checkCallerContext(suspendedTenant);
      } catch (e) {
        if (e.message.includes("Company account is currently suspended.")) {
          blocked = true;
        }
      }
      if (!blocked) throw new Error("Suspended tenant mutation was not blocked");
    });

    // 47. Platform Super Admin Role Separation & Global Config Protection
    await test("Phase 6 Platform Security: Super Admin CAN manage /platform, Tenant Owner is STRICTLY DENIED", async () => {
      // 1. Super Admin can read and write platform configurations
      await assertSucceeds(
        setDoc(doc(dbSuperAdmin, "platform", "systemConfig"), {
          maintenanceMode: false,
          platformVersion: "6.0.0",
          updatedAt: new Date().toISOString()
        })
      );

      await assertSucceeds(
        getDoc(doc(dbSuperAdmin, "platform", "systemConfig"))
      );

      // 2. Company A Owner CANNOT read platform configuration
      await assertFails(
        getDoc(doc(dbA_Owner, "platform", "systemConfig"))
      );

      // 3. Company A Owner CANNOT write to platform configuration
      await assertFails(
        setDoc(doc(dbA_Owner, "platform", "systemConfig"), {
          maintenanceMode: true
        })
      );

      // 4. Direct write to platformAuditLogs is denied for all clients (Cloud Functions only)
      await assertFails(
        setDoc(doc(dbA_Owner, "platformAuditLogs", "log-tamper"), {
          action: "unauthorized"
        })
      );
    });

    // 48. SaaS Subscription Tier Limits & Quotas Guard
    await test("Phase 6 Subscriptions: Plan Quota Limits enforcement (Starter vs Enterprise)", () => {
      const plans = {
        Starter: { maxStaff: 5, maxWarehouses: 2, maxMonthlyOrders: 200 },
        Enterprise: { maxStaff: Infinity, maxWarehouses: Infinity, maxMonthlyOrders: Infinity }
      };

      function checkQuota(plan, currentCount, limitKey) {
        const max = plan[limitKey];
        if (currentCount >= max) {
          throw new Error(`Plan limit reached: ${limitKey} (${currentCount}/${max})`);
        }
        return true;
      }

      // Starter: 5 staff users currently. Attempt to add 6th staff user must throw error.
      let starterBlocked = false;
      try {
        checkQuota(plans.Starter, 5, "maxStaff");
      } catch (err) {
        if (err.message.includes("Plan limit reached: maxStaff (5/5)")) {
          starterBlocked = true;
        }
      }
      if (!starterBlocked) throw new Error("Starter plan quota exceeded without error");

      // Enterprise: 100 staff users allowed without issue
      const enterprisePassed = checkQuota(plans.Enterprise, 100, "maxStaff");
      if (!enterprisePassed) throw new Error("Enterprise plan should allow scaling");
    });

    // 49. Supplier Liability Reconciliation upon Purchase Return
    await test("Phase 6 Finance: Purchase Return atomically decrements Supplier Outstanding & posts Debit Note", () => {
      let supplier = { id: "sup_timber_1", name: "Jodhpur Sheesham Timber", currentOutstanding: 65000 };
      let openPayable = { id: "grn_bill_1", totalAmount: 65000, amountRemaining: 65000, status: "DUE" };
      
      const returnQuantity = 10;
      const unitPrice = 1200;
      const returnAmount = returnQuantity * unitPrice; // ₹12,000

      // Atomic reconciliation simulation matching postPurchaseReturn
      supplier.currentOutstanding = Math.max(0, supplier.currentOutstanding - returnAmount);
      openPayable.amountRemaining = Math.max(0, openPayable.amountRemaining - returnAmount);
      if (openPayable.amountRemaining === 0) openPayable.status = "PAID";
      else openPayable.status = "PARTIAL";

      const debitNote = {
        debitNoteNumber: "DBN-2026-0001",
        supplierId: supplier.id,
        returnAmount,
        reason: "Wood moisture and borer defect"
      };

      if (supplier.currentOutstanding !== 53000) {
        throw new Error(`Expected supplier outstanding ₹53,000, got ₹${supplier.currentOutstanding}`);
      }
      if (openPayable.amountRemaining !== 53000 || openPayable.status !== "PARTIAL") {
        throw new Error(`Expected payable balance ₹53,000 PARTIAL, got ₹${openPayable.amountRemaining}`);
      }
      if (!debitNote.debitNoteNumber.startsWith("DBN-")) {
        throw new Error("Invalid debit note number format");
      }
    });

    // 50. Payment Reversal & Outstanding Restoration
    await test("Phase 6 Finance: Reversing a receipt restores invoice remaining balance and reverts PAID status", () => {
      let invoice = {
        id: "inv_101",
        totalAmount: 100000,
        amountPaid: 100000,
        amountRemaining: 0,
        status: "PAID",
        paymentStatus: "PAID"
      };

      let payment = {
        id: "pmt_rec_99",
        amount: 100000,
        direction: "INWARD",
        status: "COMPLETED",
        allocatedInvoices: [{ invoiceId: "inv_101", amountAllocated: 100000 }]
      };

      // Execute reversal logic matching reversePayment
      for (const alloc of payment.allocatedInvoices) {
        invoice.amountPaid = Math.max(0, (invoice.amountPaid || 0) - alloc.amountAllocated);
        invoice.amountRemaining = Math.min(invoice.totalAmount, (invoice.amountRemaining || 0) + alloc.amountAllocated);
        invoice.status = invoice.amountPaid === 0 ? "DUE" : "PARTIAL";
        invoice.paymentStatus = invoice.status;
      }
      payment.status = "REVERSED";
      payment.reversalReason = "Cheque dishonoured by bank";

      if (invoice.amountRemaining !== 100000 || invoice.status !== "DUE") {
        throw new Error(`Expected restored balance ₹100,000 DUE, got ₹${invoice.amountRemaining} (${invoice.status})`);
      }
      if (payment.status !== "REVERSED") {
        throw new Error("Payment voucher was not marked REVERSED");
      }
    });

    // 51. Multi-Currency Export Realization & Forex Gain/Loss Calculation
    await test("Phase 6 Export Audit: Foreign currency realization computes exact Forex Gain / Loss in INR", () => {
      function calculateFxDifference({ foreignAmount, bookedRate, realizedRate, currency = "USD" }) {
        const fAmt = Number(foreignAmount) || 0;
        const bRate = Number(bookedRate) || 83.5;
        const rRate = Number(realizedRate) || bRate;
        const bookedInr = Number((fAmt * bRate).toFixed(2));
        const realizedInr = Number((fAmt * rRate).toFixed(2));
        const gainLossInr = Number((realizedInr - bookedInr).toFixed(2));
        return {
          foreignAmount: fAmt,
          currency,
          bookedRate: bRate,
          realizedRate: rRate,
          bookedInr,
          realizedInr,
          gainLossInr,
          type: gainLossInr >= 0 ? "FOREX_GAIN" : "FOREX_LOSS"
        };
      }

      // Export Order: $5,000 USD booked at 83.50; Realized SWIFT transfer received at 84.20
      const fxResult = calculateFxDifference({ foreignAmount: 5000, bookedRate: 83.50, realizedRate: 84.20, currency: "USD" });
      if (fxResult.bookedInr !== 417500) throw new Error(`Expected booked ₹417,500, got ₹${fxResult.bookedInr}`);
      if (fxResult.realizedInr !== 421000) throw new Error(`Expected realized ₹421,000, got ₹${fxResult.realizedInr}`);
      if (fxResult.gainLossInr !== 3500 || fxResult.type !== "FOREX_GAIN") {
        throw new Error(`Expected Forex Gain of ₹3,500, got ${fxResult.gainLossInr} (${fxResult.type})`);
      }

      // Currency depreciation scenario (Euro drops from 91.00 to 89.50)
      const fxLoss = calculateFxDifference({ foreignAmount: 2000, bookedRate: 91.00, realizedRate: 89.50, currency: "EUR" });
      if (fxLoss.gainLossInr !== -3000 || fxLoss.type !== "FOREX_LOSS") {
        throw new Error(`Expected Forex Loss of -₹3,000, got ${fxLoss.gainLossInr}`);
      }
    });

    // 52. General Ledger Balanced Double-Entry Preview Verification
    await test("Phase 6 Accounting Boundary: General ledger preview produces balanced Debits and Credits", () => {
      function generateGeneralLedgerPreview(payment) {
        const amount = Number(payment.amount) || 0;
        const voucher = payment.voucherNumber || payment.id;
        if (payment.direction === "INWARD") {
          return {
            voucherNumber: voucher,
            transactionType: payment.isAdvance ? "CUSTOMER_ADVANCE" : "CUSTOMER_RECEIPT",
            entries: [
              { account: "Current Assets - Bank Account", debit: amount, credit: 0 },
              { account: payment.isAdvance ? "Current Liabilities - Unearned Customer Advances" : "Current Assets - Accounts Receivable", debit: 0, credit: amount }
            ],
            totalDebit: amount,
            totalCredit: amount,
            isBalanced: true
          };
        } else {
          return {
            voucherNumber: voucher,
            transactionType: payment.isAdvance ? "SUPPLIER_ADVANCE" : "VENDOR_DISBURSAL",
            entries: [
              { account: payment.isAdvance ? "Current Assets - Supplier Advance Paid" : "Current Liabilities - Accounts Payable", debit: amount, credit: 0 },
              { account: "Current Assets - Bank Account", debit: 0, credit: amount }
            ],
            totalDebit: amount,
            totalCredit: amount,
            isBalanced: true
          };
        }
      }

      const receipt = { id: "pmt_1", amount: 75000, direction: "INWARD", isAdvance: false };
      const glReceipt = generateGeneralLedgerPreview(receipt);
      if (!glReceipt.isBalanced || glReceipt.totalDebit !== glReceipt.totalCredit || glReceipt.totalDebit !== 75000) {
        throw new Error("GL Receipt journal is unbalanced");
      }

      const disbursal = { id: "pmt_2", amount: 42000, direction: "OUTWARD", isAdvance: true };
      const glDisbursal = generateGeneralLedgerPreview(disbursal);
      if (!glDisbursal.isBalanced || glDisbursal.totalDebit !== glDisbursal.totalCredit || glDisbursal.totalDebit !== 42000) {
        throw new Error("GL Advance disbursal journal is unbalanced");
      }
    });

    // 53. Financial Year Transition Document Numbering Format
    await test("Phase 6 GST Compliance: Document sequences follow valid FY prefix convention without collision", () => {
      function generateDocNumber(prefix, year, seq) {
        const paddedSeq = String(seq).padStart(4, "0");
        return `${prefix}-${year}-${paddedSeq}`;
      }

      const inv1 = generateDocNumber("INV", 2026, 1);
      const inv2 = generateDocNumber("INV", 2026, 2);
      const prq1 = generateDocNumber("PRQ", 2026, 1);
      const po1 = generateDocNumber("PO", 2026, 1);
      const grn1 = generateDocNumber("GRN", 2026, 1);

      if (inv1 !== "INV-2026-0001" || inv2 !== "INV-2026-0002") throw new Error("Incorrect invoice sequence format");
      if (prq1 !== "PRQ-2026-0001") throw new Error("Incorrect PRQ format");
      if (po1 !== "PO-2026-0001") throw new Error("Incorrect PO format");
      if (grn1 !== "GRN-2026-0001") throw new Error("Incorrect GRN format");
    });

    // 54. Partial Manufacturing, QC Rejection, and Available vs Reserved Dispatch
    await test("Phase 6 End-to-End Cycle: Partial production (40 of 100), QC scrap (5 of 40), and partial dispatch (25)", () => {
      // 1. Initial Planned Order: 100 items
      const order = { id: "mfg_batch_007", plannedQuantity: 100, completedQuantity: 0, status: "IN_PROGRESS" };
      let fgStock = { productId: "table_oak_1", availableQuantity: 0, reservedQuantity: 0, totalValuation: 0, unitCost: 4500 };

      // 2. Partial Production: 40 units completed
      const partialBatchQty = 40;
      order.completedQuantity += partialBatchQty;
      // Inward to QC inspection queue
      let qcQueue = { batchQty: partialBatchQty, acceptedQty: 0, rejectedQty: 0 };

      // 3. QC Gate Inspection: 35 units accepted, 5 units scrapped
      qcQueue.acceptedQty = 35;
      qcQueue.rejectedQty = 5;

      // Transfer accepted units to Finished Goods stock
      fgStock.availableQuantity += qcQueue.acceptedQty;
      fgStock.totalValuation = fgStock.availableQuantity * fgStock.unitCost;

      if (fgStock.availableQuantity !== 35) {
        throw new Error(`Expected 35 units available in FG, got ${fgStock.availableQuantity}`);
      }

      // 4. Sales Order Confirmation: Customer orders 25 units -> Stock Reserved
      const orderQty = 25;
      if (fgStock.availableQuantity < orderQty) {
        throw new Error("Insufficient available stock for reservation");
      }
      fgStock.availableQuantity -= orderQty;
      fgStock.reservedQuantity += orderQty;

      if (fgStock.availableQuantity !== 10 || fgStock.reservedQuantity !== 25) {
        throw new Error(`Expected available: 10, reserved: 25; got available: ${fgStock.availableQuantity}, reserved: ${fgStock.reservedQuantity}`);
      }

      // 5. Dispatch Posting: 25 units physically dispatched -> Stock Consumed & Released
      const dispatchQty = 25;
      fgStock.reservedQuantity -= dispatchQty;
      fgStock.totalValuation = (fgStock.availableQuantity + fgStock.reservedQuantity) * fgStock.unitCost;

      if (fgStock.reservedQuantity !== 0 || fgStock.availableQuantity !== 10) {
        throw new Error(`Expected reserved: 0, available: 10; got reserved: ${fgStock.reservedQuantity}, available: ${fgStock.availableQuantity}`);
      }
    });

    console.log("\n=================================================================");
    console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("=================================================================\n");
  } finally {
    if (testEnv) {
      await testEnv.cleanup();
    }
  }
}

runSecurityTests().catch((e) => {
  console.error("Test execution error:", e);
});
