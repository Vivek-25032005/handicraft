import { chromium } from "playwright";
import { spawn } from "child_process";

async function testPWA() {
  const PORT = 5176;
  const BASE_URL = `http://localhost:${PORT}`;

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
  const context = await browser.newContext();
  const page = await context.newPage();

  const logs = [];
  page.on("console", (msg) => logs.push(msg.text()));

  console.log("Checking manifest.json...");
  const manifestRes = await page.goto(`${BASE_URL}/manifest.json`);
  if (manifestRes.status() !== 200) throw new Error(`manifest.json returned status ${manifestRes.status()}`);
  const manifestJson = await manifestRes.json();
  console.log("✓ Manifest loaded:", manifestJson.name, "| display:", manifestJson.display);

  console.log("Checking sw.js...");
  const swRes = await page.goto(`${BASE_URL}/sw.js`);
  if (swRes.status() !== 200) throw new Error(`sw.js returned status ${swRes.status()}`);
  console.log("✓ Service Worker sw.js accessible (HTTP 200)");

  console.log("Loading Home Page...");
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  // Check SW registration in browser
  const isSWRegistered = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.length > 0;
  });
  console.log("✓ ServiceWorker active in browser:", isSWRegistered);

  // Verify NO home screen install button was added (per strict user instruction)
  const homeInstallBtn = await page.$("button:has-text('Install'), button:has-text('Download App'), #install-pwa-btn");
  if (homeInstallBtn !== null) {
    throw new Error("FAIL: A custom install button was found on the home screen! User requested NO button on home screen.");
  }
  console.log("✓ Verified: Zero custom install buttons on screen (Browser omnibox only).");

  await browser.close();
  try { previewProc.kill(); } catch (e) {}
  console.log("PWA Verification Successfully Completed!");
}

testPWA().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
