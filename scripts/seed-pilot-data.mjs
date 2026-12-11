import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";

const DEFAULT_PROJECT_ID = "handicraft-mfg-saas";

export async function seedPilotData(targetProjectId = DEFAULT_PROJECT_ID) {
  const activeProjectId = targetProjectId || DEFAULT_PROJECT_ID;
  console.log("=================================================================");
  console.log("   SEEDING REALISTIC PILOT MANUFACTURING ERP DATASETS");
  console.log(`   Target Project: ${activeProjectId}`);
  console.log("   COMPANY A: Marwar Woodcrafts & Inlay Pvt Ltd (Domestic Furniture, Jodhpur)");
  console.log("   COMPANY B: Thar Desert Artisans Export House (Jodhpur -> Germany)");
  console.log("=================================================================\n");

  const testEnv = await initializeTestEnvironment({
    projectId: activeProjectId,
    firestore: {
      host: "127.0.0.1",
      port: 8080
    }
  });

  const now = new Date().toISOString();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    // ─────────────────────────────────────────────────────────────────────────────
    // COMPANY A: Marwar Woodcrafts & Inlay Pvt Ltd (Domestic Furniture, Jodhpur)
    // ─────────────────────────────────────────────────────────────────────────────
    const tenantA = "company-marwar-furniture";
    console.log(`[1/2] Seeding Company A: ${tenantA}...`);

    // 1. Tenant Profile
    await setDoc(doc(db, "tenants", tenantA), {
      id: tenantA,
      companyName: "Marwar Woodcrafts & Inlay Pvt Ltd",
      businessType: "Domestic Solid Wood & Bone Inlay Furniture",
      gstin: "08AAACM1234F1Z5",
      state: "Rajasthan",
      stateCode: "08",
      country: "India",
      currency: "INR",
      plan: "Growth",
      subscriptionStatus: "active",
      ownerEmail: "owner@marwarwoodcrafts.in",
      createdAt: now,
      updatedAt: now
    });

    // 2. Warehouses
    await setDoc(doc(db, "tenants", tenantA, "warehouses", "WH-JODH-TIMBER"), {
      id: "WH-JODH-TIMBER",
      name: "Jodhpur Timber & Raw Lumber Yard",
      type: "RAW_MATERIAL",
      location: "Boranada Industrial Area, Jodhpur",
      capacitySqFt: 15000,
      isActive: true,
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantA, "warehouses", "WH-JODH-FG"), {
      id: "WH-JODH-FG",
      name: "Finished Furniture Central Depot",
      type: "FINISHED_GOODS",
      location: "Boranada Phase-1, Jodhpur",
      capacitySqFt: 25000,
      isActive: true,
      createdAt: now
    });

    // 3. Raw Materials & Stock
    const rawMaterialsA = [
      {
        id: "RM-SHEESHAM-LOG",
        code: "RM-WOOD-01",
        name: "Seasoned Sheesham Wood (Dalbergia sissoo) Timber",
        category: "Timber & Wood",
        unit: "CUBIC_FEET",
        unitCost: 1850,
        stock: 250,
        reorderLevel: 50,
        warehouseId: "WH-JODH-TIMBER"
      },
      {
        id: "RM-BRASS-FITTINGS",
        code: "RM-HDW-02",
        name: "Solid Brass Antique Cast Drawer Pulls",
        category: "Hardware & Fittings",
        unit: "PIECES",
        unitCost: 140,
        stock: 600,
        reorderLevel: 100,
        warehouseId: "WH-JODH-TIMBER"
      },
      {
        id: "RM-PU-SEALER",
        code: "RM-CHM-03",
        name: "Polyurethane Matte Natural Wood Sealer",
        category: "Finishes & Chemicals",
        unit: "LITRES",
        unitCost: 420,
        stock: 80,
        reorderLevel: 20,
        warehouseId: "WH-JODH-TIMBER"
      }
    ];

    for (const rm of rawMaterialsA) {
      await setDoc(doc(db, "tenants", tenantA, "rawMaterials", rm.id), {
        id: rm.id,
        code: rm.code,
        name: rm.name,
        category: rm.category,
        unit: rm.unit,
        unitCost: rm.unitCost,
        reorderLevel: rm.reorderLevel,
        createdAt: now
      });

      const balanceKey = `${rm.id}_${rm.warehouseId}`;
      await setDoc(doc(db, "tenants", tenantA, "stockBalances", balanceKey), {
        materialId: rm.id,
        materialName: rm.name,
        warehouseId: rm.warehouseId,
        quantityOnHand: rm.stock,
        reserved: 0,
        available: rm.stock,
        unitCost: rm.unitCost,
        totalValuation: rm.stock * rm.unitCost,
        lastUpdated: now
      });
    }

    // 4. Products Master & Finished Goods Stock
    const productsA = [
      {
        id: "PROD-JODH-DINING",
        sku: "FURN-TBL-001",
        name: "Royal Jodhpur Sheesham 6-Seater Dining Table",
        category: "Dining Furniture",
        hsnCode: "94036000",
        sellingPrice: 42000,
        unitCost: 18400,
        gstRate: 18,
        stockOnHand: 18,
        reserved: 10,
        warehouseId: "WH-JODH-FG"
      },
      {
        id: "PROD-INLAY-CONSOLE",
        sku: "FURN-CNS-002",
        name: "Bone Inlay Floral 3-Drawer Entryway Console",
        category: "Accent Furniture",
        hsnCode: "94036000",
        sellingPrice: 28500,
        unitCost: 12800,
        gstRate: 18,
        stockOnHand: 12,
        reserved: 0,
        warehouseId: "WH-JODH-FG"
      }
    ];

    for (const prod of productsA) {
      await setDoc(doc(db, "tenants", tenantA, "products", prod.id), {
        id: prod.id,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        hsnCode: prod.hsnCode,
        sellingPrice: prod.sellingPrice,
        estimatedCost: prod.unitCost,
        gstRate: prod.gstRate,
        createdAt: now
      });

      const fgKey = `fg_${prod.id}_${prod.warehouseId}`;
      await setDoc(doc(db, "tenants", tenantA, "finishedGoodsBalances", fgKey), {
        productId: prod.id,
        productName: prod.name,
        warehouseId: prod.warehouseId,
        quantityOnHand: prod.stockOnHand,
        quantityReserved: prod.reserved,
        availableQuantity: prod.stockOnHand - prod.reserved,
        unitCost: prod.unitCost,
        totalValuation: prod.stockOnHand * prod.unitCost,
        lastUpdated: now
      });
    }

    // 5. Suppliers
    await setDoc(doc(db, "tenants", tenantA, "suppliers", "SUP-JODH-TIMBER"), {
      id: "SUP-JODH-TIMBER",
      name: "Rajasthan Forest Wood Traders",
      contactPerson: "Bhawani Singh",
      phone: "+91 98290 12345",
      email: "timber@rajasthanforest.in",
      gstin: "08AABCR5678A1Z2",
      state: "Rajasthan",
      currentOutstanding: 65000,
      createdAt: now
    });

    // 6. Customers (CRM)
    await setDoc(doc(db, "tenants", tenantA, "customers", "CUST-DELHI-FURN"), {
      id: "CUST-DELHI-FURN",
      companyName: "Urban Living Home Studios",
      contactPerson: "Arjun Kapoor",
      phone: "+91 98110 54321",
      email: "procurement@urbanliving.com",
      gstin: "07AAACU9876D1Z4",
      billingState: "Delhi",
      stateCode: "07",
      currency: "INR",
      creditLimit: 500000,
      currentOutstanding: 53100,
      createdAt: now
    });

    // 7. Artisans
    await setDoc(doc(db, "tenants", tenantA, "artisans", "ART-MISTRI-RAM"), {
      id: "ART-MISTRI-RAM",
      name: "Ramzan Mistri",
      phone: "+91 94141 88990",
      craftSkill: "Master Wood Carving & Assembly",
      employmentType: "PIECE_RATE",
      pieceRate: 850,
      status: "ACTIVE",
      totalUnitsAccepted: 18,
      totalWagesEarned: 15300,
      createdAt: now
    });

    // 8. Sales Orders & Invoices
    await setDoc(doc(db, "tenants", tenantA, "salesOrders", "SO-DOM-2026-001"), {
      id: "SO-DOM-2026-001",
      orderNumber: "SO-2026-0001",
      customerId: "CUST-DELHI-FURN",
      customerName: "Urban Living Home Studios",
      orderType: "DOMESTIC",
      currency: "INR",
      items: [
        {
          productId: "PROD-JODH-DINING",
          productName: "Royal Jodhpur Sheesham 6-Seater Dining Table",
          quantity: 10,
          unitPrice: 42000,
          lineTotal: 420000
        }
      ],
      subtotal: 420000,
      taxType: "INTER_STATE_IGST",
      igstAmount: 75600,
      cgstAmount: 0,
      sgstAmount: 0,
      totalAmount: 495600,
      status: "CONFIRMED",
      paymentStatus: "PARTIAL",
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantA, "invoices", "INV-2026-0001"), {
      id: "INV-2026-0001",
      invoiceNumber: "INV-2026-0001",
      salesOrderId: "SO-DOM-2026-001",
      customerId: "CUST-DELHI-FURN",
      customerName: "Urban Living Home Studios",
      customerGstin: "07AAACU9876D1Z4",
      placeOfSupply: "07-Delhi",
      subtotal: 420000,
      taxAmount: 75600,
      totalAmount: 495600,
      amountPaid: 442500,
      amountRemaining: 53100,
      paymentStatus: "PARTIAL",
      status: "PARTIAL",
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantA, "receivables", "REC-2026-0001"), {
      id: "REC-2026-0001",
      invoiceId: "INV-2026-0001",
      invoiceNumber: "INV-2026-0001",
      customerId: "CUST-DELHI-FURN",
      customerName: "Urban Living Home Studios",
      totalAmount: 495600,
      amountPaid: 442500,
      amountRemaining: 53100,
      outstandingAmount: 53100,
      dueDate: new Date(Date.now() + 15 * 86400000).toISOString(),
      status: "PARTIAL",
      currency: "INR",
      createdAt: now
    });

    console.log("✓ Company A seeded successfully.\n");

    // ─────────────────────────────────────────────────────────────────────────────
    // COMPANY B: Thar Desert Artisans Export House (Jodhpur -> Germany)
    // ─────────────────────────────────────────────────────────────────────────────
    const tenantB = "company-thar-exports";
    console.log(`[2/2] Seeding Company B: ${tenantB}...`);

    // 1. Tenant Profile
    await setDoc(doc(db, "tenants", tenantB), {
      id: tenantB,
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
      ownerEmail: "director@tharexports.com",
      createdAt: now,
      updatedAt: now
    });

    // 2. Warehouses
    await setDoc(doc(db, "tenants", tenantB, "warehouses", "WH-THAR-RAW"), {
      id: "WH-THAR-RAW",
      name: "Basni Brass Sheet & Ingot Storage",
      type: "RAW_MATERIAL",
      location: "Basni II Phase, Jodhpur",
      capacitySqFt: 20000,
      isActive: true,
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantB, "warehouses", "WH-THAR-BONDED"), {
      id: "WH-THAR-BONDED",
      name: "Export Bonded Container Freight Station (CFS)",
      type: "FINISHED_GOODS",
      location: "Basni Industrial Area, Jodhpur",
      capacitySqFt: 35000,
      isActive: true,
      createdAt: now
    });

    // 3. Raw Materials & Stock
    const rawMaterialsB = [
      {
        id: "RM-BRASS-SHEET",
        code: "RM-MET-01",
        name: "20-Gauge High-Purity Brass Sheet (CuZn37)",
        category: "Metals & Alloys",
        unit: "KILOGRAMS",
        unitCost: 580,
        stock: 1200,
        reorderLevel: 250,
        warehouseId: "WH-THAR-RAW"
      },
      {
        id: "RM-GLASS-PANEL",
        code: "RM-GLS-02",
        name: "Beveled Stained Amber Glass Inserts",
        category: "Glassware",
        unit: "PIECES",
        unitCost: 95,
        stock: 1500,
        reorderLevel: 300,
        warehouseId: "WH-THAR-RAW"
      },
      {
        id: "RM-EX-CARTON",
        code: "RM-PKG-03",
        name: "7-Ply Heavy Corrugated Export Master Shipping Carton",
        category: "Packaging Materials",
        unit: "PIECES",
        unitCost: 185,
        stock: 400,
        reorderLevel: 100,
        warehouseId: "WH-THAR-RAW"
      }
    ];

    for (const rm of rawMaterialsB) {
      await setDoc(doc(db, "tenants", tenantB, "rawMaterials", rm.id), {
        id: rm.id,
        code: rm.code,
        name: rm.name,
        category: rm.category,
        unit: rm.unit,
        unitCost: rm.unitCost,
        reorderLevel: rm.reorderLevel,
        createdAt: now
      });

      const balanceKey = `${rm.id}_${rm.warehouseId}`;
      await setDoc(doc(db, "tenants", tenantB, "stockBalances", balanceKey), {
        materialId: rm.id,
        materialName: rm.name,
        warehouseId: rm.warehouseId,
        quantityOnHand: rm.stock,
        reserved: 0,
        available: rm.stock,
        unitCost: rm.unitCost,
        totalValuation: rm.stock * rm.unitCost,
        lastUpdated: now
      });
    }

    // 4. Products Master & Finished Goods Stock
    const productsB = [
      {
        id: "PROD-MOROC-LANTERN",
        sku: "EXP-LNT-001",
        name: "Hand-Pierced Moroccan Brass Filigree Lantern (Antique Bronze)",
        category: "Export Lighting",
        hsnCode: "94055000",
        sellingPrice: 48, // €48 EUR
        unitCost: 1820,
        currency: "EUR",
        gstRate: 0,
        stockOnHand: 240,
        reserved: 120,
        warehouseId: "WH-THAR-BONDED"
      },
      {
        id: "PROD-ENGRAVED-VASE",
        sku: "EXP-VAS-002",
        name: "Hand-Engraved Royal Mughal Brass Urn / Vase",
        category: "Metal Art",
        hsnCode: "74198000",
        sellingPrice: 65, // €65 EUR
        unitCost: 2450,
        currency: "EUR",
        gstRate: 0,
        stockOnHand: 150,
        reserved: 0,
        warehouseId: "WH-THAR-BONDED"
      }
    ];

    for (const prod of productsB) {
      await setDoc(doc(db, "tenants", tenantB, "products", prod.id), {
        id: prod.id,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        hsnCode: prod.hsnCode,
        sellingPrice: prod.sellingPrice,
        estimatedCost: prod.unitCost,
        currency: prod.currency,
        gstRate: 0,
        createdAt: now
      });

      const fgKey = `fg_${prod.id}_${prod.warehouseId}`;
      await setDoc(doc(db, "tenants", tenantB, "finishedGoodsBalances", fgKey), {
        productId: prod.id,
        productName: prod.name,
        warehouseId: prod.warehouseId,
        quantityOnHand: prod.stockOnHand,
        quantityReserved: prod.reserved,
        availableQuantity: prod.stockOnHand - prod.reserved,
        unitCost: prod.unitCost,
        totalValuation: prod.stockOnHand * prod.unitCost,
        lastUpdated: now
      });
    }

    // 5. Overseas Buyer (Germany)
    await setDoc(doc(db, "tenants", tenantB, "customers", "BUYER-HAMBURG"), {
      id: "BUYER-HAMBURG",
      companyName: "Bavaria Home & Living GmbH",
      contactPerson: "Klaus Schneider",
      phone: "+49 40 1234567",
      email: "import@bavaria-living.de",
      address: "Am Sandtorkai 48, Speicherstadt, 20457 Hamburg",
      country: "Germany",
      eoriNumber: "DE1234567890",
      currency: "EUR",
      creditLimit: 50000,
      currentOutstanding: 0,
      createdAt: now
    });

    // 6. Artisans
    await setDoc(doc(db, "tenants", tenantB, "artisans", "ART-SHABIR-CHISEL"), {
      id: "ART-SHABIR-CHISEL",
      name: "Shabir Hussain",
      phone: "+91 98292 44556",
      craftSkill: "Traditional Brass Chisel & Geometric Piercing",
      employmentType: "PIECE_RATE",
      pieceRate: 220,
      status: "ACTIVE",
      totalUnitsAccepted: 240,
      totalWagesEarned: 52800,
      createdAt: now
    });

    // 7. Export Sales Order, LUT Export Invoice & Realized SWIFT Payment
    await setDoc(doc(db, "tenants", tenantB, "salesOrders", "SO-EXP-2026-001"), {
      id: "SO-EXP-2026-001",
      orderNumber: "EXP-2026-0001",
      customerId: "BUYER-HAMBURG",
      customerName: "Bavaria Home & Living GmbH",
      orderType: "EXPORT",
      currency: "EUR",
      items: [
        {
          productId: "PROD-MOROC-LANTERN",
          productName: "Hand-Pierced Moroccan Brass Filigree Lantern",
          quantity: 120,
          unitPrice: 48,
          lineTotal: 5760
        }
      ],
      subtotal: 5760,
      taxType: "EXPORT_ZERO_RATED_LUT",
      lutNumber: "AD080326001245P",
      taxAmount: 0,
      totalAmount: 5760,
      portOfExport: "INMUN1",
      shippingBillNumber: "SB/2026/884920",
      status: "DISPATCHED",
      paymentStatus: "PAID",
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantB, "invoices", "EXP-2026-0001"), {
      id: "EXP-2026-0001",
      invoiceNumber: "EXP-2026-0001",
      salesOrderId: "SO-EXP-2026-001",
      customerId: "BUYER-HAMBURG",
      customerName: "Bavaria Home & Living GmbH",
      destinationCountry: "Germany",
      currency: "EUR",
      subtotal: 5760,
      taxAmount: 0,
      totalAmount: 5760,
      amountPaid: 5760,
      amountRemaining: 0,
      lutDeclaration: "SUPPLY MEANT FOR EXPORT UNDER LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX (ARN: AD080326001245P)",
      status: "PAID",
      paymentStatus: "PAID",
      createdAt: now
    });

    await setDoc(doc(db, "tenants", tenantB, "packingLists", "PL-EXP-2026-001"), {
      id: "PL-EXP-2026-001",
      packingListNumber: "PKL-2026-0001",
      salesOrderId: "SO-EXP-2026-001",
      buyerName: "Bavaria Home & Living GmbH",
      totalCartons: 20,
      totalQuantity: 120,
      totalCBM: 1.440,
      grossWeightKg: 252,
      netWeightKg: 216,
      containerNumber: "MSCU-9928102",
      createdAt: now
    });

    console.log("✓ Company B seeded successfully.\n");
    console.log("=================================================================");
    console.log("   PILOT SEEDING COMPLETE FOR BOTH DOMESTIC & EXPORT FACTORIES");
    console.log("=================================================================");
  });
}

if (process.argv[1]?.endsWith("seed-pilot-data.mjs")) {
  seedPilotData().catch((err) => {
    console.error("Seeding error:", err);
    process.exit(1);
  });
}
