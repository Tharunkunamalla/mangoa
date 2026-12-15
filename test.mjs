import { chromium } from "playwright";
import { preview } from "vite";
import { unzipSync } from "fflate";
import { readFileSync, mkdirSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
import { detect } from "./export.js";
const archive = unzipSync(readFileSync("docs/mangoa.zip"));
for (const f of [
  "manifest.json",
  "worker.js",
  "docs/index.html",
  "docs/panel.html",
  "icon.png",
])
  assert(archive[f]);
const server = await preview({
  build: { outDir: "docs" },
  preview: { host: "127.0.0.1" },
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  page.setDefaultTimeout(6500);
  page.on("pageerror", console.error);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".pages img");
  const coffee = page.getByRole("link", { name: "Buy me a coffee" });
  assert.equal(
    await coffee.getAttribute("href"),
    "https://buymeacoffee.com/tharun_0509",
  );
  assert.equal(await coffee.getAttribute("target"), "_blank");
  mkdirSync("test-output", { recursive: true });
  await page.screenshot({ path: "test-output/site.png" });
  await page.locator(".comic").scrollIntoViewIfNeeded();
  await page.waitForSelector(".comic figure:last-child.revealed");
  await page.evaluate(async () => {
    await Promise.all(
      [...document.querySelectorAll(".comic img")].map((img) => img.decode()),
    );
    await Promise.all(document.getAnimations().map((a) => a.finished));
  });
  await page.locator(".comic").screenshot({ path: "test-output/comic.png" });
  async function save(type) {
    const pending = page.waitForEvent("download");
    await page.getByText("Download " + type, { exact: true }).click();
    return readFileSync(await (await pending).path());
  }
  assert.equal((await PDFDocument.load(await save("PDF"))).getPageCount(), 3);
  await page.locator(".pages button").nth(1).click();
  await page.getByRole("button", { name: "ZIP images" }).click();
  assert.deepEqual(Object.keys(unzipSync(await save("ZIP"))), [
    "001.jpg",
    "002.jpg",
  ]);
  await page.setViewportSize({ width: 375, height: 760 });
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= 375),
  );
  await page.setContent(
    '<img width="450" height="800" src="a.png"><img data-src="b.png"><img data-src="a.png"><img src="tiny.png">',
  );
  assert.deepEqual(
    (await page.evaluate(detect)).pages.map((u) => new URL(u).pathname),
    ["/a.png", "/b.png"],
  );
  console.log("Passed packaging, PDF, ZIP, mobile width and reader detection");
} finally {
  await browser?.close();
  await server.close();
}
