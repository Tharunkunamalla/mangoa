import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

// Chrome serializes this function for injection, so keep its helpers inside.
export async function detect(auto = false, full = false) {
  const pages = new Map();
  const numbered = new Map();
  let expected = 0;
  const weeb = /^(www\.)?weebcentral\.com$/.test(location.hostname);
  const mangaReader = document
    .querySelector("#chapter-reader img.mgr-page[alt*=', page ' i]")
    ?.closest("#chapter-reader");
  const isStrip = (img) =>
    mangaReader.contains(img) &&
    img.matches("img.mgr-page") &&
    /, page \d+$/i.test(img.alt.trim());
  function source(img) {
    for (const key of [
      "data-src",
      "data-lazy-src",
      "data-original",
      "data-url",
      "data-cfsrc",
      "src",
      "currentSrc",
    ]) {
      const raw = (
        key === "currentSrc" ? img.currentSrc : img.getAttribute(key)
      )?.trim();
      if (!raw) continue;
      try {
        const u = new URL(raw, document.baseURI);
        if (
          /^https?:$/.test(u.protocol) &&
          !/(?:^|\/)(?:placeholder|loading|blank|spinner)\./i.test(u.pathname)
        )
          return u.href;
      } catch {}
    }
  }
  function readList() {
    for (const el of document.querySelectorAll(
      "[data-page-count], [data-total-pages], select[name='page']",
    )) {
      const total = Number(
        el.dataset.pageCount || el.dataset.totalPages || el.options?.length,
      );
      if (total > 0 && total <= 10000) expected = Math.max(expected, total);
    }
    for (const img of document.images) {
      if (mangaReader && !isStrip(img)) continue;
      const match = mangaReader
        ? img.alt.trim().match(/, page (\d+)$/i)
        : img.alt.trim().match(/^page\s*#?\s*(\d+)(?:\s*(?:of|\/)\s*(\d+))?$/i);
      const n = Number(match?.[1] || img.dataset.pageNumber);
      if (!Number.isInteger(n) || n < 1 || n > 10000) continue;
      expected = Math.max(expected, n, Number(match?.[2]) || 0);
      const src = source(img);
      if (src) numbered.set(n, src);
    }
  }
  function complete() {
    return (
      expected > 1 &&
      numbered.size === expected &&
      new Set(numbered.values()).size === expected
    );
  }
  const ordered = () =>
    Array.from(numbered)
      .sort(([a], [b]) => a - b)
      .map(([, url]) => url);
  if (auto && !full) {
    readList();
    if (weeb || complete()) {
      let stable = 0;
      for (let i = 0; i < 6; i++) {
        const before = numbered.size;
        await new Promise((resolve) => setTimeout(resolve, 100));
        readList();
        stable = before === numbered.size ? stable + 1 : 0;
        if (complete() && stable >= 3)
          return { title: document.title, pages: ordered() };
      }
    }
  }
  const root = document.scrollingElement || document.documentElement;
  let reader = root;
  if (auto) {
    const candidates = new Set(
      document.querySelectorAll('main,[role="main"],div,section,article'),
    );
    let best = 0;
    for (const el of candidates) {
      if (
        el.clientHeight < 180 ||
        el.scrollHeight <= el.clientHeight + 10 ||
        el.clientWidth < 240
      )
        continue;
      if (!/^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY))
        continue;
      const score = el.clientWidth * el.clientHeight;
      if (score > best && el.querySelector("img")) {
        reader = el;
        best = score;
      }
    }
  }
  function collect() {
    readList();
    const offset =
      reader.scrollTop -
      (reader === root ? 0 : reader.getBoundingClientRect().top);
    for (const img of document.images) {
      if (mangaReader && !isStrip(img)) continue;
      if (!reader.contains(img)) continue;
      if (img.closest("header,nav,footer,aside,[hidden]")) continue;
      const lazy = [
        "data-src",
        "data-lazy-src",
        "data-original",
        "data-url",
        "data-cfsrc",
      ]
        .map((k) => img.getAttribute(k)?.trim())
        .find(Boolean);
      const src = source(img);
      const marked =
        mangaReader ||
        lazy ||
        /^page\s*#?\s*\d+/i.test(img.alt) ||
        img.dataset.pageNumber;
      if (
        !src ||
        (!marked && Math.max(img.width, img.naturalWidth) < 250) ||
        (!marked && Math.max(img.height, img.naturalHeight) < 240)
      )
        continue;
      pages.set(src, offset + img.getBoundingClientRect().top);
    }
  }
  let warning = "";
  if (auto) {
    const start = reader.scrollTop;
    const move = (top) => reader.scrollTo({ top, behavior: "instant" });
    const deadline = Date.now() + 180000;
    const job = { stop: false };
    globalThis.mangoaScan = job;
    const url = location.href;
    try {
      move(0);
      let stable = 0,
        lastHeight = 0,
        lastCount = 0;
      while (true) {
        await new Promise((resolve) => setTimeout(resolve, 85));
        if (
          job.stop ||
          document.hidden ||
          url !== location.href ||
          Date.now() > deadline
        ) {
          warning = "Scan interrupted. The selection may be incomplete.";
          break;
        }
        collect();
        const height = reader.scrollHeight;
        const bottom = reader.scrollTop + reader.clientHeight >= height - 2;
        if (bottom && height === lastHeight && pages.size === lastCount)
          stable++;
        else stable = 0;
        lastHeight = height;
        lastCount = pages.size;
        if (stable >= (full ? 22 : 12)) break;
        if (!bottom)
          move(
            reader.scrollTop +
              Math.max(1, Math.floor(reader.clientHeight * 0.92)),
          );
      }
    } finally {
      if (url === location.href) move(start);
      delete globalThis.mangoaScan;
    }
  } else collect();
  if (expected > 1 && !complete() && !warning)
    warning =
      "Found " +
      new Set(numbered.values()).size +
      " distinct numbered images out of " +
      expected +
      ". Some may be missing. Scan again after loading.";
  return {
    title: document.title || "Chapter",
    pages:
      complete() && (!full || pages.size <= numbered.size)
        ? ordered()
        : [...pages.keys()].sort((a, b) => pages.get(a) - pages.get(b)),
    warning,
  };
}

export async function pack(pages, format, progress, splitTall = true) {
  const pdf = await PDFDocument.create(),
    files = {};
  for (const [i, url] of pages.entries()) {
    progress(i);
    try {
      const res = await fetch(url, { credentials: "omit" });
      if (!res.ok) throw Error();
      const blob = await res.blob();
      let bitmap;
      if (blob.type.startsWith("image/svg")) {
        bitmap = new Image();
        bitmap.src = url;
        await bitmap.decode();
        bitmap.close = () => {};
      } else bitmap = await createImageBitmap(blob);
      const { width, height } = bitmap;
      try {
        let data = blob,
          ext = {
            "image/png": "png",
            "image/jpeg": "jpg",
            "image/webp": "webp",
            "image/gif": "gif",
            "image/avif": "avif",
          }[blob.type];
        if (!ext || (format === "pdf" && ext !== "jpg")) {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(bitmap, 0, 0);
          data = await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.96),
          );
          ext = "jpg";
          canvas.width = 0;
        }
        const bytes = new Uint8Array(await data.arrayBuffer());
        if (format === "zip")
          files[String(i + 1).padStart(3, "0") + "." + ext] = bytes;
        else {
          const jpg = await pdf.embedJpg(bytes);
          // PDF page bounds clip the same embedded image without re-encoding slices.
          const parts =
            splitTall && height > 2 * width
              ? Math.ceil(height / (width * 1.6))
              : 1;
          const scale = Math.min(1, 14400 / Math.max(width, height / parts));
          for (let part = 0; part < parts; part++) {
            const top = Math.floor((height * part) / parts);
            const end = Math.floor((height * (part + 1)) / parts);
            const page = pdf.addPage([width * scale, (end - top) * scale]);
            page.drawImage(jpg, {
              x: 0,
              y: (end - height) * scale,
              width: width * scale,
              height: height * scale,
            });
          }
        }
      } finally {
        bitmap.close();
      }
    } catch {
      throw Error(
        "Cannot read selected page " +
          (i + 1) +
          ". Reload the reader or deselect that page and retry.",
      );
    }
  }
  return new Blob(
    [format === "pdf" ? await pdf.save() : zipSync(files, { level: 0 })],
    { type: "application/" + format },
  );
}
