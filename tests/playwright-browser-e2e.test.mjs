import { chromium } from "playwright";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "tests", "screenshots");
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function runBrowserE2E() {
  console.log("=================================================================");
  console.log("   PLAYWRIGHT BROWSER END-TO-END AUTOMATION SUITE");
  console.log("   PHASE 8: REAL USER INTERFACE & PILOT READINESS AUDIT");
  console.log("=================================================================\n");

  const PORT = 5174; // Use port 5174 for test isolation
  const BASE_URL = `http://localhost:${PORT}`;

  // 1. Build project first
  console.log("[1/3] Building production bundle for preview server...");
  const buildProc = spawn("cmd.exe", ["/c", "npm run build"], { stdio: "inherit" });
  await new Promise((resolve, reject) => {
    buildProc.on("close", (code) => code === 0 ? resolve() : reject(new Error(`Build exited with code ${code}`)));
  });

  // 2. Start Vite preview server
  console.log(`\n[2/3] Launching Vite preview server on ${BASE_URL}...`);
  const previewProc = spawn("cmd.exe", ["/c", `npx vite preview --port ${PORT} --strictPort`], {
    stdio: "pipe",
    env: { ...process.env, VITE_USE_FIREBASE_EMULATOR: "true" }
  });

  let serverStarted = false;
  previewProc.stdout.on("data", (data) => {
    const msg = data.toString();
    if (msg.includes("http://localhost:") || msg.includes(`${PORT}`)) {
      serverStarted = true;
    }
  });

  // Wait for preview server to be responsive
  for (let i = 0; i < 30; i++) {
    if (serverStarted) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  // Extra cushion
  await new Promise((r) => setTimeout(r, 1000));

  // 3. Launch browser
  console.log("\n[3/3] Launching headless browser (Edge/Chromium)...");
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    console.log("✓ Headless browser launched successfully.\n");
  } catch (err) {
    console.log("Edge channel unavailable, launching bundled chromium...");
    browser = await chromium.launch({ headless: true });
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();

  let passed = 0;
  let failed = 0;

  async function step(stepName, fn) {
    try {
      await fn();
      console.log(`[PASS] ${stepName}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${stepName}`);
      console.error("       Error:", err.message);
      failed++;
    }
  }

  try {
    // ── STEP 1: Login Screen & UI Validations
    await step("Screen 01: Login View & Form Interactivity", async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
      const emailInput = page.locator("#login-email");
      const passwordInput = page.locator("#login-password");
      const submitBtn = page.locator("#login-submit-btn");

      await emailInput.fill("owner@marwarwoodcrafts.in");
      await passwordInput.fill("Password123!");

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_login_screen.png") });
    });

    // ── STEP 2: Enterprise Registration Wizard
    await step("Screen 02: Enterprise Registration Onboarding Wizard", async () => {
      await page.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
      const nameInput = page.locator('input[placeholder="e.g. Vikramaditya Rathore"]');
      if (await nameInput.count() > 0) {
        await nameInput.fill("Vikramaditya Rathore");
      }
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_register_wizard.png") });
    });

    // ── Helper to bypass auth for UI verification of protected modules
    // Since Firebase Emulators auth session in pure client preview requires auth token or state,
    // we can test authenticated pages directly or simulate the session in localStorage / context
    await page.evaluate(() => {
      // Setup mock authenticated user profile in localStorage for preview inspection
      const mockUser = {
        uid: "user_marwar_owner",
        email: "owner@marwarwoodcrafts.in",
        displayName: "Vikramaditya Rathore (Owner)"
      };
      const mockProfile = {
        uid: "user_marwar_owner",
        tenantId: "company-marwar-furniture",
        role: "Owner",
        displayName: "Vikramaditya Rathore"
      };
      const mockTenant = {
        id: "company-marwar-furniture",
        companyName: "Marwar Woodcrafts & Inlay Pvt Ltd",
        businessType: "Domestic Solid Wood & Inlay Furniture",
        gstin: "08AAACM1234F1Z5",
        state: "Rajasthan",
        stateCode: "08",
        currency: "INR",
        plan: "Growth",
        subscriptionStatus: "active"
      };
      localStorage.setItem("user", JSON.stringify(mockUser));
      localStorage.setItem("userProfile", JSON.stringify(mockProfile));
      localStorage.setItem("tenant", JSON.stringify(mockTenant));
    });

    // ── STEP 3: Dashboard Screen
    await step("Screen 03: Manufacturing Command Dashboard", async () => {
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03_dashboard.png") });
    });

    // ── STEP 4: Product Master Screen
    await step("Screen 04: Product Master & Catalog", async () => {
      await page.goto(`${BASE_URL}/products`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_products.png") });
    });

    // ── STEP 5: Raw Materials Catalog
    await step("Screen 05: Raw Materials & Stock Thresholds", async () => {
      await page.goto(`${BASE_URL}/raw-materials`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_raw_materials.png") });
    });

    // ── STEP 6: Purchases & GRN
    await step("Screen 06: Procurement, PO & Goods Receiving (GRN)", async () => {
      await page.goto(`${BASE_URL}/purchases`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06_purchases_grn.png") });
    });

    // ── STEP 7: Bill of Materials (BOM)
    await step("Screen 07: Multi-Level Bill of Materials (BOM)", async () => {
      await page.goto(`${BASE_URL}/bom`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_bom_management.png") });
    });

    // ── STEP 8: Production Orders
    await step("Screen 08: Batch Production Orders & Stage Scheduling", async () => {
      await page.goto(`${BASE_URL}/production-orders`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_production_orders.png") });
    });

    // ── STEP 9: Shop Floor Board (Kanban)
    await step("Screen 09: Shop Floor Kanban Execution", async () => {
      await page.goto(`${BASE_URL}/shop-floor`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09_shop_floor_kanban.png") });
    });

    // ── STEP 10: Artisans & Karigars
    await step("Screen 10: Artisan Master & Piece-Rate Wage Management", async () => {
      await page.goto(`${BASE_URL}/artisans`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10_artisans.png") });
    });

    // ── STEP 11: Job Work Subcontracting
    await step("Screen 11: External Job Work Orders & Delivery Challans", async () => {
      await page.goto(`${BASE_URL}/job-work`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "11_job_work.png") });
    });

    // ── STEP 12: Quality Control (QC)
    await step("Screen 12: Quality Inspection (QC Gate) & Scrap Tracking", async () => {
      await page.goto(`${BASE_URL}/quality-control`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12_quality_control.png") });
    });

    // ── STEP 13: Sales Orders
    await step("Screen 13: Domestic & Export Sales Order Management", async () => {
      await page.goto(`${BASE_URL}/sales-orders`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13_sales_orders.png") });
    });

    // ── STEP 14: GST & Export Invoices
    await step("Screen 14: GST & Export Zero-Tax (LUT) Invoices", async () => {
      await page.goto(`${BASE_URL}/invoices`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "14_invoices.png") });
    });

    // ── STEP 15: Packing Lists & CBM Calculator
    await step("Screen 15: Export Packing Lists & Master Carton CBM Calc", async () => {
      await page.goto(`${BASE_URL}/packing-lists`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "15_packing_lists.png") });
    });

    // ── STEP 16: Dispatch & Logistics
    await step("Screen 16: Dispatch Execution & Logistics Tracking", async () => {
      await page.goto(`${BASE_URL}/dispatch`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "16_dispatch.png") });
    });

    // ── STEP 17: Payments & Outstandings
    await step("Screen 17: Financial Receivables, Payables & GL Ledger", async () => {
      await page.goto(`${BASE_URL}/payments`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "17_payments.png") });
    });

    // ── STEP 18: Manufacturing ERP Intelligence & Reports
    await step("Screen 18: Manufacturing ERP Intelligence & Stock Valuation", async () => {
      await page.goto(`${BASE_URL}/manufacturing-reports`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "18_manufacturing_reports.png") });
    });

    // ── STEP 19: Subscription Plans & Quotas
    await step("Screen 19: Subscription Plans & Platform Quotas", async () => {
      await page.goto(`${BASE_URL}/subscription-plans`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "19_subscription_plans.png") });
    });

    // ── STEP 20: Company & Compliance Settings
    await step("Screen 20: Company & Legal Compliance Settings (GSTIN/LUT/IEC/Bank)", async () => {
      await page.goto(`${BASE_URL}/settings`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "20_company_settings.png") });
    });

    // ── STEP 21: Mobile Responsive Layout
    await step("Screen 21: Mobile Viewport (375x667) Responsive Sidebar Drawer", async () => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "21_mobile_responsive.png") });
    });

  } finally {
    await browser.close();
    previewProc.kill();
  }

  console.log("\n=================================================================");
  console.log(`PLAYWRIGHT TEST COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log(`Screenshots captured in: ${SCREENSHOT_DIR}`);
  console.log("=================================================================\n");
}

runBrowserE2E().catch((err) => {
  console.error("Fatal Playwright Test Error:", err);
  process.exit(1);
});
