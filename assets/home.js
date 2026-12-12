const $ = (selector) => document.querySelector(selector);
const search = $("input");
const results = $("#results");
const params = new URLSearchParams(location.search);
let saved;
try {
  saved = localStorage.getItem("difyx.lang");
} catch {}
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

// A family of curves draws the landscape without an animation loop.
function landscape() {
  let paths = "";
  for (let i = 0; i < 82; i++) {
    const t = i / 81;
    paths +=
      '<path d="M0 ' +
      (220 + 115 * t) +
      " C180 " +
      (360 - 230 * t) +
      " 235 " +
      (-150 + 590 * t) +
      " 440 " +
      (135 + 125 * t) +
      " S690 " +
      (300 - 430 * t) +
      " 840 " +
      (25 + 180 * t) +
      '"/>';
  }
  $("#wave").innerHTML =
    '<g fill="none" stroke="#164bff" stroke-width="1.1">' + paths + "</g>";
}

const colors = [
  ["#1838e8", "#a4eaff"],
  ["#102e39", "#54efbb"],
  ["#ff6639", "#ffeaa1"],
  ["#602fde", "#e5bfff"],
  ["#ffce44", "#22244a"],
  ["#ceecff", "#1254fe"],
];
function artwork(i) {
  const [bg, fg] = colors[i % colors.length];
  let shapes = "";
  for (let n = 0; n < 14; n++) {
    shapes += [
      `<circle cx="${36 + n * 7}" cy="50" r="38"/>`,
      `<rect x="44" y="13" width="74" height="74" transform="rotate(${n * 5} 81 50)"/>`,
      `<path d="M-5 ${n * 7 + 20} Q45 ${n * 7 - 55} 80 ${n * 7 + 5} T175 ${n * 7 - 12}"/>`,
      `<ellipse cx="82" cy="50" rx="68" ry="20" transform="rotate(${n * 13} 82 50)"/>`,
    ][i % 4];
  }
  return `<div class="art" style="background:${bg}"><svg aria-hidden="true" viewBox="0 0 165 100" preserveAspectRatio="xMidYMid slice"><g stroke="${fg}" stroke-width="1.7" fill="none">${shapes}</g></svg></div>`;
}

function render() {
  const words = search.value.toLowerCase().trim().split(/\s+/);
  let count = 0;
  results.replaceChildren();
  decks.forEach((d, i) => {
    if (category !== "all" && d.category !== category) return;
    const haystack = [...Object.values(d), ...groups[d.category]]
      .join(" ")
      .toLowerCase();
    if (!words.every((word) => haystack.includes(word))) return;
    const link = document.createElement("a");
    const onlyEn = d.englishOnly;
    link.href = d.id + "/" + (zh || onlyEn ? "index.html" : "index_en.html");
    link.className = "entry";
    link.innerHTML =
      artwork(i) +
      `<div><div class="meta"><b>${tr(...groups[d.category])}</b>${d.label}${onlyEn ? tr(" · 仅英文", " · EN only") : ""}</div><h3>${tr(d.titleZh, d.titleEn)}</h3><p>${tr(d.summaryZh, d.summaryEn)}</p></div><span class="arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20 20 4M5 4h15v15"/></svg></span>`;
    results.append(link);
    count++;
  });
  $("#status").textContent = count
    ? tr(
        count + " 份演示",
        count + (count === 1 ? " PRESENTATION" : " PRESENTATIONS"),
      )
    : tr("没有匹配的演示", "No matching presentations");
  if (!count) {
    const reset = document.createElement("button");
    reset.className = "reset";
    reset.textContent = tr("清除搜索和筛选", "Clear search and filters");
    reset.onclick = () => {
      search.value = "";
      category = "all";
      update();
      search.focus();
    };
    results.append(reset);
  }
}

function setGrid(value) {
  grid = value;
  results.classList.toggle("grid", grid);
  $("#grid").setAttribute("aria-pressed", grid);
  $("#list").setAttribute("aria-pressed", !grid);
}

function update() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("h1").textContent = tr("演讲与工作坊", "Talks & Workshops");
  document.title = "Dify X · " + $("h1").textContent;
  $("#intro").textContent = tr(
    "从搭建第一个工作流到部署企业 Agent，探索 Dify 技术分享、行业案例与实战教程。",
    "Explore Dify through case studies and hands-on guides, from your first workflow to production AI agents.",
  );
  $("#lang span").textContent = tr("English", "中文");
  search.placeholder = tr("搜索标题、主题或伙伴", "Search presentations");
  search.setAttribute("aria-label", search.placeholder);
  $("#list").ariaLabel = $("#list").title = tr("列表", "List");
  $("#grid").ariaLabel = $("#grid").title = tr("网格", "Grid");
  $("#top").textContent = tr("回到顶部 ↑", "Back to top ↑");
  $("#help").textContent = $("dialog h2").textContent = tr(
    "快捷键",
    "Shortcuts",
  );
  $("dialog p").textContent = tr(
    "/ 或 Ctrl/⌘ K　搜索\n1 / 2　列表 / 网格\nJ / K　下一份 / 上一份\nL　切换语言\nEsc　退出搜索或关闭帮助",
    "/ or Ctrl/⌘ K    Search\n1 / 2    List / grid\nJ / K    Next / previous deck\nL    Switch language\nEsc    Leave search or close help",
  );
  $("nav").replaceChildren();
  for (const [key, names] of Object.entries(groups)) {
    const button = document.createElement("button");
    button.textContent = tr(...names);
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
$("#help").onclick = () => $("dialog").showModal();
search.oninput = render;
document.addEventListener("keydown", (e) => {
  if ($("dialog").open || e.isComposing || e.altKey) return;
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
landscape();
setGrid(false);
update();
