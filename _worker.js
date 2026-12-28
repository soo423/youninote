const JP = "https://chunithm.sega.jp/storage/json/music.json";
const SUPPORT = "https://static.chunisupport.net/v1/";
const difficulties = { bas: "BASIC", adv: "ADVANCED", exp: "EXPERT", mas: "MASTER", ult: "ULTIMA" };

// Japanese release boundaries, newest first. Never use international release dates.
const versions = [
  ["20261210", "Mate PLUS"], ["20260702", "Mate"], ["20251211", "X-VERSE-X"],
  ["20250716", "X-VERSE"], ["20241212", "VERSE"], ["20240620", "LUMINOUS+"],
  ["20231214", "LUMINOUS"], ["20230511", "SUN+"], ["20221013", "SUN"],
  ["20220414", "NEW+"], ["20211104", "NEW"], ["20210513", "PARADISE×"],
  ["20210121", "PARADISE"], ["20200716", "CRYSTAL+"], ["20191024", "CRYSTAL"],
  ["20190411", "AMAZON+"], ["20181025", "AMAZON"], ["20180308", "STAR+"],
  ["20170824", "STAR"], ["20170209", "AIR+"], ["20160825", "AIR"],
  ["20160204", "PLUS"], ["20150716", "無印"]
];

async function readJSON(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Upstream HTTP " + response.status);
  return response.json();
}

async function notesIndex(name) {
  try {
    const { songs } = await readJSON(SUPPORT + name + ".json");
    const index = new Map();
    for (const song of songs) {
      if (song?.charts && /^\d+$/.test(song.official_idx)) index.set(String(song.official_idx), song);
    }
    return index;
  } catch (error) {
    console.warn(name, error.message);
    return new Map();
  }
}

function noteCount(chart) {
  return Number.isSafeInteger(chart?.notes) && chart.notes > 0 ? chart.notes : null;
}

async function readLinks(store) {
  try {
    return await store?.get("links", "json");
  } catch (error) {
    console.warn("Chart links unavailable", error.message);
  }
}

const archiveFiles = [...Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")), "_we", "_update"];
const normalize = value => String(value ?? "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();

async function archiveIndex() {
  // Bound the total delay even when several archive requests stall.
  const signal = AbortSignal.timeout(4500);
  const lists = await Promise.all(archiveFiles.map(async suffix => {
    try {
      const response = await fetch("https://sdvx.in/chunithm/_/json/songs" + suffix + ".json", {
        signal, redirect: "manual", cf: { cacheTtlByStatus: { "200-299": 21600 }, cacheEverything: true }
      });
      if (response.ok) {
        const list = await response.json();
        if (Array.isArray(list)) return list;
      }
    } catch { /* The catalog also works without the archive. */ }
    return [];
  }));
  const index = new Map();
  for (const list of lists) for (const row of list) {
    if (!row?.title || !row.levels) continue;
    const we = typeof row.levels === "string";
    if (!(we ? /^(?!000$)\d{3}$/ : /^\d{5}$/).test(row.id)) continue;
    const key = normalize(row.title) + "|" + (we ? normalize(row.levels.replace(/^_+/, "")) : "");
    if (!index.has(key)) index.set(key, []);
    const rows = index.get(key);
    const existing = rows.findIndex(other => other.id === row.id);
    if (existing < 0) rows.push(row);
    else rows[existing] = row;
  }
  return index;
}

function matchArchive(index, song, duplicate) {
  const key = normalize(song.title) + "|" + normalize(song.we.replace("★", ""));
  let matches = index.get(key);
  if (!matches) return;
  if (duplicate || matches.length > 1) {
    matches = matches.filter(row => song.artist && normalize(row.artist) === normalize(song.artist));
  }
  if (matches.length !== 1) return;
  const [row] = matches;
  const entry = { id: String(row.id), viewer: [], videos: {} };
  for (const chart of Object.keys(song.charts)) {
    const diff = ({ bas: "bsc", mas: "mst" })[chart] || chart;
    const level = song.we ? row.levels : row.levels[diff];
    if (level && !String(level).startsWith("_")) entry.viewer.push(diff);
    const video = ["1", "2", ""].map(suffix => row.youtube?.[diff + suffix])
      .find(id => typeof id === "string" && /^[\w-]{11}$/.test(id));
    if (video) entry.videos[diff] = video;
  }
  return entry;
}

async function catalog(store) {
  const [jp, regular, world, links, archive] = await Promise.all([
    readJSON(JP), notesIndex("songs"), notesIndex("worldsend-songs"), readLinks(store), archiveIndex()
  ]);
  const songs = new Map();
  let partial = false;
  for (const row of jp) {
    const id = String(row?.id);
    if (!/^\d+$/.test(id) || typeof row.title !== "string" || !row.title || songs.has(id)) continue;
    const we = row.we_kanji ? [row.we_kanji, row.we_star && "★" + row.we_star].filter(Boolean).join(" ") : "";
    const source = (we ? world : regular).get(id);
    const charts = {};
    if (we) {
      charts.we = { notes: noteCount(source?.charts.WORLDSEND) };
    } else {
      for (const [key, name] of Object.entries(difficulties)) {
        const level = String(row["lev_" + key] || "").trim();
        if (!/^\d+\+?$/.test(level)) continue;
        const chart = source?.charts[name];
        charts[key] = {
          level, notes: noteCount(chart),
          constant: chart?.is_const_unknown === false && Number.isFinite(chart.const) ? chart.const.toFixed(1) : ""
        };
      }
      if (!charts.mas) continue;
    }
    if (!source) partial = true;
    const added = /^\d{4}-\d{2}-\d{2}$/.test(source?.release) ? source.release.replaceAll("-", "") : "";
    songs.set(id, {
      id, title: row.title, genre: row.catname, reading: row.reading, artist: row.artist,
      we, charts, added, version: versions.find(([start]) => added >= start)?.[1],
      bpm: source?.bpm, image: row.image, links: links?.[id]
    });
  }
  if (!songs.size) throw new Error("Empty Japanese catalog");
  const counts = new Map();
  for (const song of songs.values()) {
    const key = normalize(song.title) + "|" + song.we;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const song of songs.values()) {
    const duplicate = counts.get(normalize(song.title) + "|" + song.we) > 1;
    song.links ??= matchArchive(archive, song, duplicate);
  }
  return { region: "JP", partial, songs: [...songs.values()] };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/catalog") return env.ASSETS.fetch(request);
    if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
    const key = new Request(url.origin + "/api/catalog");
    const cache = globalThis.caches?.default;
    const hit = await cache?.match(key);
    if (hit) return hit;
    try {
      const data = await catalog(env?.CHART_LINKS);
      const response = Response.json(data, {
        headers: { "Cache-Control": data.partial ? "no-store" : "public, max-age=1800" }
      });
      if (cache && !data.partial) ctx.waitUntil(cache.put(key, response.clone()));
      return response;
    } catch (error) {
      console.error("JP catalog unavailable", error.message);
      return Response.json({ error: "JP_UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
};
