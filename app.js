(function () {
  const themeButton = document.getElementById("theme");
  const themeKey = "chuni.score.theme";
  const themeOptions = document.getElementById("theme-options");
  const settings = document.getElementById("settings");
  const picker = themeButton.parentElement;
  function toggleOptions(open) {
    settings.hidden = !open;
    themeButton.setAttribute("aria-expanded",open);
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
      try { localStorage.setItem(themeKey,option.value); } catch {}
    };
  }
  for (const event of ["pointerdown","focusin"]) {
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

  const DIFFS = [
    { key: "bas", label: "BASIC" },
    { key: "adv", label: "ADVANCED" },
    { key: "exp", label: "EXPERT" },
    { key: "mas", label: "MASTER" },
    { key: "ult", label: "ULTIMA" },
  ];

  const NOTE_ROWS = [
    { key: "tap", label: "TAP" },
    { key: "slide", label: "SLIDE" },
    { key: "hold", label: "HOLD" },
    { key: "air", label: "AIR" },
    { key: "flick", label: "FLICK" },


  ];

  const archive = window.CHUNI_REMOVED || {jp:[],intl:[],links:{}};
  function buildCatalog(current, removed) {
    const ids = new Set(removed.map(song => song.id));
    return (current || []).filter(song => !song.we && !ids.has(song.id)).concat(removed);
  }
  const catalogs = {
    jp: buildCatalog(window.CHUNI_SONGS,archive.jp),
    intl: buildCatalog(window.CHUNI_INTL_SONGS,archive.intl),
  };
  const regionNames = {jp:"일본판",intl:"국제판"};
  const regionKey = "chuni.score.region";
  let region = "jp";
  try { if (localStorage.getItem(regionKey) === "intl" && catalogs.intl.length) region = "intl"; } catch {}
  let songs = catalogs[region];
  const allSongs = catalogs.jp.concat(catalogs.intl);
  const queryInput = document.getElementById("query");
  const statusEl = document.getElementById("search-status");
  const resultsEl = document.getElementById("results");
  const songCard = document.getElementById("song-card");
  const songTitle = document.getElementById("song-title");
  const songInfo = document.getElementById("song-info");
  const noteRows = document.getElementById("note-rows");
  const diffButtons = document.getElementById("diff-buttons");
  const scoreCard = document.getElementById("score-card");
  const scoreTitle = document.getElementById("score-title");
  const scoreNote = document.getElementById("score-note");
  const scoreRows = document.getElementById("score-rows");

  let selectedSong = null;
  let selectedDiff = null;

  function text(value) {
    return value == null ? "" : String(value).trim();
  }

  function countText(value) {
    const raw = text(value);
    if (!raw || raw === "-") return "-";
    const n = Number(raw);
    return Number.isFinite(n) ? n.toLocaleString("ko-KR") : "-";
  }

  function noteTotal(chart) {
    const n = Number(text(chart && chart.notes));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function chartsOf(song) {
    return DIFFS.map((diff) => ({ diff, chart: song.charts[diff.key] })).filter((item) => item.chart);
  }

  function formatScore(value) {
    return (Math.round(value * 100) / 100).toLocaleString("ko-KR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  const byId = id => document.getElementById(id);
  const panel = byId("panel");
  const historyKey = "chuni.recent";
  const songKeys = new Map();
  const songsByKey = new Map();
  catalogs.jp.forEach((song,index) => {
    const key = songsByKey.has(song.id) ? song.id+"-"+index : song.id;
    songKeys.set(song,key);
    songsByKey.set(key,song);
  });
  catalogs.intl.forEach(song => {
    const key = "intl-" + song.id;
    songKeys.set(song,key);
    songsByKey.set(key,song);
  });
  const edition = song => songKeys.get(song).startsWith("intl-") ? "국제판" : "일본판";
  let recent = [];
  try {
    const ids = JSON.parse(localStorage.getItem(historyKey) || "[]");
    if (Array.isArray(ids)) recent = ids.map(id => songsByKey.get(id)).filter(Boolean).slice(0,5);
  } catch { /* Storage can be unavailable on file URLs. */ }

  function element(tag, content, className) {
    const node = document.createElement(tag);
    node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  function highlight(value, q) {
    const span = element("span", value);
    const i = q ? value.toLowerCase().indexOf(q) : -1;
    if (i >= 0) span.replaceChildren(value.slice(0,i), element("mark",value.slice(i,i+q.length)),value.slice(i+q.length));
    return span;
  }

  let page = 0;
  function jacketUrl(song) {
    const image = text(song.image);
    return /^[0-9a-f]+\.jpg$/.test(image)
      ? "https://new.chunithm-net.com/chuni-mobile/html/mobile/img/" + image : "";
  }

  const pageSize = 30;
  const sort = byId("sort");
  const availability = byId("availability");
  const level = byId("level");
  const genre = byId("genre-filter");
  const version = byId("version");
  function addOptions(select, values, compare) {
    const unique = [...new Set(values.filter(Boolean))].sort(compare);
    for (const value of unique) select.add(new Option(select === level ? "Lv. "+value : value,value));
  }
  const levelNumber = value => parseInt(value,10) + (value.endsWith("+") ? 0.5 : 0);
  function refreshCatalog() {
    songs = catalogs[region].filter(song => availability.value === "all" ||
      Boolean(song.deleted) === (availability.value === "removed"));
    for (const button of byId("regions").children) {
      button.disabled = !catalogs[button.value].length;
      button.setAttribute("aria-pressed",button.value === region);
    }
    const previous = [level.value,genre.value,version.value];
    for (const select of [level,genre,version]) select.options.length = 1;
    addOptions(level, songs.flatMap(s => chartsOf(s).map(({chart}) => chart.level)),
      (a,b) => levelNumber(a)-levelNumber(b));
    addOptions(genre, songs.map(s => s.genre));
    addOptions(version, songs.map(s => s.version));
    [level,genre,version].forEach((select,i) => {
      select.value = previous[i];
      if (select.selectedIndex < 0) select.selectedIndex = 0;
    });
    byId("library").textContent = countText(songs.length)+" 곡";
  }
  for (const button of byId("regions").children) {
    button.onclick = () => {
      if (region !== button.value) {
        region = button.value;
        try { localStorage.setItem(regionKey,region); } catch {}
        refreshCatalog();
        page = 0;
        if (location.hash === "#search") search();
      }
    };
  }

  const collator = new Intl.Collator("ja", { numeric:true, sensitivity:"base" });
  const sortData = new Map(allSongs.map(song => {
    const reading = (song.reading || song.title).normalize("NFKC").trim();
    const highest = chartsOf(song).filter(({chart}) => chart.level)
      .sort((a,b) => levelNumber(b.chart.level)-levelNumber(a.chart.level))[0];
    return [song,{ reading, highest, level:highest && levelNumber(highest.chart.level) }];
  }));

  function sortSongs(list, key, direction) {
    if (!key) return;
    const first = key === "kana" ? /^[ぁ-ヿ]/ : /^[a-z]/i;
    list.sort((a,b) => {
      const left = sortData.get(a), right = sortData.get(b);
      const tie = collator.compare(left.reading,right.reading) || collator.compare(a.title,b.title);
      if (key === "abc" || key === "kana") {
        const x = key === "abc" ? a.title.normalize("NFKC") : left.reading;
        const y = key === "abc" ? b.title.normalize("NFKC") : right.reading;
        return Number(first.test(y))-Number(first.test(x)) || collator.compare(x,y) || tie;
      }
      const x = key === "level" ? left.level : a[key];
      const y = key === "level" ? right.level : b[key];
      if (!x || !y) return Number(!!y)-Number(!!x) || tie;
      return (direction === "desc" ? y-x : x-y) || tie;
    });
  }

  function search() {
    const q = text(queryInput.value).toLowerCase();
    const filtered = q || level.value || genre.value || version.value;
    byId("reset-search").disabled = !filtered && !sort.value && !availability.value;
    const list = songs.filter(s =>
      (!genre.value || s.genre === genre.value) &&
      (!version.value || s.version === version.value) &&
      (!level.value || chartsOf(s).some(({chart}) => chart.level === level.value)) &&
      (!q || [s.title,s.artist,s.reading].some(v => text(v).toLowerCase().includes(q)))
    );
    const [key,direction] = sort.value.split("-");
    sortSongs(list,key,direction);
    const pages = Math.ceil(list.length/pageSize);
    const scope = availability.selectedOptions[0].textContent;
    statusEl.textContent = regionNames[region]+" · "+scope+" · "+(list.length ? (filtered ? "검색 결과 " : "") + countText(list.length)+"곡" : "조건에 맞는 악곡이 없습니다.");
    byId("pages").render(page+1,pages);
    resultsEl.replaceChildren();
    for (const song of list.slice(page*pageSize,(page+1)*pageSize)) {
      const li = element("li","");
      const button = element("button","");
      const title = highlight(song.title,q);
      if (song.deleted) title.prepend(element("span","삭제곡","removed-badge"));
      if (q && text(song.reading).toLowerCase().includes(q)) title.append(" · ",highlight(song.reading,q));
      const artist = highlight(song.artist || "-",q);
      artist.className = "meta";
      title.append(artist);
      const matches = level.value ? chartsOf(song).filter(({chart}) => chart.level === level.value) : [];
      const { highest, reading } = sortData.get(song);
      if (key === "level" && !level.value && highest) matches.push(highest);
      if (matches.length) title.append(element("span", matches.map(({diff}) => diff.label).join(" · ")+" Lv. "+matches[0].chart.level,"matched-level"));
      if (key === "level" && (!highest || level.value)) title.append(element("small",highest ? "최고 Lv. "+highest.chart.level : "레벨 정보 없음"));
      if (key === "kana" && reading !== song.title && !(q && reading.toLowerCase().includes(q))) title.append(element("small",reading));
      if (key === "added" || key === "intlAdded") {
        const date = song[key]?.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
        title.append(element("small",(key === "added" ? "일본" : "국제판")+" 추가일 · "+(date || "정보 없음")));
      }
      title.append(element("small",[song.genre,song.version,song.removed && song.removed+" 삭제"].filter(Boolean).join(" · ")));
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
        button.append(cover);
      }
      button.append(title);
      if (song === selectedSong) button.setAttribute("aria-current","true");
      button.onclick = () => selectSong(song,matches[0]?.diff.key);
      li.append(button);
      resultsEl.append(li);
    }
    panel.hidden = false;
  }

  function renderSong() {
    const song = selectedSong;
    const jacket = byId("jacket");
    const url = jacketUrl(song);
    jacket.onload = () => { jacket.hidden = false; };
    jacket.onerror = () => { jacket.hidden = true; jacket.removeAttribute("src"); };
    if (url) {
      jacket.hidden = true;
      jacket.alt = song.title + " 자켓";
      jacket.referrerPolicy = "no-referrer";
      jacket.src = url;
    } else {
      jacket.hidden = true;
      jacket.removeAttribute("src");
      jacket.alt = "";
    }
    songTitle.textContent = song.title;
    byId("artist").textContent = song.artist;
    byId("genre").textContent = [edition(song),song.deleted && "삭제곡",song.removed,song.genre,song.version].filter(Boolean).join("  /  ");
    songInfo.replaceChildren(element("small","BPM"),element("b",song.bpm || "-"));
    noteRows.replaceChildren();
    diffButtons.replaceChildren();
    chartsOf(song).forEach(({diff,chart}) => {
      const tr = element("tr","");
      tr.className = diff.key;
      for (const value of [diff.label,chart.level || "-", ...["notes","tap","hold","slide","air","flick"].map(k=>countText(chart[k]))])
        tr.append(element("td",value));
      noteRows.append(tr);
      const button = element("button",diff.label,diff.key);
      button.append(element("b",chart.level || "-"));
      button.onclick = () => selectDiff(diff.key);
      diffButtons.append(button);
    });
    songCard.hidden = false;
    document.querySelector("details.card").hidden = !diffButtons.childElementCount;
  }

  function renderChartLinks(key) {
    const links = window.CHUNI_LINKS;
    const entry = archive.links[selectedSong.archiveId] || links?.[songKeys.get(selectedSong)] || links?.[selectedSong.id];
    const diff = {bas:"bsc", adv:"adv", exp:"exp", mas:"mst", ult:"ult"}[key];
    const labels = {bsc:"BASIC", adv:"ADVANCED", exp:"EXPERT", mst:"MASTER", ult:"ULTIMA"};
    const video = entry?.videos[diff] ? diff : "mst";
    const viewer = entry?.viewer.includes(diff) ? diff : "mst";
    const videoLink = byId("video-link");
    const viewerLink = byId("viewer-link");
    const id = entry?.videos[video];
    videoLink.href = id ? "https://www.youtube.com/watch?v="+id :
      "https://www.youtube.com/@chunithm_humen/search?query="+encodeURIComponent(selectedSong.title);
    videoLink.querySelector("small").textContent = "YouTube · "+(id ? labels[video] : "채널 내 검색");
    viewerLink.href = entry ? "https://sdvx.in/chunithm/_/viewer.php?id="+entry.id+"&diff="+viewer :
      "https://sdvx.in/chunithm.php";
    viewerLink.querySelector("small").textContent = "sdvx.in · "+(entry ? labels[viewer] : "악곡 목록");
    byId("chart-fallback").hidden = !entry || (video === diff && viewer === diff);
    byId("chart-links").hidden = false;
  }

  function selectDiff(key) {
    selectedDiff = key;
    renderChartLinks(key);
    scoreCard.className = "card " + key;
    for (const button of diffButtons.children)
      button.setAttribute("aria-pressed",button.className === selectedDiff);
    const chart = selectedSong.charts[key];
    const total = noteTotal(chart);
    scoreTitle.textContent = DIFFS.find(d=>d.key===key).label + "  Lv." + (chart.level || "-");
    scoreRows.replaceChildren();
    scoreCard.hidden = false;
    byId("mix").hidden = !total;
    if (!total) {
      scoreNote.textContent = "총 노트 수가 없어 점수를 계산할 수 없습니다.";
      return;
    }
    const base = 1000000 / total;
    for (const [label,rate] of [["J-CRITICAL",101],["JUSTICE",100],["ATTACK",50],["MISS",0]]) {
      const box = element("div","");
      const head = element("div",label);
      head.append(element("span",rate+"%"));
      box.append(head,element("b",formatScore(base*rate/100)),element("span",rate===101 ? "기준 점수" : "−"+formatScore(base*(101-rate)/100)));
      scoreRows.append(box);
    }
    scoreNote.textContent = "모든 노트에 같은 점수를 적용합니다. 감점은 J-CRITICAL 기준이며, 각 값은 소수점 둘째 자리까지 반올림합니다.";
    byId("total").textContent = "총 " + countText(total) + "개";
    const bar = byId("bar"), legend = byId("legend");
    bar.replaceChildren();
    legend.replaceChildren();
    let sum = 0;
    for (const {key,label} of NOTE_ROWS) {
      const count = Number(chart[key]) || 0;
      sum += count;
      const percent = count/total*100;
      const segment = element("i","",key);
      segment.style.width = percent+"%";
      bar.append(segment);
      const item = element("div",label,key);
      item.append(element("b",countText(chart[key])),element("span",count ? percent.toFixed(1)+"%" : "—"));
      legend.append(item);
    }
    bar.hidden = sum > total || !sum;
    byId("missing").textContent = sum===total ? "" : "종류별 합계와 총 노트 수가 다릅니다. 대미지와 에어-크러쉬는 개수 데이터가 없습니다.";
  }

  function selectSong(song, difficulty) {
    location.hash = "song/" + encodeURIComponent(songKeys.get(song)) + (difficulty ? "/"+difficulty : "");
  }

  function openSong(song, difficulty) {
    selectedSong = song;

    renderSong();
    const options = chartsOf(song);
    const match = options.find(({diff}) => diff.key === difficulty);
    if (options.length) selectDiff(match ? difficulty : song.charts.mas ? "mas" : options[0].diff.key);
    else scoreCard.hidden = byId("mix").hidden = true;


    recent = [song,...recent.filter(s=>s!==song)].slice(0,5);
    try { localStorage.setItem(historyKey,JSON.stringify(recent.map(s=>songKeys.get(s)))); } catch {}
    renderRecent();


  }

  function renderRecent() {
    const row = byId("recent");
    row.hidden = !recent.length;
    row.replaceChildren(element("small","최근 선택"));
    for (const song of recent) {
      const button = element("button",song.title+" · "+edition(song)+(song.deleted ? " · 삭제곡" : ""));
      button.onclick = () => selectSong(song);
      row.append(button);
    }
  }

  const searchArea = document.querySelector(".search");
  function focusSong() {
    diffButtons.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function showPage() {
    const searching = location.hash === "#search";
    const [route,key,difficulty] = location.hash.split("/");
    const song = route === "#song" ? songsByKey.get(key) : null;
    searchArea.hidden = !searching;
    byId("overview").hidden = searching || !!song;
    byId("overview-detail").hidden = !song;
    byId("chart-links").hidden = true;
    if (song) openSong(song,difficulty);
    else songCard.hidden = scoreCard.hidden = byId("mix").hidden = document.querySelector("details.card").hidden = true;
    document.title = "YOUNINOTE · "+(searching ? "악곡 검색" : song ? song.title+" 노트별 점수" : "CHUNITHM 노트별 점수 확인");
    for (const link of document.querySelectorAll("nav a")) {
      if (link.hash === (searching || song ? "#search" : "#home")) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    }
    window.scrollTo(0,0);
    if (searching && songs.length) {
      search();
      queryInput.focus({preventScroll:true});
      queryInput.select();
    } else if (song) focusSong();
  }
  window.addEventListener("hashchange",showPage);
  refreshCatalog();
  if (!songs.length) {
    panel.hidden = false;
    statusEl.textContent = "곡 데이터를 불러오지 못했습니다.";
    queryInput.disabled = true;
    showPage();
    return;
  }

  renderRecent();

  showPage();
  function restartSearch() { page = 0; search(); }
  queryInput.oninput = restartSearch;
  availability.onchange = () => { refreshCatalog(); restartSearch(); };
  for (const filter of [level,genre,version,sort]) filter.onchange = restartSearch;
  byId("reset-search").onclick = () => {
    queryInput.value = sort.value = "";
    availability.value = "";
    refreshCatalog();
    level.value = genre.value = version.value = "";
    restartSearch();
    queryInput.focus();
  };
  function changePage(number) {
    page = number - 1;
    search();
    window.scrollTo(0,0);
    resultsEl.querySelector("button")?.focus({preventScroll:true});
  }
  byId("pages").onPage = changePage;

  searchArea.onkeydown = e => {
    if (e.target.closest(".filters, .u449")) return;
    if (e.isComposing) return;
    if (e.key==="Escape") {
      e.preventDefault();
      location.hash = "home";
      return;
    }
    if (e.key==="Enter" && e.target===queryInput) resultsEl.querySelector("button")?.click();
    if (!["ArrowDown","ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const items = [queryInput,...resultsEl.querySelectorAll("button")];
    items[(items.indexOf(e.target)+(e.key==="ArrowDown"?1:-1)+items.length)%items.length].focus();
  };
})();






