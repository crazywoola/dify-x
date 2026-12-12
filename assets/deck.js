// Shared by all Dify X decks. Runs after deck-specific markup has been built.
const DifyDeck = (() => {
  const zh = document.documentElement.lang.startsWith("zh");
  const text = (cn, en) => (zh ? cn : en);
  const params = new URLSearchParams(location.search);
  const audience = params.get("present") === "1";
  const preview = window.self !== window.top;
  const requested = params.get("engine");
  const engine =
    !preview &&
    !params.has("view") &&
    !params.has("print-pdf") &&
    ["story", "space"].includes(requested)
      ? requested
      : "classic";
  const base = new URL("engines/", document.currentScript.src);
  const openingHash = location.hash.slice(2);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function start(options) {
    const plugins = new Set([
      RevealNotes,
      RevealZoom,
      ...(options.plugins || []),
    ]);
    const config = {
      ...options,
      plugins: [...plugins],
      controls:
        audience || preview || options.controls === false ? "speaker" : true,
      controlsTutorial: false,
      hash: !preview,
      history: false,
      jumpToSlide: true,
      overview: true,
      preventIframeAutoFocus: true,
      slideNumber: options.slideNumber ?? "c/t",
      zoomKey: "alt",
      scrollActivationWidth:
        audience || preview || params.has("mode") ? 0 : 680,
      scrollLayout: "compact",
      scrollSnap: false,
      scrollProgress: "auto",
      transitionSpeed: "fast",
      pdfSeparateFragments: false,
    };
    if (engine !== "classic") {
      Object.assign(config, {
        scrollActivationWidth: 0,
        transition: "none",
        backgroundTransition: "none",
        controls: "speaker",
        navigationMode: "linear",
        touch: engine !== "story",
        progress: false,
        slideNumber: false,
      });
    }
    if (reduced) {
      config.transition = "none";
      config.backgroundTransition = "none";
      config.autoAnimate = false;
    }
    // data-id must exist before Reveal resolves an incoming named link.
    const leaves = document.querySelectorAll(
      ".reveal .slides section:not(:has(>section))",
    );
    leaves.forEach((slide, index) => {
      slide.dataset.id ||= slide.dataset.slideId || "slide-" + (index + 1);
      const heading = slide.querySelector("h1,h2,h3,.title,.headline");
      const label =
        heading?.innerText.trim() || slide.getAttribute("aria-label");
      if (label) slide.setAttribute("aria-label", label.replace(/\s+/g, " "));
    });
    Reveal.on("ready", () => {
      if (preview || Reveal.isPrintView() || Reveal.isSpeakerNotes()) return;
      const slides = Array.from(leaves);
      // An explicit link should win over a previously saved scroll position.
      const target = slides.find((s) => s.dataset.id === openingHash);
      if (target && Reveal.isScrollView()) goTo(target);
      syncLanguageLinks();
      if (engine !== "classic") {
        mountEngine(slides).catch((error) => {
          console.error("Presentation engine failed to load", error);
          const url = slideURL();
          url.searchParams.delete("engine");
          location.replace(url);
        });
      }
      const toggle = () => changeMode("present", audience ? null : "1");
      Reveal.addKeyBinding(
        {
          keyCode: 65,
          key: "A",
          description: text("切换观众模式", "Toggle audience mode"),
        },
        toggle,
      );
      if (audience) {
        document.body.classList.add("dx-audience");
        return;
      }
      installMenu(slides, toggle);
    });
    return Reveal.initialize(config);
  }

  async function mountEngine(slides) {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("player.css", base);
    const loaded = new Promise((resolve, reject) => {
      sheet.onload = resolve;
      sheet.onerror = reject;
    });
    document.head.append(sheet);
    const [player, driver] = await Promise.all([
      import(new URL("player.js", base)),
      import(new URL(engine + ".js", base)),
      loaded,
    ]);
    player.start({
      engine,
      slides,
      driver,
      text,
      audience,
      reduced,
      openingHash,
      slideTitle,
    });
  }

  function goTo(slide) {
    const { h, v } = Reveal.getIndices(slide);
    Reveal.slide(h, v);
    // Scroll triggers start on fractional pixels. Round into the target page.
    if (Reveal.isScrollView() && (h || v))
      Reveal.getViewportElement().scrollTop += 1;
  }

  function syncLanguageLinks() {
    // Only decks with explicitly paired IDs can safely retain slide position.
    const links = document.querySelectorAll(".lang-switch a,body>nav a[lang]");
    if (engine !== "classic") {
      for (const button of document.querySelectorAll(
        ".language-switch button",
      )) {
        button.onclick = () => {
          const url = new URL(
            button.textContent.trim() === "EN" ? "index_en.html" : "index.html",
            location.href,
          );
          url.searchParams.set("engine", engine);
          location.assign(url);
        };
      }
    }
    function sync() {
      const id = Reveal.getCurrentSlide()?.dataset.slideId;
      links.forEach((link) => {
        if (engine !== "classic") link.search = "?engine=" + engine;
        if (id) link.hash = "/" + id;
      });
    }
    Reveal.on("slidechanged", sync);
    sync();
  }

  function slideURL() {
    const url = new URL(location.href);
    const current = Reveal.getCurrentSlide();
    url.hash = "/" + (current.dataset.id || current.id);
    return url;
  }
  function changeMode(key, value) {
    const url = slideURL();
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    if (value === "scroll") {
      url.searchParams.delete("engine");
      url.searchParams.delete("mode");
    } else {
      url.searchParams.delete("view");
      url.searchParams.set("mode", "slides");
    }
    location.assign(url);
  }

  function slideText(slide) {
    const copy = slide.cloneNode(true);
    copy
      .querySelectorAll("aside,script,style,.notes")
      .forEach((el) => el.remove());
    return copy.textContent.trim().replace(/\s+/g, " ");
  }
  function slideTitle(slide, i, words) {
    return (
      slide.getAttribute("aria-label") ||
      (words ?? slideText(slide)).slice(0, 65) ||
      text("第 " + (i + 1) + " 页", "Slide " + (i + 1))
    );
  }

  function installMenu(slides, toggleAudience) {
    const opener = document.createElement("button");
    opener.className = "dx-menu";
    opener.title = text("目录与播放选项 (M)", "Contents and playback (M)");
    opener.setAttribute("aria-label", opener.title);
    opener.setAttribute("aria-haspopup", "dialog");
    opener.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12"/></svg>';
    const dialog = document.createElement("dialog");
    dialog.className = "dx-dialog";
    dialog.setAttribute("aria-labelledby", "dx-title");
    dialog.innerHTML = `
      <header><strong id="dx-title">${text("演示目录", "Slide navigator")}</strong><button data-close aria-label="${text("关闭", "Close")}">×</button></header>
      <div class="dx-engines">
        <a data-engine="story">${text("01 滚动叙事", "01 Story")}</a>
        <a data-engine="space">${text("02 三维画布", "02 Space")}</a>
        <a data-engine="classic">${text("经典放映", "Classic")}</a>
      </div>
      <input type="search" autofocus aria-label="${text("搜索幻灯片", "Search slides")}" placeholder="${text("输入页码、标题或正文关键词", "Find a slide by number, title or text")}">
      <div class="dx-results"></div>
      <div class="dx-actions">
        <button data-copy>${text("复制本页链接", "Copy slide link")}</button>
        <button data-view></button>
        <button data-overview>${engine === "space" ? text("三维全景", "Spatial canvas") : text("缩略图总览", "Overview")} <kbd>O</kbd></button>
        <button data-notes>${text("演讲者视图", "Speaker view")} <kbd>S</kbd></button>
        <button data-audience>${text("观众模式", "Audience view")} <kbd>A</kbd></button>
        <a href="../?lang=${zh ? "zh" : "en"}&engine=${engine}">${text("返回演示库", "Back to library")}</a>
      </div>
      <footer>${text("按 A 退出观众模式 · Alt + 单击放大", "A exits audience view · Alt + click to zoom")}</footer>`;
    document.body.append(opener, dialog);
    const get = (selector) => dialog.querySelector(selector);
    const input = get("input");
    const list = get(".dx-results");
    const languageLink = document.querySelector(
      ".lang-switch,.language-switch,body>nav a[lang]",
    );
    if (languageLink) {
      const language = document.createElement("a");
      language.textContent = text("English", "中文");
      language.href = text("index_en.html", "index.html");
      language.dataset.language = "";
      get(".dx-actions").append(language);
    }
    const rows = slides.map((s, i) => {
      const words = slideText(s);
      const title = slideTitle(s, i, words);
      const row = document.createElement("button");
      const num = document.createElement("span");
      num.textContent = String(i + 1).padStart(2, "0");
      row.append(num, title);
      row.onclick = () => {
        dialog.close();
        // Deactivating scroll view replaces all section nodes.
        const live = document.querySelector(
          '.reveal section[data-id="' + CSS.escape(s.dataset.id) + '"]',
        );
        if (live) {
          goTo(live);
          document.dispatchEvent(new Event("dx-focus"));
        }
      };
      list.append(row);
      return { row, s, search: (title + " " + words).toLowerCase() };
    });
    const empty = document.createElement("p");
    empty.textContent = text("没有匹配的页面", "No matching slides");
    list.append(empty);
    function filter() {
      const q = input.value.trim().toLowerCase();
      rows.forEach(({ row, search }, i) => {
        row.hidden = /^\d+$/.test(q)
          ? Number(q) !== i + 1
          : !search.includes(q);
      });
      empty.hidden = rows.some(({ row }) => !row.hidden);
    }
    input.oninput = filter;
    dialog.onkeydown = (e) => {
      e.stopPropagation();
      const visible = rows.filter(({ row }) => !row.hidden);
      if (!visible.length) return;
      if (e.target === input && e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        visible[0].row.click();
      }
      if (
        (e.target === input || list.contains(e.target)) &&
        ["ArrowDown", "ArrowUp"].includes(e.key)
      ) {
        e.preventDefault();
        const pos = visible.findIndex(({ row }) => row === e.target);
        const next = pos + (e.key === "ArrowDown" ? 1 : -1);
        if (next < 0) input.focus();
        else visible[Math.min(next, visible.length - 1)].row.focus();
      }
    };
    function open() {
      if (dialog.open || Reveal.isPaused()) return;
      if (Reveal.isOverview()) Reveal.toggleOverview(false);
      const scroll = Reveal.isScrollView();
      get("[data-view]").textContent = scroll
        ? text("逐页放映", "Slide view")
        : text("连续阅读", "Scroll view");
      get("[data-overview]").hidden = scroll;
      get("[data-notes]").hidden = scroll;
      input.value = "";
      filter();
      for (const link of dialog.querySelectorAll("[data-engine]")) {
        const id = link.dataset.engine;
        const url = slideURL();
        url.searchParams.delete("view");
        url.searchParams.delete("mode");
        if (id === "classic") url.searchParams.delete("engine");
        else url.searchParams.set("engine", id);
        link.href = url;
        link.setAttribute(
          "aria-current",
          id === engine && !scroll ? "true" : "false",
        );
      }
      const current = Reveal.getCurrentSlide();
      const language = get("[data-language]");
      if (language && engine !== "classic")
        language.search = "?engine=" + engine;
      if (language)
        language.hash = current.dataset.slideId
          ? "/" + current.dataset.slideId
          : "";
      rows.forEach(({ row, s }) =>
        row.setAttribute(
          "aria-current",
          s.dataset.id === current.dataset.id ? "page" : "false",
        ),
      );
      dialog.showModal();
      list
        .querySelector("[aria-current=page]")
        ?.scrollIntoView({ block: "center" });
    }
    opener.onclick = open;
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    });
    get("[data-close]").onclick = () => dialog.close();
    get("[data-view]").onclick = () =>
      changeMode("view", Reveal.isScrollView() ? null : "scroll");
    get("[data-overview]").onclick = () => {
      dialog.close();
      if (engine === "space") document.dispatchEvent(new Event("dx-map"));
      else Reveal.toggleOverview(true);
    };
    get("[data-audience]").onclick = toggleAudience;
    get("[data-notes]").onclick = () => {
      dialog.close();
      Reveal.getPlugin("notes").open();
    };
    const copy = get("[data-copy]");
    copy.onclick = async () => {
      const label = copy.textContent;
      try {
        await navigator.clipboard.writeText(slideURL().href);
        copy.textContent = text("已复制", "Copied");
        copy.disabled = true;
        setTimeout(() => {
          copy.textContent = label;
          copy.disabled = false;
        }, 1300);
      } catch {
        window.prompt(text("复制链接", "Copy link"), slideURL().href);
      }
    };
    Reveal.addKeyBinding(
      { keyCode: 77, key: "M", description: opener.title },
      open,
    );
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
        input.select();
      }
    });
  }
  return { start };
})();
