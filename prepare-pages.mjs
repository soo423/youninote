// Run locally with Node 20+ from the project root. Never publish the repository root.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname } from "node:path";
import { strict as assert } from "node:assert";

const read = file => readFileSync(file, "utf8");
const index = read("index.html");
const catalog = name => {
  const raw = read("data/" + name + ".js");
  return JSON.parse(raw.slice(raw.indexOf("=") + 1).trim().replace(/;$/, ""));
};
const current = catalog("songs");
const { jp, links } = catalog("removed");
const videos = catalog("chart-links");
assert(current.length && jp.length, "Missing local catalog");
const ids = new Set(jp.map(s => s.id));
assert.equal(ids.size, jp.length);
const active = new Map();
for (const song of current) {
  if (ids.has(song.id)) continue;
  const prev = active.get(song.id);
  if (prev) {
    assert(prev.title === song.title && prev.we === song.we && JSON.stringify(prev.charts) === JSON.stringify(song.charts), song.id);
  } else active.set(song.id, song);
}
const stats = { active: active.size, removed: jp.length, charts: 0, missingTotals: 0, inconsistent: 0, weWithoutChart: 0 };
for (const song of [...active.values(), ...jp]) {
  assert(song.id && song.title && song.charts && (song.we || song.charts.mas), song.id);
  const link = links[song.archiveId] || videos[song.id];
  if (song.we && !song.charts.we) stats.weWithoutChart++;
  else assert(link?.viewer.includes(song.we ? "we" : "mst"), song.id);
  if (link) {
    assert(/^\d+$/.test(link.id), song.id);
    for (const video of Object.values(link.videos)) assert(/^[\w-]{11}$/.test(video), song.id);
  }
  for (const [diff, chart] of Object.entries(song.charts)) {
    stats.charts++;
    assert(diff === "we" || chart.level, song.id);
    if (!Number(chart.notes)) stats.missingTotals++;
    else if (["tap","hold","slide","air","flick"].reduce((sum,k) => sum + (Number(chart[k]) || 0), 0) !== Number(chart.notes)) stats.inconsistent++;
  }
}
console.table(stats);
const files = ["index.html", "styles.css", "i18n.js", "pagination.js", "app.js", "_headers",
  "data/songs.js", "data/removed.js", "data/chart-links.js", "THIRD_PARTY_NOTICES.md",
  "licenses/Lucian-449-MIT.txt", "fonts/Hind-LICENSE.txt", "fonts/Pretendard-LICENSE.txt", "fonts/Kazesawa-LICENSE.txt"];
for (const [, font] of read("styles.css").matchAll(/url\(["']?(fonts\/[\w-]+\.woff2?)/g)) files.push(font);
for (const [, file] of index.matchAll(/(?:src|href)="([^"#]+)"/g)) assert(files.includes(file), file);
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
  if (file === "data/removed.js") {
    const used = Object.fromEntries(jp.filter(s => s.archiveId).map(s => [s.archiveId, links[s.archiveId]]));
    writeFileSync(target, "window.CHUNI_REMOVED = " + JSON.stringify({ jp, links: used }) + ";\n");
  } else if (file === "data/chart-links.js") {
    const used = Object.fromEntries(Object.entries(videos).filter(([id]) => active.has(id)));
    writeFileSync(target, "window.CHUNI_LINKS = " + JSON.stringify(used) + ";\n");
  } else if (file === "data/songs.js") {
    writeFileSync(target, "window.CHUNI_SONGS = " + JSON.stringify(current.filter(s => !ids.has(s.id))) + ";\n");
  } else copyFileSync(file, target);
}
console.log(files.length, "files ready in dist/");
