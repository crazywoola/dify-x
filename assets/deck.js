// Shared by all Dify X decks. Runs after deck-specific markup has been built.
const DifyDeck = (() => {
  const zh = document.documentElement.lang.startsWith("zh");
  const text = (cn, en) => (zh ? cn : en);
  const params = new URLSearchParams(location.search);
  let audience = params.get("present") === "1";
  const preview = window.self !== window.top;
  const requested = params.get("engine");
  let engine =
    !preview &&
    !params.has("view") &&
    !params.has("print-pdf") &&
    !params.has("receiver") &&
    ["story", "space"].includes(requested)
      ? requested
      : "classic";
  const base = new URL("engines/", document.currentScript.src);
  const openingHash = location.hash.slice(2);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const root = document.documentElement;
  const startOnMap = engine === "space" && !openingHash && !audience;

  let classic,
    sheetReady,
    unmount,
    revision = 0;

  // All preview surfaces share one local sheet for this deck and language.
  // Titles and keyboard navigation remain available if it hasn't been built.
  const columns = 5;
  let sheet, rows, originals;
  function loadPreviews() {
    if (sheet) return sheet;
    if (originals) {
      root.classList.add("dx-thumbnails");
      return Promise.resolve(true);
    }
    root.classList.add("dx-loading-previews");
    const folder = new URL(".", location.href).pathname.split("/").at(-2);
    const page = location.pathname.endsWith("index_en.html")
      ? "index_en"
      : "index";
    const image = new Image();
    image.src = new URL("../thumbnails/" + folder + "-" + page + ".webp", base);
    sheet = image
      .decode()
      .then(() => {
        if (
          image.naturalWidth !== 400 * columns ||
          image.naturalHeight !== 225 * rows
        )
          return false;
        root.style.setProperty("--dx-sheet", 'url("' + image.src + '")');
        root.style.setProperty(
          "--dx-grid",
          columns * 100 + "% " + rows * 100 + "%",
        );
        root.classList.add("dx-thumbnails");
        return true;
      })
      .catch(() => false)
      .finally(() => root.classList.remove("dx-loading-previews"));
    return sheet;
  }
  function previewTile(i, el = document.createElement("i")) {
    el.classList.add("dx-thumb");
    el.setAttribute("aria-hidden", "true");
    if (originals) {
      el.style.backgroundSize = "contain";
      el.style.backgroundPosition = "center";
      el.style.backgroundImage = 'url("' + originals[i] + '")';
      return el;
    }
    const x = (i % columns) / (columns - 1);
    const y = Math.floor(i / columns) / Math.max(1, rows - 1);
    el.style.backgroundPosition = x * 100 + "% " + y * 100 + "%";
    return el;
  }

  function settings(id) {
    if (id === "classic" || id === "scroll")
      return {
        ...classic,
        view: id === "scroll" ? "scroll" : null,
        touch: id !== "scroll" && classic.touch,
        scrollActivationWidth: 0,
      };
    return {
      view: null,
      scrollActivationWidth: 0,
      transition: "none",
      backgroundTransition: "none",
      controls: "speaker",
      navigationMode: "linear",
      touch: id === "space",
      mouseWheel: false,
      progress: false,
      slideNumber: false,
      autoAnimate: false,
    };
  }

  function start(options) {
    const plugins = new Set([
      RevealNotes,
      RevealZoom,
      ...(options.plugins || []),
    ]);
    const config = {
      ...options,
      plugins: [...plugins],
      controls: preview || options.controls === false ? "speaker" : true,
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
    if (reduced) {
      config.transition = "none";
      config.backgroundTransition = "none";
      config.autoAnimate = false;
    }
    // Only restore the Reveal options that playback engines override.
    classic = {
      transition: "slide",
      backgroundTransition: "fade",
      navigationMode: "default",
      touch: true,
      mouseWheel: false,
      progress: true,
      autoAnimate: true,
      controls: config.controls,
      slideNumber: config.slideNumber,
    };
    for (const key of Object.keys(classic))
      classic[key] = config[key] ?? classic[key];
    if (engine !== "classic") Object.assign(config, settings(engine));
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
      if (startOnMap) root.classList.add("dx-loading-map");
      document.body.classList.toggle("dx-audience", audience);
      const slides = Array.from(leaves);
      rows = Math.ceil(slides.length / columns);
      if (
        slides.every(
          (s) =>
            s.dataset.backgroundImage && s.dataset.backgroundSize === "contain",
        )
      ) {
        originals = slides.map(
          (s) => new URL(s.dataset.backgroundImage, location.href).href,
        );
      }
      if (startOnMap) loadPreviews();
      // An explicit link should win over a previously saved scroll position.
      const [title, fragment] = openingHash.split("/");
      const target = slides.find((s) => s.dataset.id === title);
      if (target && Reveal.isScrollView()) goTo(target, Number(fragment));
      syncLanguageLinks();
      if (engine !== "classic") switchEngine(engine, true);
      else root.dataset.engine = "classic";
      function setAudience(active) {
        audience = active;
        document.querySelector(".dx-dialog[open]")?.close();
        if (Reveal.isOverview()) Reveal.toggleOverview(false);
        document.dispatchEvent(new Event("dx-focus"));
        document.body.classList.toggle("dx-audience", active);
      }
      // Keep a single temporary entry so a tablet's Back gesture can
      // exit audience mode without walking back through slide changes.
      let audienceEntry = false;
      function toggle() {
        if (Reveal.isScrollView()) switchEngine("classic");
        const url = slideURL();
        if (audience) {
          if (audienceEntry) {
            history.back();
            return;
          }
          url.searchParams.delete("present");
          history.replaceState(history.state, "", url);
        } else {
          history.replaceState(history.state, "", url);
          url.searchParams.set("present", "1");
          history.pushState(null, "", url);
          audienceEntry = true;
        }
        setAudience(!audience);
      }
      window.addEventListener("popstate", () => {
        const active =
          new URLSearchParams(location.search).get("present") === "1";
        if (active === audience) return;
        audienceEntry = active;
        history.replaceState(history.state, "", slideURL());
        setAudience(active);
      });
      Reveal.addKeyBinding(
        {
          keyCode: 65,
          key: "A",
          description: text("切换观众模式", "Toggle audience mode"),
        },
        toggle,
      );
      installMenu(slides, toggle);
    });
    return Reveal.initialize(config);
  }

  function loadStyles() {
    return new Promise((resolve, reject) => {
      const sheet = document.createElement("link");
      sheet.rel = "stylesheet";
      sheet.href = new URL("player.css", base);
      sheet.onload = resolve;
      sheet.onerror = () => {
        sheet.remove();
        sheetReady = null;
        reject(new Error("Player styles unavailable"));
      };
      document.head.append(sheet);
    });
  }

  function engineURL(id) {
    const url = slideURL();
    for (const key of ["view", "mode", "engine"]) url.searchParams.delete(key);
    if (id === "scroll") url.searchParams.set("view", "scroll");
    else if (id === "classic") url.searchParams.set("mode", "slides");
    else url.searchParams.set("engine", id);
    return url;
  }

  // Keep the live slide on screen while loading the next driver. Only the
  // last request may commit, and all teardown/setup runs in the same frame.
  async function switchEngine(id, initial = false) {
    const version = ++revision;
    const reader = id === "scroll";
    const next = reader ? "classic" : id;
    const current = Reveal.isScrollView() ? "scroll" : engine;
    if (!initial && current === id && (next === "classic" || unmount)) {
      root.classList.remove("dx-switching");
      return;
    }
    root.classList.add("dx-switching");
    let player, driver;
    try {
      if (next !== "classic") {
        [player, driver] = await Promise.all([
          import(new URL("player.js", base)),
          import(new URL(next + ".js", base)),
          (sheetReady ??= loadStyles()),
        ]);
      }
      if (version !== revision) return;
      if (Reveal.isOverview()) Reveal.toggleOverview(false);
      const { h, v, f } = Reveal.getIndices();
      const slide = Reveal.getCurrentSlide();
      const url = engineURL(id);
      unmount?.();
      unmount = undefined;
      engine = next;
      if (!initial) {
        history.replaceState(history.state, "", url);
        Reveal.configure(settings(id));
        if (reader) {
          Reveal.toggleScrollView(true);
          goTo(slide, f);
        } else if (current === "scroll") {
          // Reveal regenerates section elements when leaving its scroll view.
          Reveal.toggleScrollView(false);
          Reveal.slide(h, v, f);
        }
      }
      if (player)
        unmount = player.start({
          engine,
          slides: Reveal.getSlides(),
          driver,
          text,
          reduced,
          slideTitle,
          previewTile,
          loadPreviews,
          startOnMap: initial && startOnMap && !h && !v && !(f >= 0),
          switchEngine,
        });
      root.dataset.engine = engine;
      if (!initial && !reader && current !== "scroll") {
        try {
          localStorage.setItem("difyx.engine", engine);
        } catch {}
      }
    } catch (error) {
      if (version !== revision) return;
      console.error("Presentation engine failed to load", error);
      // A failed download leaves the running player untouched.
      if (initial || (!unmount && engine !== "classic")) {
        engine = "classic";
        history.replaceState(history.state, "", engineURL(engine));
        Reveal.configure(settings(engine));
        root.dataset.engine = engine;
      }
      const notice = document.createElement("div");
      notice.className = "dx-notice";
      notice.setAttribute("role", "status");
      notice.textContent = text(
        "引擎加载失败，已保留当前页。",
        "Couldn’t load that engine. Your slide is still open.",
      );
      document.body.append(notice);
      setTimeout(() => notice.remove(), 3000);
    } finally {
      if (version === revision) {
        root.classList.remove("dx-loading-map", "dx-switching");
        document.dispatchEvent(new Event("dx-engine"));
      }
    }
  }

  function goTo(slide, fragment) {
    const { h, v } = Reveal.getIndices(slide);
    Reveal.slide(h, v);
    if (!Reveal.isScrollView()) return;
    const viewport = Reveal.getViewportElement();
    // Reveal uses viewport top to select a page and viewport center to select
    // a fragment. Aim inside both ranges instead of landing on a boundary.
    const group = slide
      .closest(".scroll-page")
      ?.querySelectorAll(".scroll-snap-point");
    if (group?.length > 1 && Number.isInteger(fragment)) {
      const stops = [...viewport.querySelectorAll(".scroll-snap-point")];
      const page = stops.indexOf(group[0]);
      const offset =
        page + Math.max(0, Math.min(fragment + 1, group.length - 1));
      const top =
        ((offset + 0.5) * viewport.scrollHeight) / stops.length -
        viewport.clientHeight / 2;
      const stride =
        (viewport.scrollHeight - viewport.clientHeight) / stops.length;
      viewport.scrollTop = Math.max(
        page * stride + 1,
        Math.min(top, (page + group.length) * stride - 1),
      );
    } else if (h || v) viewport.scrollTop += 1;
  }

  function syncLanguageLinks() {
    // Only decks with explicitly paired IDs can safely retain slide position.
    const links = document.querySelectorAll(".lang-switch a,body>nav a[lang]");
    for (const button of document.querySelectorAll(".language-switch button")) {
      button.onclick = () => {
        const url = new URL(
          button.textContent.trim() === "EN" ? "index_en.html" : "index.html",
          location.href,
        );
        if (engine !== "classic") url.searchParams.set("engine", engine);
        location.assign(url);
      };
    }
    function sync() {
      const id = Reveal.getCurrentSlide()?.dataset.slideId;
      const hash = id ? slideURL().hash : "";
      links.forEach((link) => {
        link.search = engine === "classic" ? "" : "?engine=" + engine;
        link.hash = hash;
      });
    }
    document.addEventListener("dx-engine", sync);
    for (const event of ["slidechanged", "fragmentshown", "fragmenthidden"])
      Reveal.on(event, () => queueMicrotask(sync));
    sync();
  }

  function slideURL() {
    const url = new URL(location.href);
    const current = Reveal.getCurrentSlide();
    const { f } = Reveal.getIndices();
    url.hash =
      "/" + (current.dataset.id || current.id) + (f >= 0 ? "/" + f : "");
    return url;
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
        <button data-overview><span></span><kbd>O</kbd></button>
        <button data-notes>${text("演讲者视图", "Speaker view")} <kbd>S</kbd></button>
        <button data-audience>${text("观众模式", "Audience view")} <kbd>A</kbd></button>
        <a data-library href="../?lang=${zh ? "zh" : "en"}&engine=${engine}">${text("返回演示库", "Back to library")}</a>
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
      const label = document.createElement("b");
      label.textContent = title;
      row.append(num, previewTile(i), label);
      row.onclick = () => {
        dialog.close();
        // Deactivating scroll view replaces all section nodes.
        const live = document.querySelector(
          '.reveal section[data-id="' + CSS.escape(s.dataset.id) + '"]',
        );
        if (live) {
          if (live !== Reveal.getCurrentSlide()) goTo(live);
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
      if (!dialog.open) return;
      e.stopPropagation();
      // Return the keyboard to the player before the next key arrives.
      if (
        e.key === "Escape" &&
        !e.isComposing &&
        (e.target !== input || !input.value)
      ) {
        e.preventDefault();
        e.target.blur();
        dialog.close();
        return;
      }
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
    for (const link of dialog.querySelectorAll("[data-engine]")) {
      link.onclick = (event) => {
        if (
          event.button ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey
        )
          return;
        event.preventDefault();
        link.blur();
        dialog.close();
        switchEngine(link.dataset.engine);
      };
    }
    function open() {
      if (audience || dialog.open || Reveal.isPaused()) return;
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
        link.href = engineURL(id);
        link.setAttribute(
          "aria-current",
          id === engine && !scroll ? "true" : "false",
        );
      }
      const current = Reveal.getCurrentSlide();
      const language = get("[data-language]");
      get("[data-library]").href =
        "../?lang=" + (zh ? "zh" : "en") + "&engine=" + engine;
      get("[data-overview] span").textContent =
        engine === "space"
          ? text("三维全景", "Spatial canvas")
          : text("缩略图总览", "Overview");
      if (language)
        language.search = engine === "classic" ? "" : "?engine=" + engine;
      if (language)
        language.hash = current.dataset.slideId ? slideURL().hash : "";
      rows.forEach(({ row, s }) =>
        row.setAttribute(
          "aria-current",
          s.dataset.id === current.dataset.id ? "page" : "false",
        ),
      );
      loadPreviews();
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
    get("[data-view]").onclick = () => {
      dialog.close();
      switchEngine(Reveal.isScrollView() ? "classic" : "scroll");
    };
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
      if (
        !audience &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        open();
        input.select();
      }
    });
  }
  return { start };
})();
