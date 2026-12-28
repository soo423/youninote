(function () {
  const { t, getLocale, getLang, setLang, applyStatic } = window.YOUNI_I18N;
  const themeButton = document.getElementById("theme");
  const themeKey = "chuni.score.theme";
  const themeOptions = document.getElementById("theme-options");
  const settings = document.getElementById("settings");
  const picker = themeButton.parentElement;
  function toggleOptions(open) {
    settings.hidden = !open;
    themeButton.setAttribute("aria-expanded", open);
  }
  function setTheme(value) {
    const options = Array.from(themeOptions.children);
    const current = options.find(option => option.value === value) || options[0];
    document.documentElement.dataset.theme = current.value;
    for (const option of options) option.setAttribute("aria-pressed", option === current);
  }
  themeButton.onclick = () => toggleOptions(settings.hidden);
  for (const option of themeOptions.children) {
    const icon = themeButton.querySelector("svg").cloneNode(false);
    const shape = document.getElementById(option.value).cloneNode(true);
    shape.removeAttribute("id");
    icon.append(shape);
    option.prepend(icon);
    option.onclick = () => {
      setTheme(option.value);
      try { localStorage.setItem(themeKey, option.value); } catch {}
    };
  }
  for (const event of ["pointerdown", "focusin"]) {
    document.addEventListener(event, e => {
      if (!settings.hidden && !picker.contains(e.target)) toggleOptions(false);
    });
  }
  picker.onkeydown = e => {
    if (e.key === "Escape" && !settings.hidden) {
      toggleOptions(false);
      themeButton.focus();
    }
  };
  let theme;
  try { theme = localStorage.getItem(themeKey); } catch {}
  setTheme(theme);

  const langOptions = document.getElementById("lang-options");
  function syncLangButtons() {
    const active = getLang();
    for (const button of langOptions.children) {
      button.setAttribute("aria-pressed", button.value === active);
    }
  }
  function currentRoute() {
    const hash = location.hash;
    if (hash.startsWith("#song/")) return "song";
    if (hash === "#favorites") return "favorites";
    if (hash === "#recent") return "recent";
    return "search";
  }
  function updateBackLink() {
    const back = byId("detail-back");
    back.href = lastListRoute;
    back.textContent = lastListRoute === "#favorites"
      ? t("detailBackFavorites")
      : lastListRoute === "#recent"
        ? t("detailBackRecent")
        : t("detailBackSearch");
  }
  function updateTitle() {
    const route = currentRoute();
    if (route === "song") {
      const song = songsByKey.get(location.hash.split("/")[1]);
      if (song) {
        document.title = t("siteTitleSong", song.title);
        return;
      }
    }
    document.title = route === "favorites"
      ? t("siteTitleFavorites")
      : route === "recent"
        ? t("siteTitleRecent")
        : t("siteTitleSearch");
  }
  function changeLanguage(value) {
    setLang(value);
    syncLangButtons();
    updateTitle();
    updateBackLink();
    refreshCatalog();
    renderFavoritesPage();
    renderRecentPage();
    if (!allSongs.length) {
      statusEl.textContent = t("loadError");
      return;
    }
    if (!searchArea.hidden) search();
    if (!songCard.hidden && selectedSong) {
      renderSong();
      if (selectedDiff === "we" && !selectedSong.charts?.we) showWeOnly();
      else if (selectedDiff) selectDiff(selectedDiff);
    }
  }
  for (const button of langOptions.children) {
    button.onclick = () => changeLanguage(button.value);
  }
  applyStatic();
  syncLangButtons();

  const DIFFS = [
    { key: "bas", label: "BASIC" },
    { key: "adv", label: "ADVANCED" },
    { key: "exp", label: "EXPERT" },
    { key: "mas", label: "MASTER" },
    { key: "ult", label: "ULTIMA" },
    { key: "we", label: "WORLD'S END" },
  ];

  const NOTE_ROWS = [
    { key: "tap", label: "TAP" },
    { key: "slide", label: "SLIDE" },
    { key: "hold", label: "HOLD" },
    { key: "air", label: "AIR" },
    { key: "flick", label: "FLICK" },
  ];

  const archive = window.CHUNI_REMOVED || { jp: [], links: {} };
  function buildCatalog(current, removed) {
    if (!current?.length) return [];
    const ids = new Set(removed.map(song => song.id));
    const unique = new Map();
    for (const song of current) {
      if (ids.has(song.id)) continue;
      const previous = unique.get(song.id);
      if (!previous) unique.set(song.id, song);
      else {
        const versions = new Set([...(previous.versions || [previous.version]), song.version]);
        unique.set(song.id, { ...previous, versions: [...versions] });
      }
    }
    return [...unique.values(), ...removed];
  }
  const isWe = song => Boolean(song && (song.we || song.charts?.we));
  const hasDiff = (song, key) => key === "we" ? isWe(song) : Boolean(song?.charts?.[key]);
  const allSongs = buildCatalog(window.CHUNI_SONGS, archive.jp || []);
  let songs = allSongs;
  const queryInput = document.getElementById("query");
  const statusEl = document.getElementById("search-status");
  const resultsEl = document.getElementById("results");
  const songCard = document.getElementById("song-card");
  const songTitle = document.getElementById("song-title");
  const songInfo = document.getElementById("song-info");
  const favToggle = document.getElementById("fav-toggle");
  const noteRows = document.getElementById("note-rows");
  const diffButtons = document.getElementById("diff-buttons");
  const scoreCard = document.getElementById("score-card");
  const scoreTitle = document.getElementById("score-title");
  const scoreNote = document.getElementById("score-note");
  const scoreRows = document.getElementById("score-rows");

  let selectedSong = null;
  let selectedDiff = null;
  let lastListRoute = "#search";

  function text(value) {
    return value == null ? "" : String(value).trim();
  }

  function countText(value) {
    const raw = text(value);
    if (!raw || raw === "-") return "-";
    const n = Number(raw);
    return Number.isFinite(n) ? n.toLocaleString(getLocale()) : "-";
  }

  function noteTotal(chart) {
    const n = Number(text(chart && chart.notes));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function chartsOf(song) {
    return DIFFS.map((diff) => ({ diff, chart: song.charts[diff.key] })).filter((item) => item.chart);
  }

  function formatScore(value) {
    return (Math.round(value * 100) / 100).toLocaleString(getLocale(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  const byId = id => document.getElementById(id);
  const panel = byId("panel");
  const historyKey = "chuni.recent";
  const favoritesKey = "chuni.favorites";
  const maxRecent = 50;
  const songKeys = new Map();
  const songsByKey = new Map();
  allSongs.forEach(song => {
    const key = song.id;
    songKeys.set(song, key);
    songsByKey.set(key, song);
  });
  // Older bookmarks used row indices for the two reissued WORLD'S END charts.
  for (const key of ["8303-1679", "8304-1697"]) {
    const song = songsByKey.get(key.split("-")[0]);
    if (song) songsByKey.set(key, song);
  }

  function loadSongList(storageKey, limit) {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(ids)) return [];
      const seen = new Set();
      const items = [];
      for (const id of ids) {
        const song = songsByKey.get(id);
        if (song && !seen.has(song)) {
          seen.add(song);
          items.push(song);
          if (limit && items.length >= limit) break;
        }
      }
      return items;
    } catch {
      return [];
    }
  }
  function saveSongList(storageKey, list) {
    try { localStorage.setItem(storageKey, JSON.stringify(list.map(s => songKeys.get(s)))); } catch {}
  }

  let recent = loadSongList(historyKey, maxRecent);
  let favorites = loadSongList(favoritesKey);
  const favoriteSet = new Set(favorites);

  function element(tag, content, className) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  function highlight(value, q) {
    const span = element("span", value);
    const i = q ? value.toLowerCase().indexOf(q) : -1;
    if (i >= 0) span.replaceChildren(value.slice(0, i), element("mark", value.slice(i, i + q.length)), value.slice(i + q.length));
    return span;
  }

  function createStarIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z");
    svg.append(path);
    return svg;
  }

  function updateFavToggle() {
    if (!selectedSong) return;
    const saved = favoriteSet.has(selectedSong);
    favToggle.setAttribute("aria-pressed", saved);
    favToggle.setAttribute("aria-label", saved ? t("favoriteRemoveTitle", selectedSong.title) : t("favoriteAddTitle", selectedSong.title));
    favToggle.querySelector(".fav-label").textContent = saved ? t("favoriteLabelOn") : t("favoriteLabelOff");
  }

  function syncFavButtons(song) {
    const saved = favoriteSet.has(song);
    const key = songKeys.get(song);
    for (const btn of document.querySelectorAll(".fav-btn")) {
      if (btn.dataset.songKey !== key) continue;
      btn.setAttribute("aria-pressed", saved);
      btn.setAttribute("aria-label", saved ? t("favoriteRemoveTitle", song.title) : t("favoriteAddTitle", song.title));
      btn.title = saved ? t("favoriteRemove") : t("favoriteAdd");
    }
    if (selectedSong === song) updateFavToggle();
  }

  function toggleFavorite(song) {
    if (favoriteSet.has(song)) {
      favoriteSet.delete(song);
      favorites = favorites.filter(s => s !== song);
    } else {
      favoriteSet.add(song);
      favorites = [song, ...favorites];
    }
    saveSongList(favoritesKey, favorites);
    syncFavButtons(song);
    if (currentRoute() === "favorites") renderFavoritesPage();
  }

  favToggle.onclick = () => {
    if (selectedSong) toggleFavorite(selectedSong);
  };

  let page = 0;
  function jacketUrl(song) {
    const image = text(song.image);
    return /^[0-9a-f]+\.jpg$/.test(image)
      ? "https://new.chunithm-net.com/chuni-mobile/html/mobile/img/" + image : "";
  }

  const pageSize = 30;
  const sort = byId("sort");
  const availability = byId("availability");
  const genreButtons = byId("genre-buttons");
  const diffFilterButtons = byId("diff-filter-buttons");
  const levelButtons = byId("level-buttons");
  const versionButtons = byId("version-buttons");
  const clearGenresBtn = byId("clear-genres");
  const clearDiffsBtn = byId("clear-diffs");
  const clearLevelsBtn = byId("clear-levels");
  const clearVersionsBtn = byId("clear-versions");
  const chipActiveCount = byId("chip-active-count");
  const GENRE_ORDER = [
    "POPS & ANIME",
    "niconico",
    "東方Project",
    "VARIETY",
    "イロドリミドリ",
    "ゲキマイ",
    "ORIGINAL",
  ];
  const GENRE_COLORS = {
    "POPS & ANIME": "#e14f6f",
    "niconico": "#9b59d0",
    "東方Project": "#3b82f6",
    "VARIETY": "#16a36b",
    "イロドリミドリ": "#db619c",
    "ゲキマイ": "#6366f1",
    "ORIGINAL": "#f59e0b",
  };
  const VERSION_ORDER = [
    "Mate PLUS",
    "Mate",
    "X-VERSE-X",
    "X-VERSE",
    "VERSE",
    "LUMINOUS+",
    "LUMINOUS",
    "SUN+",
    "SUN",
    "NEW+",
    "NEW",
    "PARADISE×",
    "PARADISE",
    "CRYSTAL+",
    "CRYSTAL",
    "AMAZON+",
    "AMAZON",
    "STAR+",
    "STAR",
    "AIR+",
    "AIR",
    "PLUS",
    "無印",
  ];
  const selectedGenres = new Set();
  const selectedDiffs = new Set();
  const selectedLevels = new Set();
  const selectedVersions = new Set();
  const levelNumber = value => parseInt(value, 10) + (value.endsWith("+") ? 0.5 : 0);
  function updateChipCounts() {
    clearGenresBtn.hidden = !selectedGenres.size;
    clearDiffsBtn.hidden = !selectedDiffs.size;
    clearLevelsBtn.hidden = !selectedLevels.size;
    clearVersionsBtn.hidden = !selectedVersions.size;
    const total = selectedGenres.size + selectedDiffs.size + selectedLevels.size + selectedVersions.size;
    chipActiveCount.hidden = !total;
    if (total) chipActiveCount.textContent = t("selectedCount", total);
  }
  function renderFilterButtons() {
    const genres = [...new Set(songs.map(s => s.genre).filter(Boolean))].sort((a, b) => {
      const ia = GENRE_ORDER.indexOf(a);
      const ib = GENRE_ORDER.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return a.localeCompare(b);
    });
    for (const g of [...selectedGenres]) {
      if (!genres.includes(g)) selectedGenres.delete(g);
    }
    genreButtons.replaceChildren();
    for (const g of genres) {
      const btn = element("button", g, "genre-btn");
      btn.type = "button";
      btn.dataset.genre = g;
      if (GENRE_COLORS[g]) btn.style.setProperty("--c", GENRE_COLORS[g]);
      btn.setAttribute("aria-pressed", selectedGenres.has(g));
      btn.onclick = () => {
        if (selectedGenres.has(g)) selectedGenres.delete(g);
        else selectedGenres.add(g);
        btn.setAttribute("aria-pressed", selectedGenres.has(g));
        updateChipCounts();
        restartSearch();
      };
      genreButtons.append(btn);
    }

    const availableDiffs = DIFFS.filter(({ key }) => songs.some(s => hasDiff(s, key)));
    for (const key of [...selectedDiffs]) {
      if (!availableDiffs.some(d => d.key === key)) selectedDiffs.delete(key);
    }
    diffFilterButtons.replaceChildren();
    for (const { key, label } of availableDiffs) {
      const btn = element("button", label, "diff-filter-btn");
      btn.type = "button";
      btn.dataset.diff = key;
      btn.setAttribute("aria-pressed", selectedDiffs.has(key));
      btn.onclick = () => {
        if (selectedDiffs.has(key)) selectedDiffs.delete(key);
        else selectedDiffs.add(key);
        btn.setAttribute("aria-pressed", selectedDiffs.has(key));
        updateChipCounts();
        restartSearch();
      };
      diffFilterButtons.append(btn);
    }

    const levels = [...new Set(songs.flatMap(s => chartsOf(s).map(({ chart }) => chart.level)).filter(Boolean))]
      .sort((a, b) => levelNumber(a) - levelNumber(b));
    for (const lv of [...selectedLevels]) {
      if (!levels.includes(lv)) selectedLevels.delete(lv);
    }
    levelButtons.replaceChildren();
    for (const lv of levels) {
      const btn = element("button", "", "level-btn");
      btn.type = "button";
      btn.dataset.level = lv;
      if (lv.endsWith("+")) btn.append(lv.slice(0, -1), element("sup", "+"));
      else btn.textContent = lv;
      btn.setAttribute("aria-label", "Lv. " + lv);
      btn.setAttribute("aria-pressed", selectedLevels.has(lv));
      btn.onclick = () => {
        if (selectedLevels.has(lv)) selectedLevels.delete(lv);
        else selectedLevels.add(lv);
        btn.setAttribute("aria-pressed", selectedLevels.has(lv));
        updateChipCounts();
        restartSearch();
      };
      levelButtons.append(btn);
    }

    const versions = [...new Set(songs.flatMap(s => s.versions || [s.version]).filter(Boolean))].sort((a, b) => {
      const ia = VERSION_ORDER.indexOf(a);
      const ib = VERSION_ORDER.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return a.localeCompare(b);
    });
    for (const v of [...selectedVersions]) {
      if (!versions.includes(v)) selectedVersions.delete(v);
    }
    versionButtons.replaceChildren();
    for (const v of versions) {
      const btn = element("button", v, "ver-btn");
      btn.type = "button";
      btn.dataset.version = v;
      btn.setAttribute("aria-pressed", selectedVersions.has(v));
      btn.onclick = () => {
        if (selectedVersions.has(v)) selectedVersions.delete(v);
        else selectedVersions.add(v);
        btn.setAttribute("aria-pressed", selectedVersions.has(v));
        updateChipCounts();
        restartSearch();
      };
      versionButtons.append(btn);
    }
    updateChipCounts();
  }
  function bindClearGroup(button, set, container) {
    button.onclick = () => {
      set.clear();
      for (const btn of container.children) btn.setAttribute("aria-pressed", false);
      updateChipCounts();
      restartSearch();
    };
  }
  bindClearGroup(clearGenresBtn, selectedGenres, genreButtons);
  bindClearGroup(clearDiffsBtn, selectedDiffs, diffFilterButtons);
  bindClearGroup(clearLevelsBtn, selectedLevels, levelButtons);
  bindClearGroup(clearVersionsBtn, selectedVersions, versionButtons);
  function refreshCatalog() {
    songs = allSongs.filter(song => availability.value === "all" ||
      Boolean(song.deleted) === (availability.value === "removed"));
    renderFilterButtons();
    byId("library").textContent = t("libraryCount", songs.length, countText(songs.length));
  }

  const collator = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });
  const sortData = new Map(allSongs.map(song => {
    const reading = (song.reading || song.title).normalize("NFKC").trim();
    const highest = chartsOf(song).filter(({ chart }) => chart.level)
      .sort((a, b) => levelNumber(b.chart.level) - levelNumber(a.chart.level))[0];
    return [song, { reading, highest, level: highest && levelNumber(highest.chart.level) }];
  }));

  function sortSongs(list, key, direction) {
    if (!key) return;
    const first = key === "kana" ? /^[ぁ-ヿ]/ : /^[a-z]/i;
    list.sort((a, b) => {
      const left = sortData.get(a), right = sortData.get(b);
      const tie = collator.compare(left.reading, right.reading) || collator.compare(a.title, b.title);
      if (key === "abc" || key === "kana") {
        const x = key === "abc" ? a.title.normalize("NFKC") : left.reading;
        const y = key === "abc" ? b.title.normalize("NFKC") : right.reading;
        return Number(first.test(y)) - Number(first.test(x)) || collator.compare(x, y) || tie;
      }
      const x = key === "level" ? left.level : a[key];
      const y = key === "level" ? right.level : b[key];
      if (!x || !y) return Number(!!y) - Number(!!x) || tie;
      return (direction === "desc" ? y - x : x - y) || tie;
    });
  }

  function chartMatches(diff, chart, diffs, levels) {
    return (!diffs?.size || diffs.has(diff.key)) && (!levels?.size || levels.has(chart.level));
  }
  function songMatchesChartFilter(song, diffs, levels) {
    if (!diffs?.size && !levels?.size) return true;
    if (chartsOf(song).some(({ diff, chart }) => chartMatches(diff, chart, diffs, levels))) return true;
    if (isWe(song) && !song.charts?.we && (!diffs?.size || diffs.has("we")) && !levels?.size) return true;
    return false;
  }

  function createSongItem(song, options = {}) {
    const { q = "", key = "", matchedDiffs = null, matchedLevels = null } = options;
    const li = element("li", "", "song-item");
    const openBtn = element("button", "", "song-open");
    openBtn.type = "button";
    const title = highlight(song.title, q);
    if (isWe(song)) title.prepend(element("span", "WE", "we-badge"));
    if (song.deleted) title.prepend(element("span", t("removedBadge"), "removed-badge"));
    if (q && text(song.reading).toLowerCase().includes(q)) title.append(" · ", highlight(song.reading, q));
    const artist = highlight(song.artist || "-", q);
    artist.className = "meta";
    title.append(artist);
    const hasChartFilter = (matchedDiffs && matchedDiffs.size > 0) || (matchedLevels && matchedLevels.size > 0);
    const matches = hasChartFilter ? chartsOf(song).filter(({ diff, chart }) => chartMatches(diff, chart, matchedDiffs, matchedLevels)) : [];
    const { highest, reading } = sortData.get(song);
    if (key === "level" && !hasChartFilter && highest) matches.push(highest);
    if (isWe(song)) {
      title.append(element("span", "WORLD'S END" + (song.we ? " · " + song.we : ""), "matched-level"));
    } else if (matches.length) {
      const uniqueLevels = [...new Set(matches.map(({ chart }) => chart.level))];
      const label = uniqueLevels.length === 1
        ? matches.map(({ diff }) => diff.label).join(" · ") + " Lv. " + uniqueLevels[0]
        : matches.map(({ diff, chart }) => diff.label + " Lv. " + chart.level).join(" · ");
      title.append(element("span", label, "matched-level"));
    }
    if (key === "level" && (!highest || hasChartFilter) && !isWe(song)) title.append(element("small", highest ? t("maxLevel", highest.chart.level) : t("noLevelInfo")));
    if (key === "kana" && reading !== song.title && !(q && reading.toLowerCase().includes(q))) title.append(element("small", reading));
    if (key === "added") {
      const date = song.added?.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
      title.append(element("small", t("addedLabel", date)));
    }
    title.append(element("small", [song.genre, song.versions?.join(" / ") || song.version, song.removed && t("removedDate", song.removed)].filter(Boolean).join(" · ")));
    const url = jacketUrl(song);
    if (url) {
      const cover = document.createElement("img");
      cover.className = "result-cover";
      cover.alt = "";
      cover.loading = "lazy";
      cover.referrerPolicy = "no-referrer";
      cover.onload = () => cover.classList.add("loaded");
      cover.onerror = () => cover.remove();
      cover.src = url;
      li.append(cover);
    }
    openBtn.append(title);
    if (song === selectedSong) openBtn.setAttribute("aria-current", "true");
    openBtn.onclick = () => selectSong(song, matches[0]?.diff.key);

    const favBtn = element("button", "", "fav-btn");
    favBtn.type = "button";
    favBtn.dataset.songKey = songKeys.get(song);
    const saved = favoriteSet.has(song);
    favBtn.setAttribute("aria-pressed", saved);
    favBtn.setAttribute("aria-label", saved ? t("favoriteRemoveTitle", song.title) : t("favoriteAddTitle", song.title));
    favBtn.title = saved ? t("favoriteRemove") : t("favoriteAdd");
    favBtn.append(createStarIcon());
    favBtn.onclick = () => toggleFavorite(song);

    li.append(openBtn, favBtn);
    return li;
  }

  function search() {
    const q = text(queryInput.value).toLowerCase();
    const hasChartFilter = selectedDiffs.size || selectedLevels.size;
    const filtered = q || hasChartFilter || selectedGenres.size || selectedVersions.size;
    byId("reset-search").disabled = !filtered && !sort.value && !availability.value;
    const list = songs.filter(s =>
      (!selectedGenres.size || selectedGenres.has(s.genre)) &&
      (!selectedVersions.size || (s.versions || [s.version]).some(v => selectedVersions.has(v))) &&
      (!hasChartFilter || songMatchesChartFilter(s, selectedDiffs, selectedLevels)) &&
      (!q || [s.title, s.artist, s.reading].some(v => text(v).toLowerCase().includes(q)))
    );
    const [key, direction] = sort.value.split("-");
    sortSongs(list, key, direction);
    const pages = Math.ceil(list.length / pageSize);
    if (pages > 0 && page >= pages) page = pages - 1;
    const scope = availability.selectedOptions[0].textContent;
    statusEl.textContent = list.length
      ? t("searchStatusCount", scope, list.length, countText(list.length), Boolean(filtered))
      : t("searchStatusEmpty", scope);
    byId("pages").render(page + 1, pages);
    resultsEl.replaceChildren();
    for (const song of list.slice(page * pageSize, (page + 1) * pageSize)) {
      resultsEl.append(createSongItem(song, { q, key, matchedDiffs: selectedDiffs, matchedLevels: selectedLevels }));
    }
    panel.hidden = false;
  }

  function renderFavoritesPage() {
    const listEl = byId("favorites-list");
    const emptyEl = byId("favorites-empty");
    const countEl = byId("favorites-count");
    const clearBtn = byId("clear-favorites");
    const hasItems = favorites.length > 0;
    countEl.textContent = hasItems ? t("favoritesCount", favorites.length, countText(favorites.length)) : "";
    clearBtn.hidden = !hasItems;
    emptyEl.hidden = hasItems;
    listEl.hidden = !hasItems;
    listEl.replaceChildren();
    for (const song of favorites) listEl.append(createSongItem(song));
  }

  function renderRecentPage() {
    const listEl = byId("recent-list");
    const emptyEl = byId("recent-empty");
    const countEl = byId("recent-count");
    const clearBtn = byId("clear-recent");
    const hasItems = recent.length > 0;
    countEl.textContent = hasItems ? t("recentCount", recent.length, countText(recent.length)) : "";
    clearBtn.hidden = !hasItems;
    emptyEl.hidden = hasItems;
    listEl.hidden = !hasItems;
    listEl.replaceChildren();
    for (const song of recent) listEl.append(createSongItem(song));
  }

  byId("clear-favorites").onclick = () => {
    if (!favorites.length || !confirm(t("favoritesClearConfirm"))) return;
    favorites = [];
    favoriteSet.clear();
    saveSongList(favoritesKey, favorites);
    renderFavoritesPage();
    if (selectedSong) updateFavToggle();
  };

  byId("clear-recent").onclick = () => {
    if (!recent.length || !confirm(t("recentClearConfirm"))) return;
    recent = [];
    saveSongList(historyKey, recent);
    renderRecentPage();
  };

  function renderSong() {
    const song = selectedSong;
    const jacket = byId("jacket");
    const url = jacketUrl(song);
    jacket.onload = () => { jacket.hidden = false; };
    jacket.onerror = () => { jacket.hidden = true; jacket.removeAttribute("src"); };
    if (url) {
      jacket.hidden = true;
      jacket.alt = t("jacketAlt", song.title);
      jacket.referrerPolicy = "no-referrer";
      jacket.src = url;
    } else {
      jacket.hidden = true;
      jacket.removeAttribute("src");
      jacket.alt = "";
    }
    songTitle.textContent = song.title;
    byId("artist").textContent = song.artist;
    byId("genre").textContent = [isWe(song) && "WORLD'S END", song.we, song.deleted && t("removedBadge"), song.removed, song.genre, song.versions?.join(" / ") || song.version].filter(Boolean).join("  /  ");
    songInfo.replaceChildren(element("small", "BPM"), element("b", song.bpm || "-"));
    updateFavToggle();
    noteRows.replaceChildren();
    diffButtons.replaceChildren();
    const chartEntries = chartsOf(song);
    chartEntries.forEach(({ diff, chart }) => {
      const tr = element("tr", "");
      tr.className = diff.key;
      for (const value of [diff.label, chart.level || (diff.key === "we" ? song.we : "") || "-", ...["notes", "tap", "hold", "slide", "air", "flick"].map(k => countText(chart[k]))])
        tr.append(element("td", value));
      noteRows.append(tr);
      const button = element("button", diff.label, diff.key);
      button.append(element("b", chart.level || (diff.key === "we" ? song.we : "") || "-"));
      button.onclick = () => {
        selectDiff(diff.key);
        history.replaceState(null, "", "#song/" + encodeURIComponent(songKeys.get(song)) + "/" + diff.key);
      };
      diffButtons.append(button);
    });
    if (isWe(song) && !song.charts?.we) {
      const button = element("button", "WORLD'S END", "we");
      button.append(element("b", song.we || "-"));
      button.onclick = () => showWeOnly();
      diffButtons.append(button);
    }
    songCard.hidden = false;
    document.querySelector("details.card").hidden = !chartEntries.length;
  }

  function renderChartLinks(key) {
    const links = window.CHUNI_LINKS;
    const entry = archive.links?.[selectedSong.archiveId] || links?.[songKeys.get(selectedSong)];
    const diff = { bas: "bsc", adv: "adv", exp: "exp", mas: "mst", ult: "ult", we: "we" }[key];
    const labels = { bsc: "BASIC", adv: "ADVANCED", exp: "EXPERT", mst: "MASTER", ult: "ULTIMA", we: "WORLD'S END" };
    const videoLink = byId("video-link");
    const viewerLink = byId("viewer-link");
    viewerLink.removeAttribute("aria-disabled");
    if (key === "we") {
      const weVideoId = entry?.videos?.we;
      const weViewer = entry?.id && entry.viewer?.includes("we");
      const label = [labels.we, selectedSong.we].filter(Boolean).join(" ");
      const attr = text(selectedSong.we).split(/\s+/)[0];
      const weQuery = [selectedSong.title, "WORLD'S END", attr].filter(Boolean).join(" ");
      videoLink.href = weVideoId
        ? "https://www.youtube.com/watch?v=" + weVideoId
        : "https://www.youtube.com/@chunithm_humen/search?query=" + encodeURIComponent(weQuery);
      videoLink.querySelector("small").textContent = weVideoId
        ? t("videoMetaFound", label)
        : t("videoMetaSearchWe");
      if (weViewer) {
        viewerLink.href = "https://sdvx.in/chunithm/_/viewer.php?id=" + encodeURIComponent(entry.id) + "&diff=we";
      } else {
        viewerLink.removeAttribute("href");
        viewerLink.setAttribute("aria-disabled", "true");
      }
      viewerLink.querySelector("small").textContent = weViewer
        ? t("viewerMetaFound", label)
        : t("viewerUnavailable");
      byId("chart-fallback").hidden = true;
      byId("chart-links").hidden = false;
      return;
    }
    const video = entry?.videos?.[diff] ? diff : "mst";
    const viewer = entry?.viewer?.includes(diff) ? diff : "mst";
    const hasViewer = entry?.id && entry.viewer?.includes(viewer);
    const id = entry?.videos?.[video];
    videoLink.href = id ? "https://www.youtube.com/watch?v=" + id :
      "https://www.youtube.com/@chunithm_humen/search?query=" + encodeURIComponent(selectedSong.title);
    videoLink.querySelector("small").textContent = id ? t("videoMetaFound", labels[video]) : t("videoMetaSearch");
    viewerLink.href = hasViewer ? "https://sdvx.in/chunithm/_/viewer.php?id=" + entry.id + "&diff=" + viewer :
      "https://sdvx.in/chunithm.php";
    viewerLink.querySelector("small").textContent = hasViewer ? t("viewerMetaFound", labels[viewer]) : t("viewerMetaList");
    byId("chart-fallback").hidden = !((id && video !== diff) || (hasViewer && viewer !== diff));
    byId("chart-links").hidden = false;
  }

  function showWeOnly() {
    selectedDiff = "we";
    renderChartLinks("we");
    scoreCard.className = "card we";
    for (const button of diffButtons.children)
      button.setAttribute("aria-pressed", button.className === "we");
    scoreTitle.textContent = ["WORLD'S END", selectedSong.we].filter(Boolean).join("  ");
    scoreRows.replaceChildren();
    scoreCard.hidden = false;
    byId("mix").hidden = true;
    scoreNote.textContent = t("weNoNotesError");
  }

  function selectDiff(key) {
    selectedDiff = key;
    renderChartLinks(key);
    scoreCard.className = "card " + key;
    for (const button of diffButtons.children)
      button.setAttribute("aria-pressed", button.className === selectedDiff);
    const chart = selectedSong.charts[key];
    const total = noteTotal(chart);
    scoreTitle.textContent = DIFFS.find(d => d.key === key).label + (key === "we" ? "  " + selectedSong.we : "  Lv." + (chart.level || "-"));
    scoreRows.replaceChildren();
    scoreCard.hidden = false;
    byId("mix").hidden = !total;
    if (!total) {
      scoreNote.textContent = t("noNotesError");
      return;
    }
    const base = 1000000 / total;
    for (const [label, rate] of [["J-CRITICAL", 101], ["JUSTICE", 100], ["ATTACK", 50], ["MISS", 0]]) {
      const box = element("div", "");
      const head = element("div", label);
      head.append(element("span", rate + "%"));
      box.append(head, element("b", formatScore(base * rate / 100)), element("span", rate === 101 ? t("baseScoreLabel") : "−" + formatScore(base * (101 - rate) / 100)));
      scoreRows.append(box);
    }
    scoreNote.textContent = t("scoreNote");
    byId("total").textContent = t("totalNotes", countText(total));
    const bar = byId("bar"), legend = byId("legend");
    bar.replaceChildren();
    legend.replaceChildren();
    const sum = NOTE_ROWS.reduce((n, { key }) => n + (Number(chart[key]) || 0), 0);
    for (const { key, label } of NOTE_ROWS) {
      const count = Number(chart[key]) || 0;
      const percent = count / total * 100;
      const segment = element("i", "", key);
      segment.style.width = percent + "%";
      bar.append(segment);
      const item = element("div", label, key);
      item.append(element("b", countText(chart[key])), element("span", count && sum === total ? percent.toFixed(1) + "%" : "—"));
      legend.append(item);
    }
    bar.hidden = sum !== total;
    byId("missing").textContent = sum === total ? "" : t("missingNotes");
  }

  function selectSong(song, difficulty) {
    const route = currentRoute();
    if (route === "favorites") lastListRoute = "#favorites";
    else if (route === "recent") lastListRoute = "#recent";
    else lastListRoute = "#search";
    location.hash = "song/" + encodeURIComponent(songKeys.get(song)) + (difficulty ? "/" + difficulty : "");
  }

  function openSong(song, difficulty) {
    selectedSong = song;
    renderSong();
    const options = chartsOf(song);
    const match = options.find(({ diff }) => diff.key === difficulty);
    if (options.length) selectDiff(match ? difficulty : song.charts.mas ? "mas" : options[0].diff.key);
    else if (isWe(song)) showWeOnly();
    else scoreCard.hidden = byId("mix").hidden = true;

    recent = [song, ...recent.filter(s => s !== song)].slice(0, maxRecent);
    saveSongList(historyKey, recent);
  }

  const searchArea = document.querySelector(".search");
  const favoritesPage = byId("favorites-page");
  const recentPage = byId("recent-page");
  function focusSong() {
    diffButtons.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  }
  function showPage(event) {
    const route = currentRoute();
    const [, key, difficulty] = location.hash.split("/");
    const song = route === "song" ? songsByKey.get(key) : null;
    const isSong = !!song;
    const isFavorites = !isSong && route === "favorites";
    const isRecent = !isSong && route === "recent";
    const isSearch = !isSong && !isFavorites && !isRecent;

    if (isFavorites) lastListRoute = "#favorites";
    else if (isRecent) lastListRoute = "#recent";
    else if (isSearch) lastListRoute = "#search";

    searchArea.hidden = !isSearch;
    favoritesPage.hidden = !isFavorites;
    recentPage.hidden = !isRecent;
    byId("detail-header").hidden = !isSong;
    byId("chart-links").hidden = true;

    if (isSong) openSong(song, difficulty);
    else songCard.hidden = scoreCard.hidden = byId("mix").hidden = document.querySelector("details.card").hidden = true;

    updateBackLink();
    updateTitle();

    const activeNav = isFavorites ? "#favorites" : isRecent ? "#recent" : isSong ? lastListRoute : "#search";
    for (const link of document.querySelectorAll("header nav a")) {
      if (link.hash === activeNav) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }

    window.scrollTo(0, 0);
    if (isSearch && allSongs.length) {
      search();
      if (event && event.type === "hashchange") {
        queryInput.focus({ preventScroll: true });
        queryInput.select();
      }
    } else if (isFavorites) {
      renderFavoritesPage();
    } else if (isRecent) {
      renderRecentPage();
    } else if (isSong) {
      focusSong();
    }
  }
  window.addEventListener("hashchange", showPage);
  refreshCatalog();
  if (!allSongs.length) {
    panel.hidden = false;
    statusEl.textContent = t("loadError");
    queryInput.disabled = true;
    showPage();
    return;
  }

  showPage();
  function restartSearch() { page = 0; search(); }
  queryInput.oninput = restartSearch;
  availability.onchange = () => { refreshCatalog(); restartSearch(); };
  sort.onchange = restartSearch;
  byId("reset-search").onclick = () => {
    queryInput.value = sort.value = "";
    availability.value = "";
    selectedGenres.clear();
    selectedDiffs.clear();
    selectedLevels.clear();
    selectedVersions.clear();
    refreshCatalog();
    restartSearch();
    queryInput.focus();
  };
  function changePage(number) {
    page = number - 1;
    search();
    window.scrollTo(0, 0);
    resultsEl.querySelector("button.song-open")?.focus({ preventScroll: true });
  }
  byId("pages").onPage = changePage;

  searchArea.onkeydown = e => {
    if (e.target.closest(".filters, .chip-panel, .u449")) return;
    if (e.isComposing) return;
    if (e.key === "Enter" && e.target === queryInput) resultsEl.querySelector("button.song-open")?.click();
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const items = [queryInput, ...resultsEl.querySelectorAll("button.song-open")];
    items[(items.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
  };
})();
