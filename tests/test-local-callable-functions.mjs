import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator, httpsCallable } from "firebase/functions";

const PROJECT_ID = "handicraft-mfg-saas";

console.log("=================================================================");
console.log("   LOCAL EMULATOR CALLABLE FUNCTIONS INTEGRATION TEST SUITE");
console.log("   Testing Real Callable Functions on 127.0.0.1:5001");
console.log("=================================================================\n");

const app = initializeApp({
  apiKey: "AIzaSyBRsIX8jA7zbsOC8J61UAMZjhUwMFtTQBk",
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  storageBucket: `${PROJECT_ID}.firebasestorage.app`
});

const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "us-central1");

connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
connectFirestoreEmulator(db, "127.0.0.1", 8080);
connectFunctionsEmulator(functions, "127.0.0.1", 5001);

let passedCount = 0;
let failedCount = 0;

function assert(condition, description) {
  if (condition) {
    console.log(`[PASS] ${description}`);
    passedCount++;
  } else {
    console.error(`[FAIL] ${description}`);
    failedCount++;
    throw new Error(`Assertion failed: ${description}`);
  }
}

async function runTestSuite() {
  const timestamp = Date.now();
  const testEmail = `artisan_${timestamp}@demo-handicrafts.in`;
  const testPassword = "Password@123";
  const testCompanyName = `Heritage Royal Crafts ${timestamp}`;

  console.log(`\n--- STEP 1: TEST Callable 'registerCompany' ---`);
  const fnRegister = httpsCallable(functions, "registerCompany");
  const regResult = await fnRegister({
    companyName: testCompanyName,
    fullName: "Ramesh Sharma",
    email: testEmail,
    password: testPassword,
    businessType: "Wooden Handicrafts & Carvings",
    country: "India",
    currency: "INR",
    gstin: "08AAACH1234F1Z1"
  });

  assert(regResult.data?.success === true, "Callable 'registerCompany' returned success: true");
  const tenantId = regResult.data?.tenantId;
  assert(tenantId && tenantId.length > 3, `Tenant successfully created with ID: ${tenantId}`);

  console.log(`\n--- STEP 2: TEST Client Authentication via Auth Emulator ---`);
  const userCred = await signInWithEmailAndPassword(auth, testEmail, testPassword);
  assert(userCred.user?.uid, `Signed in user UID: ${userCred.user.uid}`);
  
  // Verify custom claims in token
  const tokenResult = await userCred.user.getIdTokenResult(true);
  assert(tokenResult.claims.tenantId === tenantId, `Auth custom claim tenantId matches: ${tokenResult.claims.tenantId}`);
  assert(tokenResult.claims.role === "Owner", `Auth custom claim role matches: ${tokenResult.claims.role}`);

  // Verify tenant document in Firestore emulator
  const tenantDoc = await getDoc(doc(db, "tenants", tenantId));
  assert(tenantDoc.exists(), `Tenant document exists in Firestore emulator at /tenants/${tenantId}`);

  console.log(`\n--- STEP 3: Setup Warehouses & Raw Material in Firestore Emulator ---`);
  const whId = "WH-RAW-01";
  const whFgId = "WH-FG-01";
  await setDoc(doc(db, "tenants", tenantId, "warehouses", whId), {
    id: whId,
    name: "Main Raw Material Yard",
    type: "RAW_MATERIAL",
    isActive: true
  });
  await setDoc(doc(db, "tenants", tenantId, "warehouses", whFgId), {
    id: whFgId,
    name: "Finished Goods Central Depot",
    type: "FINISHED_GOODS",
    isActive: true
  });

  const rmId = "RM-TEAK-WOOD";
  await setDoc(doc(db, "tenants", tenantId, "rawMaterials", rmId), {
    id: rmId,
    name: "Seasoned CP Teak Wood",
    category: "Timber",
    unit: "CUBIC_FEET",
    unitCost: 2400,
    currentStock: 0,
    isActive: true
  });

  console.log(`\n--- STEP 4: TEST Callable 'postStockMovement' (Inward Material) ---`);
  const fnStockMove = httpsCallable(functions, "postStockMovement");
  const moveResult = await fnStockMove({
    type: "INWARD",
    materialId: rmId,
    warehouseId: whId,
    quantity: 100,
    unitCost: 2400,
    referenceType: "PURCHASE_GRN",
    referenceId: "GRN-TEST-001",
    notes: "Local emulator inward stock delivery",
    idempotencyKey: `mvm-${timestamp}`
  });
  assert(moveResult.data?.success === true, "Callable 'postStockMovement' returned success: true");
  assert(moveResult.data?.movement?.id, `Created stock movement record: ${moveResult.data?.movement?.id}`);

  console.log(`\n--- STEP 5: Setup Product & BOM for Production Order ---`);
  const prodId = "PROD-ROYAL-CHAIR";
  await setDoc(doc(db, "tenants", tenantId, "products", prodId), {
    id: prodId,
    name: "Royal Carved Sheesham Armchair",
    sku: "SKU-RCA-001",
    sellingPrice: 12500,
    costPrice: 6200,
    hsnCode: "94036000",
    gstRate: 12,
    isActive: true
  });

  const bomId = "BOM-RCA-001";
  await setDoc(doc(db, "tenants", tenantId, "boms", bomId), {
    id: bomId,
    productId: prodId,
    version: "v1.0",
    isActive: true,
    status: "ACTIVE",
    items: [
      {
        materialId: rmId,
        materialName: "Seasoned CP Teak Wood",
        quantityPerUnit: 2.5,
        expectedWastagePercent: 0,
        category: "Timber",
        uom: "CUBIC_FEET",
        unitCost: 2400
      }
    ],
    operations: [
      { step: 1, name: "Rough Cutting", rate: 300 },
      { step: 2, name: "Hand Carving", rate: 800 }
    ]
  });

  const orderId = `PO-${timestamp}`;
  await setDoc(doc(db, "tenants", tenantId, "productionOrders", orderId), {
    id: orderId,
    orderNumber: `MFG-${timestamp}`,
    productId: prodId,
    productName: "Royal Carved Sheesham Armchair",
    sku: "SKU-RCA-001",
    quantityToManufacture: 10,
    quantity: 10,
    producedQuantity: 0,
    warehouseId: whId,
    targetWarehouseId: whFgId,
    status: "DRAFT",
    bomId: bomId,
    totalCost: 62000,
    createdAt: new Date().toISOString()
  });

  console.log(`\n--- STEP 6: TEST Callable 'releaseProductionOrder' ---`);
  const fnRelease = httpsCallable(functions, "releaseProductionOrder");
  const relResult = await fnRelease({ orderId });
  assert(relResult.data?.success === true, "Callable 'releaseProductionOrder' returned success: true");
  assert(relResult.data?.status === "RELEASED", `Order status transitioned to: ${relResult.data?.status}`);

  console.log(`\n--- STEP 7: TEST Callable 'issueMaterialToProduction' ---`);
  const fnIssue = httpsCallable(functions, "issueMaterialToProduction");
  const issueResult = await fnIssue({
    orderId,
    materialId: rmId,
    warehouseId: whId,
    quantity: 25,
    idempotencyKey: `iss-${timestamp}`
  });
  assert(issueResult.data?.success === true, "Callable 'issueMaterialToProduction' returned success: true");
  assert(issueResult.data?.issuedQuantity === 25, `Raw material issued: ${issueResult.data?.issuedQuantity} units`);

  console.log(`\n--- STEP 8: TEST Callable 'submitQualityInspection' ---`);
  const fnQC = httpsCallable(functions, "submitQualityInspection");
  const qcResult = await fnQC({
    orderId,
    inspectedQuantity: 10,
    acceptedQuantity: 10,
    rejectedQuantity: 0,
    reworkQuantity: 0,
    notes: "All 10 handcrafted chairs passed 100% QA dimensional checks",
    idempotencyKey: `qc-${timestamp}`
  });
  assert(qcResult.data?.success === true, "Callable 'submitQualityInspection' returned success: true");
  assert(qcResult.data?.status === "QC_APPROVED", `QC approved status: ${qcResult.data?.status}`);

  console.log(`\n--- STEP 9: TEST Callable 'completeProductionOrder' ---`);
  const fnComplete = httpsCallable(functions, "completeProductionOrder");
  const compResult = await fnComplete({
    orderId,
    destinationWarehouseId: whFgId,
    idempotencyKey: `comp-${timestamp}`
  });
  assert(compResult.data?.success === true, "Callable 'completeProductionOrder' returned success: true");
  assert(compResult.data?.orderId === orderId, `Production order completed: ${compResult.data?.orderId}`);

  console.log(`\n--- STEP 10: TEST Callable 'confirmSalesOrder' & 'postSalesDispatch' ---`);
  const custId = "CUST-EXPORT-01";
  await setDoc(doc(db, "tenants", tenantId, "customers", custId), {
    id: custId,
    name: "Bavaria Home & Living GmbH",
    country: "Germany",
    email: "procurement@bavariagmbh.de",
    currency: "EUR"
  });

  const soId = `SO-${timestamp}`;
  await setDoc(doc(db, "tenants", tenantId, "salesOrders", soId), {
    id: soId,
    soNumber: `SO-EXP-${timestamp}`,
    orderNumber: `SO-EXP-${timestamp}`,
    customerId: custId,
    customerName: "Bavaria Home & Living GmbH",
    orderType: "EXPORT",
    status: "DRAFT",
    currency: "EUR",
    exchangeRate: 90.5,
    items: [
      { productId: prodId, productName: "Royal Carved Sheesham Armchair", quantity: 5, unitPrice: 150, subtotal: 750 }
    ],
    totalAmount: 750,
    createdAt: new Date().toISOString()
  });

  const fnConfirmSO = httpsCallable(functions, "confirmSalesOrder");
  const confirmResult = await fnConfirmSO({
    salesOrderId: soId,
    warehouseId: whFgId
  });
  assert(confirmResult.data?.success === true, "Callable 'confirmSalesOrder' returned success: true");
  assert(confirmResult.data?.status === "CONFIRMED", `Sales order status: ${confirmResult.data?.status}`);

  const fnDispatch = httpsCallable(functions, "postSalesDispatch");
  const dispatchResult = await fnDispatch({
    salesOrderId: soId,
    warehouseId: whFgId,
    items: [
      { productId: prodId, quantityDispatched: 5 }
    ],
    transporterName: "Kuehne + Nagel Logistics",
    trackingNumber: `KN-${timestamp}`,
    idempotencyKey: `disp-${timestamp}`
  });
  assert(dispatchResult.data?.success === true, "Callable 'postSalesDispatch' returned success: true");
  assert(dispatchResult.data?.dispatchId, `Dispatch record generated: ${dispatchResult.data?.dispatchId}`);

  console.log(`\n--- STEP 11: TEST Callable 'generateTaxInvoice' ---`);
  const fnInvoice = httpsCallable(functions, "generateTaxInvoice");
  const invoiceResult = await fnInvoice({
    salesOrderId: soId,
    invoiceType: "EXPORT_INVOICE",
    placeOfSupply: "97-Other Territory",
    exportDetails: {
      lutNumber: "LUT/2026-27/00192",
      portOfExport: "Mundra Port",
      currency: "EUR",
      conversionRate: 90.5
    },
    idempotencyKey: `inv-${timestamp}`
  });
  assert(invoiceResult.data?.success === true, "Callable 'generateTaxInvoice' returned success: true");
  const invoiceId = invoiceResult.data?.invoiceId;
  assert(invoiceId, `Tax Invoice created with ID: ${invoiceId}`);
  assert(invoiceResult.data?.invoiceNumber, `Generated FY Invoice Number: ${invoiceResult.data?.invoiceNumber}`);

  console.log(`\n--- STEP 12: TEST Callable 'recordCustomerPayment' ---`);
  const fnPayment = httpsCallable(functions, "recordCustomerPayment");
  const paymentResult = await fnPayment({
    customerId: custId,
    amount: 750,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: `WIRE-EUR-${timestamp}`,
    allocations: [
      { invoiceId: invoiceId, amountAllocated: 750 }
    ],
    idempotencyKey: `pay-${timestamp}`
  });
  assert(paymentResult.data?.success === true, "Callable 'recordCustomerPayment' returned success: true");
  assert(paymentResult.data?.paymentId, `Payment transaction recorded: ${paymentResult.data?.paymentId}`);
  assert(paymentResult.data?.voucherNumber, `Payment receipt voucher: ${paymentResult.data?.voucherNumber}`);

  console.log("\n=================================================================");
  console.log(`ALL TESTS PASSED: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log("100% REAL CLOUD CALLABLE FUNCTIONS VERIFIED ON LOCAL EMULATORS!");
  console.log("=================================================================\n");
}

runTestSuite().catch((err) => {
  console.error("Test execution failed with error:", err);
  process.exit(1);
});
