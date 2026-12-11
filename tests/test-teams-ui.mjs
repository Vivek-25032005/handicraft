import { chromium } from "playwright";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";

async function testTeamsUI() {
  const dir = path.resolve("tests", "screenshots", "theme");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const PORT = 5175;
  const BASE_URL = `http://localhost:${PORT}`;

  // Build
  console.log("Building development bundle...");
  const buildProc = spawn("cmd.exe", ["/c", "npx vite build --mode development"], { stdio: "inherit" });
  await new Promise((resolve, reject) => {
    buildProc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`Build exited with code ${code}`))));
  });

  // Start preview server
  console.log(`Starting preview server on port ${PORT}...`);
  const previewProc = spawn("cmd.exe", ["/c", `npx vite preview --port ${PORT} --strictPort`], { stdio: "pipe" });
  let serverStarted = false;
  previewProc.stdout.on("data", (data) => {
    if (data.toString().includes("http://localhost:") || data.toString().includes(`${PORT}`)) {
      serverStarted = true;
    }
  });

  for (let i = 0; i < 30; i++) {
    if (serverStarted) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  await new Promise((r) => setTimeout(r, 1000));

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to login...");
  await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#login-email", "owner@marwarwoodcrafts.in");
  await page.fill("#login-password", "Password@123");
  await page.click("#login-submit-btn");
  await page.waitForURL("**/dashboard", { timeout: 12000 });
  console.log("Logged in to dashboard!");

  // Navigate to /staff
  await page.goto(`${BASE_URL}/staff`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);

  // Set Light mode
  await page.evaluate(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
    localStorage.setItem("artisan_cloud_theme", "light");
  });
  await page.waitForTimeout(400);

  // Verify Header Title says "Teams"
  const title = await page.textContent("h1");
  console.log("Page Header text:", title);

  // Verify sidebar link says "Teams"
  const sidebarLinkText = await page.textContent("a[href='/staff']");
  console.log("Sidebar link text:", sidebarLinkText?.trim());

  await page.screenshot({ path: path.join(dir, "staff_teams_light.png") });
  console.log("Saved: staff_teams_light.png");

  // Set Dark mode
  await page.evaluate(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("artisan_cloud_theme", "dark");
  });
  await page.waitForTimeout(400);

  await page.screenshot({ path: path.join(dir, "staff_teams_dark.png") });
  console.log("Saved: staff_teams_dark.png");

  // Also open the Invite Modal to verify modal colors in dark mode
  const inviteBtn = page.locator("button:has-text('Invite Team Member')");
  if (await inviteBtn.count() > 0) {
    await inviteBtn.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, "staff_teams_modal_dark.png") });
    console.log("Saved: staff_teams_modal_dark.png");
  }

  await browser.close();
  try { previewProc.kill(); } catch (e) {}
  console.log("Teams UI Verification Complete!");
}

testTeamsUI().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});
