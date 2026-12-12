// Reveal remains the source of truth for slide indices, fragments and speaker notes.
export function start(context) {
  const { engine, slides, driver, text, audience } = context;
  const index = () => slides.indexOf(Reveal.getCurrentSlide());
  const jump = (i, f = -1) => {
    if (!slides[i]) return;
    const { h, v } = Reveal.getIndices(slides[i]);
    Reveal.slide(h, v, f);
  };
  const bar = document.createElement("div");
  bar.className = "dx-dock";
  const spatial = engine === "space";
  bar.innerHTML = `
 <button class="dx-choice" title="${text("演示目录与引擎", "Navigator and engines")}">${spatial ? text("02 三维画布", "02 Space") : text("01 滚动叙事", "01 Story")}<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>
 <button data-prev aria-label="${text("上一步", "Previous")}"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button>
 <output></output>
 <button data-next aria-label="${text("下一步", "Next")}"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
 ${spatial ? '<button data-map><svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg></button>' : ""}`;
  const find = (selector) => bar.querySelector(selector);
  if (!audience) document.body.append(bar);
  find(".dx-choice").onclick = () => document.querySelector(".dx-menu").click();
  find("[data-prev]").onclick = () => Reveal.prev();
  find("[data-next]").onclick = () => Reveal.next();
  let idle;
  function wake() {
    bar.classList.remove("dx-idle");
    clearTimeout(idle);
    idle = setTimeout(() => bar.classList.add("dx-idle"), 3200);
  }
  function sync() {
    const i = index();
    find("output").textContent = i + 1 + " / " + slides.length;
    const fragments = Reveal.availableFragments();
    find("[data-prev]").disabled = i === 0 && !fragments.prev;
    find("[data-next]").disabled = i === slides.length - 1 && !fragments.next;
    wake();
  }
  for (const name of ["slidechanged", "fragmentshown", "fragmenthidden"])
    Reveal.on(name, sync);
  window.addEventListener("pointermove", wake, { passive: true });
  window.addEventListener("pointerdown", wake, { passive: true });
  // Keep the stage clean when the speaker requests an audience-only view.
  driver.mount({ ...context, bar, index, jump });
  sync();
  document.documentElement.dataset.engine = engine;
}
