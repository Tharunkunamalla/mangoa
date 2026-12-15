import { chromium } from "playwright";
import { resolve } from "node:path";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { unzipSync } from "fflate";
import { dirname } from "node:path";
import assert from "node:assert/strict";
mkdirSync("test-output", { recursive: true });
const zip = resolve(mkdtempSync("test-output/unpacked-"));
for (const [name, data] of Object.entries(
  unzipSync(readFileSync("docs/mangoa.zip")),
)) {
  const target = resolve(zip, name);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, data);
}
for (const path of [process.cwd(), zip, zip]) {
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
  });
  try {
    const worker =
      ctx.serviceWorkers()[0] ||
      (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
    const url = await worker.evaluate(() =>
      chrome.runtime.getURL(
        chrome.runtime.getManifest().side_panel.default_path,
      ),
    );
    const page = await ctx.newPage();
    page.on("console", (msg) => console.log(msg.text().slice(0, 240)));
    page.on("pageerror", console.error);
    await page.goto(url);
    console.log(path, url);
    await page.getByRole("button", { name: "Scan", exact: true }).waitFor({ timeout: 3000 });
    assert(await page.locator(".reader").isVisible());
    const reader = await ctx.newPage();
    await reader.route("https://reader.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<title>Test Chapter</title><img data-src="/1.jpg"><img data-src="/2.jpg">',
      }),
    );
    await reader.goto("https://reader.test/chapter");
    await reader.bringToFront();
    await page.evaluate(() => document.querySelector("header button").click());
    const granted = await worker.evaluate(
      () => !!chrome.runtime.getManifest().host_permissions,
    );
    if (granted) {
      await page.waitForSelector(".pages img", { timeout: 4000 });
      assert.equal(await page.locator(".pages img").count(), 2);
    } else {
      await page.waitForSelector("form input", { timeout: 4000 });
      if (path === zip) {
        // Simulate an accepted permission only in the temporary test copy.
        const file = resolve(zip, "manifest.json");
        const manifest = JSON.parse(readFileSync(file));
        manifest.host_permissions = ["https://reader.test/*"];
        writeFileSync(file, JSON.stringify(manifest));
      }
    }
    console.log(granted ? "Detected both pages" : "Offered site access");
  } finally {
    await ctx.close();
  }
}

