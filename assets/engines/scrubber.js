// Previewing never changes Reveal state. A single release commits a page,
// even if the pointer crossed many slides, stacks and fragment groups.
export function createScrubber({
  bar,
  slides,
  text,
  signal,
  seek,
  slideTitle,
  previewTile,
  loadPreviews,
}) {
  const rail = bar.querySelector(".dx-scrubber");
  const last = slides.length - 1;
  const titles = slides.map((s, i) => slideTitle(s, i));
  const card = document.createElement("div");
  card.className = "dx-peek";
  card.hidden = true;
  card.setAttribute("aria-hidden", "true");
  const picture = previewTile(0);
  const caption = document.createElement("div");
  const number = document.createElement("span");
  const title = document.createElement("b");
  caption.append(number, title);
  card.append(picture, caption);
  bar.append(card);
  rail.setAttribute(
    "aria-label",
    text("预览并跳转页面", "Preview and jump to slide"),
  );
  rail.setAttribute("aria-valuemax", slides.length);
  rail.style.setProperty("--dx-count", slides.length);
  const ticks = slides.map(() => {
    const tick = document.createElement("i");
    rail.append(tick);
    return tick;
  });
  let drag,
    pending = null,
    current = 0;
  const cancelLabel = text("松开取消", "Release to cancel");
  function value(i) {
    rail.setAttribute("aria-valuenow", i + 1);
    rail.setAttribute(
      "aria-valuetext",
      i + 1 + " / " + slides.length + " · " + titles[i],
    );
  }
  function sync(i) {
    current = i;
    ticks.forEach((tick, j) => {
      tick.classList.toggle("dx-before", j < i);
      tick.classList.toggle("dx-now", i === j);
    });
    if (pending === null) value(i);
  }
  function show(i, cancel = false) {
    if (!bar.querySelector("#dx-picker").hidden) return;
    if (pending === i && cancel === card.classList.contains("dx-cancel"))
      return;
    card.classList.toggle("dx-cancel", cancel);
    loadPreviews();
    ticks[pending]?.classList.remove("dx-target");
    pending = i;
    ticks[i].classList.add("dx-target");
    previewTile(i, picture);
    number.textContent = String(i + 1).padStart(2, "0");
    title.textContent = cancel ? cancelLabel : titles[i];
    card.hidden = false;
    const rect = bar.getBoundingClientRect();
    const target = ticks[i].getBoundingClientRect();
    const margin = card.offsetWidth / 2 + 12;
    const x = Math.max(
      margin,
      Math.min(innerWidth - margin, target.left + target.width / 2),
    );
    card.style.left = x - rect.left + "px";
    value(i);
  }
  function close() {
    if (pending === null) return;
    const id = drag;
    drag = undefined;
    if (id !== undefined && rail.hasPointerCapture(id))
      rail.releasePointerCapture(id);
    ticks[pending].classList.remove("dx-target");
    pending = null;
    card.hidden = true;
    value(current);
  }
  function commit() {
    const i = pending;
    close();
    if (i !== null) seek(i);
  }
  function point(e) {
    const rect = rail.getBoundingClientRect();
    const i = Math.floor(
      ((e.clientX - rect.left) / rect.width) * slides.length,
    );
    const cancel = e.clientY < rect.top - 88 || e.clientY > rect.bottom + 88;
    show(Math.min(last, Math.max(0, i)), cancel);
    return !cancel;
  }
  rail.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    drag = e.pointerId;
    rail.setPointerCapture(drag);
    point(e);
  };
  rail.onpointermove = (e) => {
    if (
      e.pointerId === drag ||
      (drag === undefined && e.pointerType === "mouse" && !e.buttons)
    )
      point(e);
  };
  rail.onpointerleave = () => {
    if (drag === undefined) close();
  };
  rail.onpointerup = (e) => {
    if (e.pointerId !== drag) return;
    if (point(e)) commit();
    else close();
  };
  rail.onlostpointercapture = rail.onpointercancel = close;
  rail.onfocus = () => show(current);
  rail.onblur = close;
  document.addEventListener(
    "keydown",
    (e) => {
      if (pending === null && rail !== e.target) return;
      if (e.altKey || e.metaKey || e.ctrlKey) return close();
      const key = e.key;
      if (
        key === "Escape" ||
        (rail === e.target &&
          [
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "Home",
            "End",
            " ",
            "Enter",
          ].includes(key))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (key === "Escape") {
          close();
          rail.blur();
          return;
        }
        if (key === " " || key === "Enter") {
          commit();
          rail.blur();
          return;
        }
        const start = pending ?? current;
        const delta = key === "ArrowRight" || key === "ArrowUp" ? 1 : -1;
        show(
          key === "Home"
            ? 0
            : key === "End"
              ? last
              : Math.max(0, Math.min(last, start + delta)),
        );
      } else close();
    },
    { signal, capture: true },
  );
  window.addEventListener("blur", close, { signal });
  // Reveal bubbles its own resize event as fonts and images load.
  // A pointer drag only becomes invalid when the viewport itself moves.
  window.addEventListener(
    "resize",
    (e) => {
      if (e.target === window) close();
    },
    { signal },
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!rail.contains(e.target)) close();
    },
    { signal, capture: true },
  );
  return { sync, close };
}
