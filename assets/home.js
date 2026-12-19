const $ = (selector) => document.querySelector(selector);
const search = $("input");
const results = $("#results");
const params = new URLSearchParams(location.search);
const engineLabels = {
  story: ["滚动叙事", "Story"],
  space: ["三维画布", "Space"],
  classic: ["经典", "Classic"],
};
let engine = "story";
let saved;
try {
  const preference = localStorage.getItem("difyx.engine");
  if (Object.hasOwn(engineLabels, preference)) engine = preference;
  saved = localStorage.getItem("difyx.lang");
} catch {}
if (Object.hasOwn(engineLabels, params.get("engine")))
  engine = params.get("engine");
let zh =
  ([params.get("lang"), saved].find((value) => ["en", "zh"].includes(value)) ||
    navigator.language.slice(0, 2)) === "zh";
let category = "all",
  grid = false;
const tr = (cn, en) => (zh ? cn : en);
const groups = {
  all: ["全部", "All"],
  platform: ["平台技术", "Platform"],
  customer: ["行业案例", "Case studies"],
  workshop: ["工作坊", "Workshops"],
  notes: ["实践笔记", "Field notes"],
};

// Each deck uses a matching illustration in the shared SVG sprite.
const palette = [
  ["#dfd6ff", "#8062f5"],
  ["#ffdbbe", "#ff773d"],
  ["#bdeedc", "#29bd95"],
  ["#c4e5ff", "#2271f4"],
  ["#ffe9a7", "#eb7945"],
  ["#ffd6e5", "#ea6391"],
  ["#d0ddff", "#4167f1"],
  ["#fee1cc", "#ff7444"],
  ["#dbd5ff", "#7757ec"],
  ["#ffde92", "#fd6542"],
  ["#b4e3ff", "#135af0"],
  ["#c0eed2", "#27ae80"],
  ["#c7f2f4", "#16adac"],
  ["#ffd6e7", "#db5b87"],
  ["#e8dcff", "#775bec"],
  ["#ffdfb7", "#ea723d"],
  ["#c4e6ff", "#2978fa"],
];
const savedButton = $("#saved");
const preview = $("#preview");
let savedOnly = false;
let favorites = new Set();
try {
  const ids = JSON.parse(localStorage.getItem("difyx.saved"));
  favorites = new Set(
    decks.filter((d) => ids?.includes(d.id)).map((d) => d.id),
  );
} catch {}

function refreshSaved() {
  savedButton.setAttribute("aria-pressed", savedOnly);
  const title = tr("我的收藏", "Saved");
  $("#saved span").textContent = title;
  $("#saved b").textContent = favorites.size;
  savedButton.ariaLabel = title + " " + favorites.size;
}

function saveLabel(button, d) {
  const active = favorites.has(d.id);
  button.setAttribute("aria-pressed", active);
  button.title = active
    ? tr("取消收藏", "Remove bookmark")
    : tr("收藏", "Save");
  button.ariaLabel = button.title + " · " + tr(d.titleZh, d.titleEn);
}

// Give each deck its desktop layout, including on narrow screens.
const stage = $("#stage");
new ResizeObserver(([entry]) => {
  stage.style.setProperty("--scale", entry.contentRect.width / 1440);
}).observe(stage);

const pager = $("#pager");
const previous = $("#previous");
const next = $("#next");

function connectSlides(frame) {
  const slides = frame.contentWindow.Reveal;
  if (!slides?.isReady) return;
  function ready() {
    if (!stage.contains(frame)) return;
    // Keep preview navigation out of the enclosing page's history.
    slides.configure({ hash: false, history: false });
    pager.hidden = false;
    previous.onclick = () => slides.prev();
    next.onclick = () => slides.next();
    preview.onkeydown = (event) => {
      if (event.key === "ArrowLeft") slides.prev();
      if (event.key === "ArrowRight") slides.next();
    };
    function sync(event) {
      if (!stage.contains(frame)) return;
      const number = slides.getSlides().indexOf(slides.getCurrentSlide()) + 1;
      $("#slideNumber").textContent = number + " / " + slides.getTotalSlides();
      // A fresh Space preview opens the map. Only link to a particular
      // slide and fragment once the visitor navigates within the preview.
      if (event) {
        const path = slides.getSlidePath();
        $(".detail a").hash = path === "/" ? "/0" : path;
      }
      const fragments = slides.availableFragments();
      previous.disabled = slides.isFirstSlide() && !fragments.prev;
      next.disabled = slides.isLastSlide() && !fragments.next;
    }
    for (const event of ["slidechanged", "fragmentshown", "fragmenthidden"])
      slides.on(event, sync);
    sync();
  }
  if (slides.isReady()) ready();
  else slides.on("ready", ready);
}

function showPreview(link, d) {
  const frame = document.createElement("iframe");
  frame.title = $("#previewTitle").textContent = tr(d.titleZh, d.titleEn);
  previous.ariaLabel = tr("上一页", "Previous slide");
  next.ariaLabel = tr("下一页", "Next slide");
  frame.onload = () => {
    if (!stage.contains(frame)) return;
    connectSlides(frame);
    frame.contentDocument?.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") preview.close();
      },
      true,
    );
  };
  frame.src = link.href;
  stage.replaceChildren(frame);
  $(".detail p").textContent = tr(d.summaryZh, d.summaryEn);
  $(".detail a").href = link.href;
  $(".detail a span").textContent = tr("打开演示", "Open presentation");
  preview.showModal();
}
preview.onclose = () => {
  stage.replaceChildren();
  pager.hidden = true;
  previous.onclick = next.onclick = preview.onkeydown = null;
};
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      dialog.close();
  };
}

function engineQuery() {
  return engine === "classic" ? "" : "?engine=" + engine;
}

function card(d, i, position) {
  const item = document.createElement("article");
  const [paper, color] = palette[i % palette.length];
  item.style.setProperty("--delay", Math.min(position, 5) * 35 + "ms");
  item.style.setProperty("--paper", paper);
  item.style.setProperty("--color", color);
  item.innerHTML = `
 <a class="entry">
 <span class="art"><svg aria-hidden="true" viewBox="0 0 400 240"><use href="assets/library/covers.svg#${d.id}"/></svg></span>
 <div><div class="meta"><b>${tr(...groups[d.category])}</b>${d.label}${d.englishOnly ? tr(" · 仅英文", " · EN only") : ""}</div>
 <h3>${tr(d.titleZh, d.titleEn)}</h3>
 <p>${tr(d.summaryZh, d.summaryEn)}</p></div>
 </a>
 <button class="peek"><svg><use href="#eye"/></svg><span>${tr("预览", "Preview")}</span></button>
 <button class="save"><svg><use href="#bookmark"/></svg></button>`;
  const link = item.querySelector("a");
  link.href =
    d.id +
    "/" +
    (zh || d.englishOnly ? "index.html" : "index_en.html") +
    engineQuery();
  const peek = item.querySelector(".peek");
  peek.title = peek.ariaLabel =
    tr("预览", "Preview") + " · " + tr(d.titleZh, d.titleEn);
  peek.onclick = () => showPreview(link, d);
  const button = item.querySelector(".save");
  saveLabel(button, d);
  button.onclick = () => {
    if (favorites.has(d.id)) favorites.delete(d.id);
    else favorites.add(d.id);
    try {
      localStorage.setItem("difyx.saved", JSON.stringify([...favorites]));
    } catch {}
    refreshSaved();
    saveLabel(button, d);
    if (savedOnly) {
      render();
      const buttons = results.querySelectorAll(".save");
      (buttons[position] || buttons[position - 1] || $(".reset")).focus({
        preventScroll: true,
      });
    }
  };
  return item;
}

function render() {
  const words = search.value.toLowerCase().trim().split(/\s+/);
  let count = 0;
  results.replaceChildren();
  decks.forEach((d, i) => {
    if (savedOnly && !favorites.has(d.id)) return;
    if (category !== "all" && d.category !== category) return;
    const haystack = [...Object.values(d), ...groups[d.category]]
      .join(" ")
      .toLowerCase();
    if (words.every((word) => haystack.includes(word)))
      results.append(card(d, i, count++));
  });
  $("#status").textContent =
    (savedOnly ? tr("已收藏 · ", "Saved · ") : "") +
    tr(
      count + " 份演示",
      count + (count === 1 ? " presentation" : " presentations"),
    );
  if (!count) {
    const empty = savedOnly && !favorites.size;
    results.innerHTML = `<div class="empty"><h3>${empty ? tr("还没有收藏", "No saved presentations yet") : tr("没有匹配的演示", "No matching presentations")}</h3>
 <p>${empty ? tr("点击封面上的书签，保存在当前浏览器中。", "Use the bookmark on a cover to save it in this browser.") : tr("换个关键词，或清除筛选条件。", "Try another keyword or clear your filters.")}</p>
 <button class="reset">${tr("浏览全部演示", "Browse all presentations")}</button></div>`;
    $(".reset").onclick = () => {
      search.value = "";
      category = "all";
      savedOnly = false;
      update();
      search.focus();
    };
  }
}
savedButton.onclick = () => {
  savedOnly = !savedOnly;
  refreshSaved();
  render();
};

function setGrid(value) {
  grid = value;
  try {
    localStorage.setItem("difyx.view", grid ? "grid" : "list");
  } catch {}
  results.classList.toggle("grid", grid);
  $("#grid").setAttribute("aria-pressed", grid);
  $("#list").setAttribute("aria-pressed", !grid);
}

function updateEngines() {
  $("#engines").ariaLabel = tr("演示引擎", "Playback engine");
  for (const button of $("#engines").children) {
    const id = button.dataset.engine;
    button.querySelector("span").textContent = tr(...engineLabels[id]);
    button.setAttribute("aria-pressed", id === engine);
    button.onclick = () => {
      if (engine === id) return;
      engine = id;
      try {
        localStorage.setItem("difyx.engine", id);
      } catch {}
      params.set("engine", id);
      history.replaceState(null, "", "?" + params + location.hash);
      for (const option of $("#engines").children)
        option.setAttribute("aria-pressed", option === button);
      for (const link of results.querySelectorAll(".entry"))
        link.search = engineQuery();
    };
  }
}
function update() {
  updateEngines();
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("h1").textContent = tr("演讲与工作坊", "Talks & Workshops");
  document.title = "Dify X · " + $("h1").textContent;
  $("#intro").textContent = tr(
    "探索 Dify 技术分享、行业案例与动手实践。",
    "Explore Dify with technical talks, case studies and hands-on guides.",
  );
  $("#lang span").textContent = tr("English", "中文");
  search.placeholder = tr("搜索标题、主题或伙伴", "Search presentations");
  search.setAttribute("aria-label", search.placeholder);
  $("#list").ariaLabel = $("#list").title = tr("列表", "List");
  $("#grid").ariaLabel = $("#grid").title = tr("网格", "Grid");
  $("#top").textContent = tr("回到顶部 ↑", "Back to top ↑");
  $("#help").textContent = $("#keysTitle").textContent = tr(
    "快捷键",
    "Shortcuts",
  );
  $("#keys p").textContent = tr(
    "/ 或 Ctrl/⌘ K　搜索\n1 / 2　列表 / 网格\nJ / K　下一份 / 上一份\nL　切换语言\nEsc　退出搜索或关闭帮助",
    "/ or Ctrl/⌘ K    Search\n1 / 2    List / grid\nJ / K    Next / previous deck\nL    Switch language\nEsc    Leave search or close help",
  );
  refreshSaved();
  document
    .querySelectorAll("dialog form button")
    .forEach((btn) => (btn.ariaLabel = tr("关闭", "Close")));
  $("nav").replaceChildren();
  for (const [key, names] of Object.entries(groups)) {
    const button = document.createElement("button");
    button.textContent = tr(...names);
    if (!zh && (key === "customer" || key === "notes")) {
      const short = key === "customer" ? "Cases" : "Notes";
      button.innerHTML = `<span>${names[1]}</span><span class="compact">${short}</span>`;
    }
    button.setAttribute("aria-pressed", key === category);
    button.onclick = () => {
      category = key;
      for (const item of $("nav").children)
        item.setAttribute("aria-pressed", item === button);
      render();
    };
    $("nav").append(button);
  }
  render();
}
$("#lang").onclick = () => {
  zh = !zh;
  const lang = zh ? "zh" : "en";
  try {
    localStorage.setItem("difyx.lang", lang);
  } catch {}
  if (params.has("lang")) {
    params.set("lang", lang);
    history.replaceState(null, "", "?" + params + location.hash);
  }
  update();
};
$("#grid").onclick = () => setGrid(true);
$("#list").onclick = () => setGrid(false);
$("#help").onclick = () => $("#keys").showModal();
search.oninput = render;
document.addEventListener("keydown", (e) => {
  if ($("dialog[open]") || e.isComposing || e.altKey) return;
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && key === "k") {
    e.preventDefault();
    search.select();
    return;
  }
  if (e.ctrlKey || e.metaKey) return;
  if (e.target === search) {
    if (key === "escape") {
      search.value = "";
      render();
      search.blur();
    }
    if (key === "enter") $(".entry")?.focus();
    return;
  }
  if (key === "/") {
    e.preventDefault();
    search.focus();
  }
  if (key === "l") $("#lang").click();
  if (key === "?") $("#help").click();
  if (["1", "2"].includes(key)) setGrid(key === "2");
  if (["j", "k"].includes(key)) {
    const links = [...results.querySelectorAll("a")];
    const current = links.indexOf(document.activeElement);
    links[current < 0 ? 0 : current + (key === "j" ? 1 : -1)]?.focus();
  }
});
let initialGrid = true;
try {
  initialGrid = localStorage.getItem("difyx.view") !== "list";
} catch {}
setGrid(initialGrid);
update();
