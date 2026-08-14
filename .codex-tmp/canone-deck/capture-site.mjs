import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
});

const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
});

await page.goto("http://127.0.0.1:3000", { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: "landing-hero.png", fullPage: false });
await page.screenshot({ path: "landing-full.png", fullPage: true });

await page.locator("#blueprint").scrollIntoViewIfNeeded();
await page.waitForTimeout(700);
await page.screenshot({ path: "landing-platform.png", fullPage: false });

await browser.close();
