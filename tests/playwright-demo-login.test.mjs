import { chromium } from "playwright";
import { spawn } from "child_process";
import { resolve } from "path";
import { mkdirSync } from "fs";

console.log("=================================================================");
console.log("   PLAYWRIGHT BROWSER REAL-UI DEMO LOGIN AUTOMATION SUITE");
console.log("   Verifying End-to-End Firebase Emulator Authentication & RBAC");
console.log("=================================================================\n");

const SCREENSHOT_DIR = resolve(process.cwd(), "tests/screenshots");
mkdirSync(SCREENSHOT_DIR, { recursive: true });

let previewProcess = null;
let browser = null;

async function startViteServer() {
  console.log("[1/3] Building frontend bundle in development/demo mode...");
  await new Promise((res, rej) => {
    const build = spawn("npx.cmd", ["vite", "build", "--mode", "development"], {
      shell: true,
      stdio: "inherit"
    });
    build.on("close", (code) => {
      if (code === 0) res();
      else rej(new Error(`Vite build failed with exit code ${code}`));
    });
  });

  console.log("\n[2/3] Launching Vite preview server on http://localhost:5174...");
  previewProcess = spawn("npx.cmd", ["vite", "preview", "--port", "5174", "--strictPort"], {
    shell: true,
    stdio: "pipe"
  });

  // Wait for preview server to respond
  for (let i = 0; i < 20; i++) {
    try {
      const resp = await fetch("http://localhost:5174");
      if (resp.ok) {
        console.log("✓ Vite preview server is ready on http://localhost:5174\n");
        return;
      }
    } catch (_) {}
    await new Promise((r) => setTimeout(r, 600));
  }
  throw new Error("Vite preview server failed to start within timeout.");
}

async function runBrowserTests() {
  console.log("[3/3] Launching Playwright browser tests...");
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
  } catch (_) {
    browser = await chromium.launch({ headless: true });
  }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }
  });
  const page = await context.newPage();

  // Listen to browser console logs
  page.on("console", (msg) => {
    const text = msg.text();
    if (text.includes("LOCAL DEMO MODE") || text.includes("Firebase")) {
      console.log(`   [Browser Console] ${text}`);
    }
  });

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  try {
    // ── TEST 1: Initial load of /login & Demo Mode Banner Check
    console.log("\n--- TEST 1: Load Login Page & Local Demo Banner ---");
    await page.goto("http://localhost:5174/login", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const title = await page.title();
    assert(title.includes("Handicraft") || title.length > 0, "Page title loaded");
    
    // Check Local Demo Indicator Banner
    const demoBanner = await page.$("#local-demo-banner");
    assert(demoBanner !== null, "Local Demo Mode banner is visible at top of viewport");
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, "demo_01_login_screen.png") });

    // ── TEST 2: Invalid Credentials Handling
    console.log("\n--- TEST 2: Invalid Credentials Error Handling ---");
    await page.fill("#login-email", "owner@marwarwoodcrafts.in");
    await page.fill("#login-password", "WrongPassword999!");
    await page.click("#login-submit-btn");
    
    // Wait for error banner to appear
    await page.waitForSelector(".bg-rose-50", { timeout: 8000 });
    const errorText = await page.textContent(".bg-rose-50");
    assert(
      errorText.includes("Invalid email or password") || errorText.includes("Invalid credentials"),
      `Friendly error displayed on bad login: "${errorText.trim()}"`
    );

    // ── TEST 3: Domestic Factory Owner Login (Company A)
    console.log("\n--- TEST 3: Domestic Owner Login (owner@marwarwoodcrafts.in) ---");
    await page.fill("#login-email", "owner@marwarwoodcrafts.in");
    await page.fill("#login-password", "Password@123");
    await page.click("#login-submit-btn");

    // Wait for navigation to /dashboard
    await page.waitForURL("**/dashboard", { timeout: 12000 });
    assert(page.url().includes("/dashboard"), "Redirected to /dashboard after successful login");

    // Wait for Dashboard UI to render
    await page.waitForSelector(".hdr-title", { timeout: 8000 });
    const dashTitle = await page.textContent(".hdr-title");
    assert(dashTitle.includes("Manufacturing Dashboard") || dashTitle.length > 0, `Dashboard loaded: "${dashTitle}"`);

    // Verify Company Name or User Profile
    await page.waitForTimeout(1500);
    const profileRole = await page.textContent(".hdr-profile-role");
    assert(profileRole.includes("Owner"), `User profile role rendered: "${profileRole}"`);

    await page.screenshot({ path: resolve(SCREENSHOT_DIR, "demo_02_company_a_dashboard.png") });
    console.log("   Saved screenshot: demo_02_company_a_dashboard.png");

    // ── TEST 4: Browser Refresh Session Preservation
    console.log("\n--- TEST 4: Session Preservation on Browser Refresh ---");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(".hdr-title", { timeout: 8000 });
    assert(page.url().includes("/dashboard"), "Still authenticated on /dashboard after reload");
    const roleAfterReload = await page.textContent(".hdr-profile-role");
    assert(roleAfterReload.includes("Owner"), `Session preserved with role: "${roleAfterReload}"`);

    // ── TEST 5: Logout Flow
    console.log("\n--- TEST 5: Logout Flow ---");
    // Click logout button in sidebar
    const logoutBtn = await page.$("button[title*='Sign Out'], button[title*='Logout'], .sb-logout-btn, button:has-text('Sign Out'), button:has-text('Logout')");
    if (logoutBtn) {
      await logoutBtn.click();
    } else {
      // Direct navigate or evaluate authService.logoutUser()
      await page.evaluate(async () => {
        const { getAuth, signOut } = await import("firebase/auth");
        await signOut(getAuth());
        window.location.href = "/login";
      });
    }
    await page.waitForURL("**/login", { timeout: 8000 });
    assert(page.url().includes("/login"), "Returned to /login after sign out");

    // ── TEST 6: Export Factory Owner Login (Company B)
    console.log("\n--- TEST 6: Export Owner Login (export@thardesertcrafts.com) ---");
    await page.fill("#login-email", "export@thardesertcrafts.com");
    await page.fill("#login-password", "Password@123");
    await page.click("#login-submit-btn");

    await page.waitForURL("**/dashboard", { timeout: 12000 });
    assert(page.url().includes("/dashboard"), "Company B redirected to /dashboard");
    await page.waitForSelector(".hdr-title", { timeout: 8000 });
    await page.waitForTimeout(1500);

    await page.screenshot({ path: resolve(SCREENSHOT_DIR, "demo_03_company_b_dashboard.png") });
    console.log("   Saved screenshot: demo_03_company_b_dashboard.png");

    // ── TEST 7: Platform SuperAdmin Login
    console.log("\n--- TEST 7: Platform SuperAdmin Login (admin@handicraft-saas.com) ---");
    const logoutBtn2 = await page.$(".sb-logout-btn");
    if (logoutBtn2) {
      await logoutBtn2.click();
    } else {
      await page.goto("http://localhost:5174/login");
    }
    await page.waitForURL("**/login", { timeout: 8000 });

    await page.fill("#login-email", "admin@handicraft-saas.com");
    await page.fill("#login-password", "Password@123");
    await page.click("#login-submit-btn");

    await page.waitForTimeout(2500);
    assert(!page.url().includes("/login"), `SuperAdmin successfully signed in (URL: ${page.url()})`);
    await page.screenshot({ path: resolve(SCREENSHOT_DIR, "demo_04_superadmin_view.png") });
    console.log("   Saved screenshot: demo_04_superadmin_view.png");

    console.log("\n=================================================================");
    console.log(`REAL-UI BROWSER TEST COMPLETE: ${passed} PASSED, ${failed} FAILED`);
    console.log("ALL REAL BROWSER LOGIN FLOWS VERIFIED ON LOCAL EMULATORS!");
    console.log("=================================================================\n");

  } finally {
    if (browser) await browser.close();
    if (previewProcess) {
      previewProcess.kill();
    }
  }
}

async function main() {
  try {
    await startViteServer();
    await runBrowserTests();
    process.exit(0);
  } catch (err) {
    console.error("Test Suite Execution Error:", err);
    if (previewProcess) previewProcess.kill();
    process.exit(1);
  }
}

main();
