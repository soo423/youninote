// Run locally with Node 22+ from the project root. Never publish the repository root.
import { readFileSync, mkdirSync, readdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname } from "node:path";
import { strict as assert } from "node:assert";

const read = file => readFileSync(file, "utf8");
const index = read("index.html");
const files = ["index.html", "styles.css", "i18n.js", "pagination.js", "app.js", "_headers",
  // Pages uses _worker.js directly. Workers loads it via main, outside static assets.
  "_worker.js", ".assetsignore", "THIRD_PARTY_NOTICES.md",
  "licenses/Lucian-449-MIT.txt", "fonts/Hind-LICENSE.txt", "fonts/Pretendard-LICENSE.txt", "fonts/Kazesawa-LICENSE.txt"];
for (const [, font] of read("styles.css").matchAll(/url\(["']?(fonts\/[\w-]+\.woff2?)/g)) files.push(font);
for (const [, file] of index.matchAll(/(?:src|href)="([^"#]+)"/g)) assert(files.includes(file) || ["https://docs.chunisupport.net/api/", "https://chunithm.sega.jp/music/"].includes(file), file);
for (const file of files) assert(existsSync(file), file);
if (existsSync("dist")) {
  for (const file of readdirSync("dist", { recursive: true, withFileTypes: true })) {
    const path = (file.parentPath + "/" + file.name).replaceAll("\\", "/").replace(/^dist\//, "");
    assert(!file.isSymbolicLink() && (file.isDirectory() ? files.some(f => f.startsWith(path + "/")) : files.includes(path)), "Unexpected output: " + path);
  }
}
for (const file of files) {
  const target = "dist/" + file;
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(file, target);
}
console.log(files.length, "files ready in dist/");
