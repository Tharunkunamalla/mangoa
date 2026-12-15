import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

export function detect() {
  const pages = new Set();
  for (const img of document.images) {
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
      if (["http:", "https:"].includes(url.protocol)) pages.add(url.href);
    } catch {}
  }
  return { title: document.title || "Chapter", pages: [...pages] };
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
