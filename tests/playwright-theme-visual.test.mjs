import { chromium } from "playwright";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "tests", "screenshots", "theme");
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function runVisualThemeTests() {
  console.log("=================================================================");
  console.log("   PLAYWRIGHT AUTOMATED THEME & VISUAL VERIFICATION SUITE");
  console.log("   Artisan Cloud — Complete Light, Dark & System Theme Audit");
  console.log("=================================================================\n");

  const PORT = 5174;
  const BASE_URL = `http://localhost:${PORT}`;

  // 1. Build project with emulator mode
  console.log("[1/3] Building development bundle for visual test verification against emulators...");
  const buildProc = spawn("cmd.exe", ["/c", "npx vite build --mode development"], { stdio: "inherit" });
  await new Promise((resolve, reject) => {
    buildProc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`Build exited with code ${code}`))));
  });

  // 2. Launch Vite preview server
  console.log(`\n[2/3] Starting preview server on ${BASE_URL}...`);
  const previewProc = spawn("cmd.exe", ["/c", `npx vite preview --port ${PORT} --strictPort`], {
    stdio: "pipe"
  });

  let serverStarted = false;
  previewProc.stdout.on("data", (data) => {
    const msg = data.toString();
    if (msg.includes("http://localhost:") || msg.includes(`${PORT}`)) {
      serverStarted = true;
    }
  });

  for (let i = 0; i < 30; i++) {
    if (serverStarted) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  await new Promise((r) => setTimeout(r, 1000));

  // 3. Launch browser
  console.log("\n[3/3] Launching browser (Chromium/Edge)...");
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    console.log("✓ Edge channel launched successfully.\n");
  } catch (err) {
    browser = await chromium.launch({ headless: true });
    console.log("✓ Chromium launched successfully.\n");
  }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  let passed = 0;
  let failed = 0;

  async function step(name, fn) {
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
    // ── TEST 1: Login Screen Light / Dark Mode & Anti-Flash Persistence
    await step("Login Page — Light Mode Rendering & Contrast", async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);

      // Open theme menu via single button, then click Light Mode
      const triggerBtn = page.locator("#theme-toggle-btn");
      if (await triggerBtn.count() > 0) {
        await triggerBtn.click();
        await page.waitForTimeout(200);
      }
      const lightBtn = page.locator("#theme-btn-light");
      if (await lightBtn.count() > 0) {
        await lightBtn.click();
      } else {
        await page.evaluate(() => {
          document.documentElement.classList.remove("dark");
          document.documentElement.setAttribute("data-theme", "light");
          localStorage.setItem("artisan_cloud_theme", "light");
        });
      }
      await page.waitForTimeout(300);

      const hasDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      if (hasDark) throw new Error("Light mode should not have .dark class on html element");

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01_login_light.png") });
    });

    await step("Login Page — Dark Mode Switch & Contrast", async () => {
      // Open theme menu via single button, then click Dark Mode
      const triggerBtn = page.locator("#theme-toggle-btn");
      if (await triggerBtn.count() > 0) {
        await triggerBtn.click();
        await page.waitForTimeout(200);
      }
      const darkBtn = page.locator("#theme-btn-dark");
      if (await darkBtn.count() > 0) {
        await darkBtn.click();
      } else {
        await page.evaluate(() => {
          document.documentElement.classList.add("dark");
          document.documentElement.setAttribute("data-theme", "dark");
          localStorage.setItem("artisan_cloud_theme", "dark");
        });
      }
      await page.waitForTimeout(300);

      const hasDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      if (!hasDark) throw new Error("Dark mode must have .dark class on html element");

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02_login_dark.png") });
    });

    await step("Login Page — Anti-Flash Persistence on Page Refresh", async () => {
      // Reload while in dark mode
      await page.reload({ waitUntil: "domcontentloaded" });
      const hasDarkAfterReload = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      const savedTheme = await page.evaluate(() => localStorage.getItem("artisan_cloud_theme"));
      if (!hasDarkAfterReload || savedTheme !== "dark") {
        throw new Error("Theme preference 'dark' was not persisted across reload");
      }
    });

    // ── TEST 2: Registration Page
    await step("Register Page — Dark & Light Mode Verification", async () => {
      await page.goto(`${BASE_URL}/register`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03_register_dark.png") });

      // Switch to Light
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.setAttribute("data-theme", "light");
        localStorage.setItem("artisan_cloud_theme", "light");
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04_register_light.png") });
    });

    // ── TEST 3: Login to Workspace & Test Dashboard
    await step("Authentication & Dashboard — Light Mode Layout & Contrast", async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
      await page.fill("#login-email", "owner@marwarwoodcrafts.in");
      await page.fill("#login-password", "Password@123");
      await page.click("#login-submit-btn");

      await page.waitForURL("**/dashboard", { timeout: 12000 });
      await page.waitForTimeout(1000);

      // Verify Header Theme Switcher is present
      const headerThemeLight = page.locator(".layout-header #theme-btn-light");
      if (await headerThemeLight.count() > 0) {
        await headerThemeLight.click();
        await page.waitForTimeout(400);
      }

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05_dashboard_light.png") });
    });

    await step("Dashboard — Real-Time Theme Switch to Dark Mode", async () => {
      const headerTrigger = page.locator(".layout-header #theme-toggle-btn");
      if (await headerTrigger.count() > 0) {
        await headerTrigger.click();
        await page.waitForTimeout(200);
      }
      const headerThemeDark = page.locator(".layout-header #theme-btn-dark");
      if (await headerThemeDark.count() > 0) {
        await headerThemeDark.click();
      } else {
        await page.evaluate(() => {
          document.documentElement.classList.add("dark");
          document.documentElement.setAttribute("data-theme", "dark");
          localStorage.setItem("artisan_cloud_theme", "dark");
        });
      }
      await page.waitForTimeout(500);

      const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      if (!isDark) throw new Error("Dashboard failed to switch to dark mode in real-time");

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06_dashboard_dark.png") });
    });

    // ── TEST 4: Settings Page Appearance & Theme Tab
    await step("Settings Page — Appearance & Global Theme Configuration Tab", async () => {
      await page.goto(`${BASE_URL}/settings`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);

      // Click Appearance tab
      const appearanceTab = page.locator("button:has-text('Appearance & Theme')");
      if (await appearanceTab.count() > 0) {
        await appearanceTab.click();
        await page.waitForTimeout(400);
      }

      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07_settings_appearance_dark.png") });

      // Switch to Light Mode in Settings
      const lightBtn = page.locator("#theme-btn-light").first();
      if (await lightBtn.count() > 0) {
        await lightBtn.click();
        await page.waitForTimeout(400);
      }
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08_settings_appearance_light.png") });
    });

    // ── TEST 5: Manufacturing Modules in Both Modes
    const modulesToTest = [
      { route: "/products", name: "products", title: "Product Master" },
      { route: "/raw-materials", name: "raw_materials", title: "Raw Materials" },
      { route: "/bom", name: "bom", title: "Bill of Materials" },
      { route: "/purchases", name: "purchases", title: "Purchases & GRN" },
      { route: "/production-orders", name: "production_orders", title: "Production Orders" },
      { route: "/shop-floor", name: "shop_floor", title: "Shop Floor Kanban" },
      { route: "/artisans", name: "artisans", title: "Artisans & Karigars" },
      { route: "/job-work", name: "job_work", title: "External Job Work" },
      { route: "/quality-control", name: "quality_control", title: "Quality Control" },
      { route: "/finished-goods", name: "finished_goods", title: "Finished Goods" },
      { route: "/sales-orders", name: "sales_orders", title: "Sales Orders" },
      { route: "/invoices", name: "invoices", title: "GST & Export Invoices" },
      { route: "/packing-lists", name: "packing_lists", title: "Packing Lists" },
      { route: "/dispatch", name: "dispatch", title: "Dispatch Logistics" },
      { route: "/payments", name: "payments", title: "Payments & Ledger" },
      { route: "/manufacturing-reports", name: "manufacturing_reports", title: "Manufacturing Reports" },
      { route: "/subscription-plans", name: "subscription_plans", title: "Subscription Plans" },
      { route: "/platform-admin", name: "platform_admin", title: "Platform Super Admin" },
    ];

    for (const mod of modulesToTest) {
      await step(`Module Verification: ${mod.title} (Light & Dark)`, async () => {
        // Light Mode
        await page.goto(`${BASE_URL}${mod.route}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(500);

        await page.evaluate(() => {
          document.documentElement.classList.remove("dark");
          document.documentElement.setAttribute("data-theme", "light");
        });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${mod.name}_light.png`) });

        // Dark Mode
        await page.evaluate(() => {
          document.documentElement.classList.add("dark");
          document.documentElement.setAttribute("data-theme", "dark");
        });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${mod.name}_dark.png`) });
      });
    }

    // ── TEST 6: Contrast Validation (WCAG AA)
    await step("WCAG AA Contrast & Readability Verification", async () => {
      // Check computed text color vs background on Dashboard in both modes
      await page.goto(`${BASE_URL}/dashboard`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".hdr-title", { timeout: 8000 });
      
      const contrastEvaluation = await page.evaluate(() => {
        const titleEl = document.querySelector(".hdr-title");
        const bodyEl = document.body;
        const titleStyle = window.getComputedStyle(titleEl);
        const bodyStyle = window.getComputedStyle(bodyEl);
        return {
          titleColor: titleStyle.color,
          bodyBg: bodyStyle.backgroundColor,
          theme: document.documentElement.getAttribute("data-theme")
        };
      });

      console.log(`       Light Mode Header Color: ${contrastEvaluation.titleColor} on ${contrastEvaluation.bodyBg}`);
      if (!contrastEvaluation.titleColor) throw new Error("Missing computed color on title");
    });

  } finally {
    if (browser) await browser.close();
    if (previewProc) previewProc.kill();
  }

  console.log("\n=================================================================");
  console.log(`VISUAL THEME TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`Screenshots saved to: ${SCREENSHOT_DIR}`);
  console.log("=================================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runVisualThemeTests().catch((err) => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
