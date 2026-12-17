import { chromium } from "playwright";
import { preview } from "vite";
import { unzipSync } from "fflate";
import { readFileSync, mkdirSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
import { detect, pack } from "./export.js";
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
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(server.resolvedUrls.local[0]);
  mkdirSync("test-output", { recursive: true });
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.waitForSelector(".theme-toggle");
  const version = JSON.parse(
    Buffer.from(archive["manifest.json"]).toString(),
  ).version;
  assert.equal(
    version,
    JSON.parse(readFileSync("manifest.json", "utf8")).version,
  );
  const downloads = page.locator("a[download]");
  assert.equal(await downloads.count(), 2);
  for (const link of await downloads.all()) {
    assert.equal(await link.getAttribute("href"), "./mangoa.zip?v=" + version);
    assert.ok(
      (await link.locator("xpath=ancestor::section[1]").innerText()).includes(
        version,
      ),
    );
  }
  assert.equal(await background(), "rgb(21, 21, 23)");
  await page.screenshot({ path: "test-output/dark.png" });
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  assert.equal(await background(), "rgb(255, 251, 238)");
  await page.waitForSelector(".pages img");
  const coffee = page.getByRole("link", { name: "Buy me a coffee" });
  assert.equal(
    await coffee.getAttribute("href"),
    "https://buymeacoffee.com/tharun_0509",
  );
  assert.equal(await coffee.getAttribute("target"), "_blank");
  const report = page.locator("#faq .issue-report");
  await report.locator("summary").click();
  await report.getByText("Scanning", { exact: true }).click();
  let attempts = 0;
  await page.route("https://api.web3forms.com/submit", (route) => {
    const data = route.request().postDataJSON();
    assert.match(data.subject, /Scanning/);
    assert.equal(data.message, "Missing images");
    assert.equal(data.email, "reader@example.com");
    assert.ok(data.access_key);
    return route.fulfill({ json: { success: ++attempts === 2 } });
  });
  await report.locator("textarea").fill("Missing images");
  await report.locator("input[type=email]").fill("reader@example.com");
  await report.getByText("Send report").click();
  await report.getByText(/confirm delivery/).waitFor();
  assert.equal(await report.locator("textarea").inputValue(), "Missing images");
  await report.getByText("Send report").click();
  await report.getByText(/report was submitted/).waitFor();
  await report.locator("summary").click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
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
  await page.getByText("How to install", { exact: true }).click();
  assert.equal(await page.locator(".steps li").count(), 5);
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (value) => {
      window.copied = value;
    };
  });
  await page
    .getByRole("button", { name: "Copy Chrome extensions address" })
    .click();
  assert.equal(await page.evaluate(() => window.copied), "chrome://extensions");
  const download = page.waitForEvent("download");
  await page.getByText("Download Mangoa ZIP").click();
  assert.equal((await download).suggestedFilename(), "mangoa.zip");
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
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  assert.equal(await background(), "rgb(21, 21, 23)");
  const deepLink = await browser.newPage({
    viewport: { width: 375, height: 760 },
  });
  await deepLink.goto(server.resolvedUrls.local[0] + "#report");
  await deepLink.locator("#report textarea").waitFor();
  await deepLink.evaluate(() => document.fonts.ready.then(() => true));
  assert(
    await deepLink.evaluate(() => {
      const top = document.querySelector("#report").getBoundingClientRect().top;
      return (
        top >= 0 &&
        top < 100 &&
        document.documentElement.scrollWidth <= innerWidth
      );
    }),
  );
  await deepLink.screenshot({ path: "test-output/report-mobile.png" });
  await deepLink.close();
  await page.screenshot({ path: "test-output/mobile-dark.png" });
  await page.locator("#install").screenshot({ path: "test-output/guide.png" });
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
  await page.setContent(
    Array.from(
      { length: 45 },
      (_, i) =>
        `<img alt="Page ${45 - i}" height="1200" src="data:," data-src="/${45 - i}.jpg">`,
    ).join(""),
  );
  await page.evaluate(() => scrollTo(0, 320));
  const start = Date.now();
  const links = await page.evaluate(detect, true);
  assert.deepEqual(
    links.pages.map((u) => new URL(u).pathname),
    Array.from({ length: 45 }, (_, i) => "/" + (i + 1) + ".jpg"),
  );
  assert.equal(await page.evaluate(() => scrollY), 320);
  console.log("45 links in", Date.now() - start, "ms");
  await page.setContent(
    '<main data-page-count="3"><img alt="Page 1" data-src="/1.jpg"><img alt="Page 2" data-src="/2.jpg"></main>',
  );
  await page.evaluate(() => {
    setTimeout(
      () =>
        document
          .querySelector("main")
          .insertAdjacentHTML(
            "beforeend",
            '<img alt="Page 3" data-src="/3.jpg">',
          ),
      450,
    );
  });
  assert.equal((await page.evaluate(detect, true)).pages.length, 3);
  await page.setContent(
    '<img alt="Page 1" data-src="/1.jpg"><img alt="Page 3" data-src="/3.jpg">',
  );
  assert.match((await page.evaluate(detect, true)).warning, /missing/);
  await page.setContent(`
    <div id="chapter-reader">
      <img class="mgr-page" alt="Chapter 384, page 1" src="/0.jpg">
      <img class="mgr-page" alt="Chapter 384, page 2" src="/1.jpg">
      <img class="mgr-page" alt="Mgeko credits" src="/credits.png" width="900" height="500">
    </div>
    <img src="/cover.jpg" width="400" height="600">`);
  for (const auto of [false, true]) {
    assert.deepEqual(
      (await page.evaluate(detect, auto)).pages.map(
        (url) => new URL(url).pathname,
      ),
      ["/0.jpg", "/1.jpg"],
    );
  }
  const strip = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = 3201;
    return c.toDataURL("image/jpeg");
  });
  globalThis.createImageBitmap = async () => ({
    width: 400,
    height: 3201,
    close() {},
  });
  for (const split of [true, false]) {
    const file = await pack([strip], "pdf", () => {}, split);
    const pdf = await PDFDocument.load(await file.arrayBuffer());
    assert.equal(pdf.getPageCount(), split ? 6 : 1);
    assert.equal(
      pdf.getPages().reduce((h, p) => h + p.getHeight(), 0),
      3201,
    );
  }
  console.log("Gap warning and tall image PDF tests passed");
} finally {
  await browser?.close();
  await server.close();
}
