import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "./_worker.js";

const jp = [
  { id: "100", title: "JP", lev_bas: "3", lev_mas: "13+", lev_ult: "" },
  { id: "8000", title: "JP", we_kanji: "改", we_star: "5" }
];
const normal = { songs: [
  { official_idx: "100", release: "2026-12-24", charts: {
    BASIC: { notes: null, const: 3, is_const_unknown: true },
    MASTER: { notes: 1200, const: 13.7, is_const_unknown: false },
    ULTIMA: { notes: 1800 }
  } },
  { official_idx: "999", charts: { MASTER: { notes: 999 } } }
] };
const world = { songs: [
  { official_idx: "8000", charts: { WORLDSEND: { notes: 123 } } },
  { official_idx: "8001", charts: { WORLDSEND: { notes: 456 } } }
] };

function setup(t, list = jp, standard = normal, we = world, archive = {}) {
  const sources = new Map([
    ["https://chunithm.sega.jp/storage/json/music.json", list],
    ["https://static.chunisupport.net/v1/songs.json", standard],
    ["https://static.chunisupport.net/v1/worldsend-songs.json", we]
  ]);
  let cached;
  globalThis.caches = { default: {
    match: async () => cached?.clone(),
    put: async (_, response) => { cached = response; }
  } };
  t.after(() => { delete globalThis.caches; });
  t.mock.method(globalThis, "fetch", async url => {
    const file = url.match(/^https:\/\/sdvx\.in\/chunithm\/_\/json\/songs(\d{2}|_we|_update)\.json$/);
    if (file) return Response.json(archive[file[1]] ?? []);
    assert(sources.has(url));
    const data = sources.get(url);
    return data ? Response.json(data) : new Response(null, { status: 503 });
  });
  return (env = {}) => worker.fetch(new Request("https://test.invalid/api/catalog"), env, { waitUntil() {} });
}

test("Workers routes the catalog to the API and the homepage to static assets", async t => {
  const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
  const { default: handler } = await import(config.main);
  assert.deepEqual(config.assets.run_worker_first, ["/api/*"]);
  const env = { [config.assets.binding]: { fetch: req => new Response(new URL(req.url).pathname) } };
  setup(t);
  const home = await handler.fetch(new Request("https://test.invalid/"), env);
  assert.equal(await home.text(), "/");
  const response = await handler.fetch(new Request("https://test.invalid/api/catalog"), env, { waitUntil() {} });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).songs.length, 2);
});

test("links follow official IDs even when regular and WORLD'S END titles match", async t => {
  const links = {
    "100": { id: "01001", viewer: ["mst"] },
    "8000": { id: "002", viewer: ["we"] }
  };
  const response = await setup(t)({ CHART_LINKS: { get: async (key, type) => {
    assert.equal(key, "links");
    assert.equal(type, "json");
    return links;
  } } });
  const { songs } = await response.json();
  assert.deepEqual(songs.map(song => song.links), [links["100"], links["8000"]]);
});

test("JP IDs and difficulties control inclusion, even for identical titles", async t => {
  const get = setup(t, [...jp, jp[0]]);
  const { region, partial, songs } = await (await get()).json();
  assert.equal(region, "JP");
  assert.equal(partial, false);
  assert.deepEqual(songs.map(s => s.id), ["100", "8000"]);
  assert.equal(songs[0].version, "Mate PLUS");
  assert.equal(songs[0].added, "20261224");
  assert.deepEqual(songs[0].charts.mas, { notes: 1200, constant: "13.7", level: "13+" });
  assert.equal(songs[0].charts.ult, undefined);
  assert.equal(songs[0].charts.bas.constant, "");
  assert.equal(songs[0].charts.bas.notes, null);
  assert.equal(songs[1].charts.we.notes, 123);
  assert.equal(songs[1].we, "改 ★5");
  const requests = fetch.mock.callCount();
  await get();
  assert.equal(fetch.mock.callCount(), requests);
});

test("no fallback to a different region if SEGA JP is unavailable", async t => {
  const response = await setup(t, null)();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
test("missing ChuniSupport data preserves JP levels and does not invent a note count", async t => {
  const response = await setup(t, jp, null)();
  const { partial, songs } = await response.json();
  assert.equal(partial, true);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(songs[0].charts.mas.level, "13+");
  assert.equal(songs[0].charts.mas.notes, null);
  assert.equal(songs[1].charts.we.notes, 123);
});

test("archive matches normalized titles and WE variants, excluding unavailable charts", async t => {
  const get = setup(t, jp, normal, world, {
    "01": [{ id: "01001", title: "Ｊ Ｐ", levels: { mst: "13+" } }],
    _update: [{ id: "01001", title: "Ｊ Ｐ", levels: { mst: "13+", bsc: "_3" }, youtube: { mst1: "_", mst2: "abcdefghijk", bsc1: "invalid" } }],
    _we: [
      { id: "003", title: "JP", levels: "改4" },
      { id: "002", title: "JP", levels: "改5", youtube: { we1: "12345678901" } }
    ]
  });
  const { songs } = await (await get()).json();
  assert.deepEqual(songs[0].links, { id: "01001", viewer: ["mst"], videos: { mst: "abcdefghijk" } });
  assert.deepEqual(songs[1].links, { id: "002", viewer: ["we"], videos: { we: "12345678901" } });
});

test("ambiguous titles need a unique artist match", async t => {
  const get = setup(t, [{ ...jp[0], artist: "A" }, { ...jp[0], id: "101", artist: "C" }], normal, world, {
    "01": ["A", "B"].map((artist, i) => ({ id: "0100" + i, title: "JP", artist, levels: { mst: "13+" } }))
  });
  const { songs } = await (await get()).json();
  assert.equal(songs[0].links.id, "01000");
  assert.equal(songs[1].links, undefined);
});
