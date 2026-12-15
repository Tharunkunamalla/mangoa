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
    await page
      .getByRole("button", { name: "Scan", exact: true })
      .waitFor({ timeout: 3000 });
    assert(await page.locator(".reader").isVisible());
    const reader = await ctx.newPage();
    await ctx.route("https://reader.test/*.png", (route) =>
      route.fulfill({ path: "icon.png" }),
    );
    await reader.route("https://reader.test/chapter", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><title>Test Chapter</title>
        <main style="overflow:auto;height:400px">
        ${[1, 2, 3, 4, 5].map((n) => '<img style="display:block;width:360px;height:600px" data-page="' + n + '">').join("")}
        </main>
        <script>
        const box=document.querySelector("main")
        box.scrollTop=120
        const observer=new IntersectionObserver(entries=>{
          for(const entry of entries)if(entry.isIntersecting){
            const img=entry.target
            setTimeout(()=>img.src="/"+img.dataset.page+".png",120)
            observer.unobserve(img)
          }
        },{root:box})
        for(const img of document.images)observer.observe(img)
        </script>`,
      }),
    );
    await reader.goto("https://reader.test/chapter");
    await reader.bringToFront();
    await page.evaluate(() => document.querySelector("header button").click());
    const granted = await worker.evaluate(
      () => !!chrome.runtime.getManifest().host_permissions,
    );
    if (granted) {
      await page.waitForSelector(".pages img", { timeout: 10000 });
      assert.deepEqual(
        await page
          .locator(".pages img")
          .evaluateAll((images) => images.map((i) => new URL(i.src).pathname)),
        [1, 2, 3, 4, 5].map((n) => "/" + n + ".png"),
      );
      assert.equal(
        await reader.locator("main").evaluate((el) => el.scrollTop),
        120,
      );
      await reader.evaluate(() => {
        const box = document.querySelector("main");
        box.style.height = "auto";
        window.scrollTo(0, 220);
        window.reachedEnd = false;
        window.addEventListener("scroll", () => {
          if (
            scrollY + innerHeight >=
            document.documentElement.scrollHeight - 2
          )
            window.reachedEnd = true;
        });
      });
      const rescan = () =>
        page.evaluate(() => document.querySelector("header button").click());
      await rescan();
      await page.getByText("Stop", { exact: true }).waitFor({ timeout: 3000 });
      await page.waitForSelector(".pages img", { timeout: 10000 });
      assert.deepEqual(
        await reader.evaluate(() => [window.reachedEnd, scrollY]),
        [true, 220],
      );
      await rescan();
      await reader.waitForFunction(() => scrollY === 0, null, {
        timeout: 3000,
      });
      await page.evaluate(() =>
        document.querySelector("header button").click(),
      );
      await page.getByText(/Scan interrupted/).waitFor({ timeout: 4000 });
      assert.equal(await reader.evaluate(() => scrollY), 220);
      console.log("Window scroll and Stop passed");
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
    console.log(
      granted
        ? "Detected five lazy pages and restored scroll"
        : "Offered site access",
    );
  } finally {
    await ctx.close();
  }
}
