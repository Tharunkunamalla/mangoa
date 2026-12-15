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
for (const path of [zip, process.cwd()]) {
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
    await page.getByRole("button", { name: "Scan" }).waitFor({ timeout: 3000 });
    assert(await page.locator(".reader").isVisible());
  } finally {
    await ctx.close();
  }
}
