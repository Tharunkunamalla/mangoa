import { build } from "vite";
import { zipSync } from "fflate";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
await build({ base: "./", build: { outDir: "docs" } });
writeFileSync("docs/panel.html", readFileSync("docs/index.html"));
const entries = {};
for (const path of readdirSync("docs", {
  recursive: true,
  withFileTypes: true,
})) {
  if (path.isFile()) {
    const name = (path.parentPath + "/" + path.name)
      .replaceAll("\\", "/")
      .replace(/^docs\//, "");
    entries["docs/" + name] = readFileSync("docs/" + name);
  }
}
for (const file of ["manifest.json", "worker.js", "icon.png"])
  entries[file] = readFileSync(file);
writeFileSync("docs/mangoa.zip", zipSync(entries));
writeFileSync("docs/.nojekyll", "");
