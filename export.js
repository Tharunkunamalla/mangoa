import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

// Chrome serializes this function for injection, so keep its helpers inside.
export async function detect(auto = false) {
  const pages = new Map();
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
    const offset =
      reader.scrollTop -
      (reader === root ? 0 : reader.getBoundingClientRect().top);
    for (const img of document.images) {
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
      const src = lazy || img.currentSrc || img.getAttribute("src");
      if (
        !src ||
        (!lazy && Math.max(img.width, img.naturalWidth) < 250) ||
        (!lazy && Math.max(img.height, img.naturalHeight) < 240)
      )
        continue;
      try {
        const url = new URL(src, document.baseURI);
        if (["http:", "https:"].includes(url.protocol))
          pages.set(url.href, offset + img.getBoundingClientRect().top);
      } catch {}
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
        await new Promise((resolve) => setTimeout(resolve, 230));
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
        if (stable >= 6) break;
        if (!bottom)
          move(
            reader.scrollTop +
              Math.max(1, Math.floor(reader.clientHeight * 0.78)),
          );
      }
    } finally {
      if (url === location.href) move(start);
      delete globalThis.mangoaScan;
    }
  } else collect();
  return {
    title: document.title || "Chapter",
    pages: [...pages.keys()].sort((a, b) => pages.get(a) - pages.get(b)),
    warning,
  };
}

export async function pack(pages, format, progress) {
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
          const scale = Math.min(1, 14400 / Math.max(width, height));
          const page = pdf.addPage([width * scale, height * scale]);
          page.drawImage(jpg, page.getSize());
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
