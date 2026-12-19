import { createScrubber } from "./scrubber.js";

// One active input driver, with Reveal as the owner of slides and fragments.
export function start(context) {
  const { engine, slides, driver, text, reduced, switchEngine } = context;
  const index = () => slides.indexOf(Reveal.getCurrentSlide());
  const jump = (i, f = -1) => {
    if (!slides[i]) return;
    const { h, v } = Reveal.getIndices(slides[i]);
    Reveal.slide(h, v, f);
  };

  const controller = new AbortController();
  const { signal } = controller;
  const bar = document.createElement("div");
  bar.className = "dx-dock";
  const spatial = engine === "space";
  const choices = {
    story: [
      text("滚动叙事", "Story"),
      text("滚动逐步展示", "Scroll step by step"),
    ],
    space: [
      text("三维画布", "Space"),
      text("按 O 查看全景", "Press O for the map"),
    ],
    classic: [
      text("经典放映", "Classic"),
      text("Reveal.js 原生控件", "Reveal.js controls"),
    ],
  };
  bar.innerHTML = `
 <button class="dx-choice" aria-expanded="false" aria-controls="dx-picker" title="${text("切换演示引擎", "Switch playback engine")}"><span>${spatial ? "02" : "01"}</span><span class="dx-name">${choices[engine][0]}</span><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>
 <div id="dx-picker" role="group" aria-label="${text("演示引擎", "Playback engine")}" hidden>
 ${Object.entries(choices)
   .map(
     ([id, [label, hint]], i) => `
   <button data-player="${id}" aria-pressed="${id === engine}">
    <span>${["01", "02", "R"][i]}</span>
    <span>${label}<small>${hint}</small></span>
    <svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>
   </button>`,
   )
   .join("")}
 </div>
 <button data-prev aria-label="${text("上一步", "Previous")}"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button>
 <div class="dx-scrubber" role="slider" tabindex="0" aria-valuemin="1"></div>
 <output></output>
 <button data-next aria-label="${text("下一步", "Next")}"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
 <button data-map><svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg></button>`;
  const find = (selector) => bar.querySelector(selector);
  const choice = find(".dx-choice");
  const picker = find("#dx-picker");
  const previous = find("[data-prev]");
  const next = find("[data-next]");
  const count = find("output");
  document.body.append(bar);
  function seek(i) {
    if (Reveal.isOverview()) Reveal.toggleOverview(false);
    if (i !== index()) jump(i);
    if (spatial) document.dispatchEvent(new Event("dx-focus"));
  }
  const scrubber = createScrubber({ ...context, bar, signal, seek });
  if (!spatial) {
    const overview = find("[data-map]");
    overview.title = overview.ariaLabel = text(
      "缩略图总览 (O)",
      "Overview (O)",
    );
    overview.onclick = () => Reveal.toggleOverview();
    const mark = () =>
      overview.setAttribute("aria-pressed", Reveal.isOverview());
    mark();
    for (const event of ["overviewshown", "overviewhidden"]) {
      Reveal.on(event, mark);
      signal.addEventListener("abort", () => Reveal.off(event, mark), {
        once: true,
      });
    }
  }
  const groups = slides.map(
    (slide) =>
      new Set(
        [...slide.querySelectorAll(".fragment:not(.disabled)")].map(
          (f) => f.dataset.fragmentIndex,
        ),
      ).size,
  );
  choice.ariaLabel =
    text("切换演示引擎", "Switch playback engine") + " · " + choices[engine][0];

  function menu(open) {
    choice.setAttribute("aria-expanded", open);
    picker.hidden = !open;
    if (open)
      picker
        .querySelector("[aria-pressed=true]")
        .focus({ preventScroll: true });
  }
  choice.onclick = () => menu(picker.hidden);
  for (const option of picker.children) {
    option.onclick = () => {
      menu(false);
      switchEngine(option.dataset.player);
    };
  }
  bar.addEventListener("keydown", (e) => {
    if (["Enter", " "].includes(e.key)) e.stopPropagation();
    if (!picker.hidden && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const items = Array.from(picker.children);
      const i = items.indexOf(e.target) + (e.key === "ArrowUp" ? -1 : 1);
      items[(i + items.length) % items.length].focus({ preventScroll: true });
    }
  });
  bar.addEventListener("click", (e) => {
    if (e.detail && e.target.closest("button") === document.activeElement)
      document.activeElement.blur();
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !picker.hidden &&
        !picker.contains(e.target) &&
        !choice.contains(e.target)
      )
        menu(false);
    },
    { signal, capture: true },
  );
  document.addEventListener(
    "focusin",
    (e) => {
      if (!picker.hidden && !picker.contains(e.target) && e.target !== choice)
        menu(false);
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (picker.hidden) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        menu(false);
        choice.focus({ preventScroll: true });
      } else if (
        !["ArrowUp", "ArrowDown", "Tab", "Shift", " ", "Enter"].includes(e.key)
      )
        menu(false);
    },
    { signal, capture: true },
  );

  let idle, motion, cleanup;
  let last = index(),
    lastTime = -Infinity;
  function wake() {
    bar.classList.remove("dx-idle");
    clearTimeout(idle);
    idle = setTimeout(() => bar.classList.add("dx-idle"), 3200);
  }

  function sync(i = index(), onMap = false) {
    if (signal.aborted) return;
    if (onMap) scrubber.close();
    scrubber.sync(i);
    count.textContent = i + 1 + " / " + slides.length;
    if (!onMap && groups[i]) {
      const progress = ((Reveal.getIndices().f ?? -1) + 2) / (groups[i] + 1);
      count.style.setProperty("--dx-step", Math.min(1, progress));
      count.classList.add("dx-steps");
    } else count.classList.remove("dx-steps");
    const fragments = Reveal.availableFragments();
    previous.disabled = i === 0 && (onMap || !fragments.prev);
    next.disabled = i === slides.length - 1 && (onMap || !fragments.next);
    wake();
  }
  previous.onclick = () => Reveal.prev();
  next.onclick = () => Reveal.next();
  // Move only the new page. Its text, images and diagrams stay registered
  // together. A rapid sequence settles immediately at the latest position.
  function changed({ currentSlide }) {
    const i = index(),
      direction = Math.sign(i - last);
    last = i;
    motion?.cancel();
    const now = performance.now();
    const rapid = now - lastTime < 140;
    lastTime = now;
    scrubber.close();
    const fromMap = document.body.classList.contains("dx-mapped");
    queueMicrotask(() => sync());
    if (
      !direction ||
      rapid ||
      reduced ||
      fromMap ||
      Reveal.isOverview() ||
      !currentSlide.animate
    )
      return;
    const from = spatial
      ? {
          translate: direction * 1.8 + "% 0",
          rotate: "y " + direction * 1.2 + "deg",
        }
      : { translate: "0 " + direction * 1.6 + "%" };
    motion = currentSlide.animate(
      [
        { ...from, opacity: 0.84 },
        { translate: "0 0", rotate: "none", opacity: 1 },
      ],
      { duration: 210, easing: "cubic-bezier(.18,.78,.24,1)" },
    );
  }
  const refresh = () => sync();
  Reveal.on("slidechanged", changed);
  Reveal.on("fragmentshown", refresh);
  Reveal.on("fragmenthidden", refresh);
  window.addEventListener("pointermove", wake, { passive: true, signal });
  window.addEventListener("pointerdown", wake, { passive: true, signal });

  function stop() {
    controller.abort();
    clearTimeout(idle);
    motion?.cancel();
    Reveal.off("slidechanged", changed);
    Reveal.off("fragmentshown", refresh);
    Reveal.off("fragmenthidden", refresh);
    bar.remove();
    cleanup?.();
  }
  try {
    sync();
    cleanup = driver.mount({ ...context, bar, index, jump, signal, sync });
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
