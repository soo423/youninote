import { createServer } from "node:http";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { extname } from "node:path";
import worker from "./_worker.js";

const root = new URL("./", import.meta.url);
const copy = new URL("data/local-jp.js", root);
const prefix = "window.YOUNI_LOCAL_JP = ";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff": "font/woff", ".woff2": "font/woff2" };
const assets = new Set(["index.html", "styles.css", "app.js", "i18n.js", "pagination.js", "data/local-jp.js", "data/local-links.js"]);

async function saveCopy(data) {
  await mkdir(new URL("data/", root), { recursive: true });
  const temp = new URL("data/local-jp." + process.pid + ".tmp", root);
  await writeFile(temp, prefix + JSON.stringify(data) + ";\n");
  await rename(temp, copy);
}

// Import the previous JP-only build once, without executing backup scripts.
async function importPrevious() {
  try {
    await readFile(copy);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const file = new URL(".local/previous/dist/data/songs.js", root);
    const raw = await readFile(file, "utf8").catch(() => "");
    if (!raw) return;
    const rows = JSON.parse(raw.slice(raw.indexOf("=") + 1).trim().replace(/;$/, ""));
    const songs = [...new Map(rows.map(song => [song.id, song])).values()].map(
      ({ id, title, artist, genre, reading, image, we, added, version, bpm, charts }) =>
        ({ id, title, artist, genre, reading, image, we, added, version, bpm, charts })
    );
    await saveCopy({ region: "JP", localCopy: true, songs });
  }
}

let current, expires = 0, loading;
async function refresh() {
  const response = await worker.fetch(new Request("http://localhost/api/catalog"));
  if (!response.ok) return response;
  const data = await response.json();
  if (!data.partial) {
    current = data;
    expires = Date.now() + 1800000;
    await saveCopy({ ...data, localCopy: true, saved: new Date().toISOString().slice(0, 10) })
      .catch(error => console.warn("Local copy:", error.message));
  }
  return Response.json(data);
}

await importPrevious();
const port = Number(process.env.PORT || 8788);
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host)) return res.writeHead(403).end();
  if (req.method !== "GET") return res.writeHead(405).end();
  try {
    const path = req.url.split("?")[0].slice(1) || "index.html";
    if (path === "api/catalog") {
      res.setHeader("Content-Type", "application/json");
      if (current && Date.now() < expires) return res.end(JSON.stringify(current));
      loading ??= refresh().finally(() => { loading = null; });
      const response = (await loading).clone();
      return res.writeHead(response.status).end(await response.text());
    }
    if (!assets.has(path) && !/^fonts\/[\w-]+\.woff2?$/.test(path)) return res.writeHead(404).end();
    const content = await readFile(new URL(path, root));
    res.setHeader("Content-Type", types[extname(path)]);
    res.end(content);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
  }
});
server.listen(port, "127.0.0.1", () => console.log("YOUNINOTE http://127.0.0.1:" + port));
