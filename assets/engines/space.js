import { impress, Vector3, CatmullRomCurve3 } from "./vendor/camera.js";

// Lay out a serpentine route in world space. The camera flies through the same
// coordinates that Three.js uses for the connections, with no WebGL requirement.
const pitchX = 496,
  pitchY = 334,
  width = 400,
  height = 225;
function layout(nodes, overview, edges) {
  const count = nodes.length;
  const w = Math.max(275, innerWidth - (innerWidth < 600 ? 34 : 70)),
    h = Math.max(160, innerHeight - (innerHeight < 420 ? 160 : 218));
  // Use the whole available area, including on portrait screens where
  // rounding an ideal column count can leave a nearly empty extra row.
  let cols = 1,
    scale = Infinity;
  for (let c = 1; c <= count; c++) {
    const candidate = Math.max(
      (c * pitchX) / w,
      (Math.ceil(count / c) * pitchY) / h,
    );
    if (candidate < scale) {
      cols = c;
      scale = candidate;
    }
  }
  const rows = Math.ceil(count / cols);
  const fit = Math.min(innerWidth / width, innerHeight / height, 4);
  overview.dataset.scale = scale * fit * 1.04;
  const points = nodes.map((node, i) => {
    const r = Math.floor(i / cols),
      c = r % 2 ? cols - 1 - (i % cols) : i % cols;
    const x = (c - (cols - 1) / 2) * pitchX;
    const y = (r - (rows - 1) / 2) * pitchY;
    const z = 100 * Math.cos(i * 0.77);
    Object.assign(node.dataset, {
      x,
      y,
      z,
      rotateY: (-x / (cols * pitchX)) * 18,
      rotateX: (y / (rows * pitchY)) * 12,
    });
    return new Vector3(x, y, z);
  });
  // One SVG underneath the cards avoids hundreds of independently composited
  // layers whose edges can clip the active card on a GPU depth-sorting change.
  const path = [];
  const perspective = (1800 * overview.dataset.scale) / fit;
  const project = (point) =>
    point.multiplyScalar((perspective + 170) / (perspective - point.z));
  for (let i = 1; i < count; i++) {
    const a = points[i - 1].clone(),
      b = points[i].clone();
    // Round each turn outside the grid, clear of the slide captions.
    const across = a.y === b.y;
    const sign = across ? Math.sign(b.x - a.x) : Math.sign(a.x) || 1;
    a.x += sign * 166;
    b.x += (across ? -1 : 1) * sign * 166;
    const middle = a.clone().lerp(b, 0.5);
    if (across) middle.y += 10 * Math.cos(i);
    else middle.x += 102 * sign;
    const line = new CatmullRomCurve3([a, middle, b]).getPoints(16);
    path.push(
      "M" +
        line
          .map(project)
          .map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1))
          .join(" L"),
    );
  }
  edges.querySelector("path").setAttribute("d", path.join(" "));
}

export function mount({
  slides,
  bar,
  index,
  jump,
  reduced,
  text,
  startOnMap,
  signal,
  sync,
  slideTitle,
  previewTile,
  loadPreviews,
}) {
  if (!impress.supported) throw new Error("CSS 3D unavailable");
  const map = document.createElement("div");
  map.className = "dx-universe";
  map.innerHTML = `
 <div class="dx-pan"><div id="dx-camera" data-width="${width}" data-height="${height}" data-max-scale="4" data-perspective="1800">
   <div class="dx-step" id="dx-orbit"></div><svg class="dx-edges" aria-hidden="true"><path/></svg>
 </div></div>
 <div class="dx-caption" aria-live="polite"><span></span><b></b></div>
 <div class="dx-map-header">
  <div><strong>${text("三维画布", "Spatial canvas")}</strong><span></span></div>
  <div class="dx-map-tools">
    <button data-layout hidden aria-pressed="false">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h12M4 18h8"/></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m4 17 6-6 4 4 3-3 4 4"/><circle cx="15" cy="9" r="1"/></svg>
    </button>
    <button data-minus aria-label="${text("缩小", "Zoom out")}">−</button>
    <button data-reset>${text("全景", "Fit")}</button>
    <button data-plus aria-label="${text("放大", "Zoom in")}">+</button>
    <button data-open aria-label="${text("进入放映", "Present")}"><span>${text("进入放映", "Present")}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg></button>
  </div>
 </div>`;
  const find = (s) => map.querySelector(s);
  const root = find("#dx-camera"),
    overview = find("#dx-orbit"),
    edges = find(".dx-edges"),
    pan = find(".dx-pan");
  find(".dx-map-header span").textContent = document.title;
  const caption = find(".dx-caption");
  function describe(i) {
    caption.firstElementChild.textContent = String(i + 1).padStart(2, "0");
    caption.lastElementChild.textContent = nodes[i].title;
  }
  const nodes = slides.map((slide, i) => {
    const node = document.createElement("button");
    node.className = "dx-step dx-node";
    node.id = "dx-node-" + i;
    const title = slideTitle(slide, i);
    const number = document.createElement("span");
    number.textContent = String(i + 1).padStart(2, "0");
    const label = document.createElement("b");
    label.textContent = title;
    node.append(number, label, previewTile(i));
    node.title = title;
    node.setAttribute("aria-label", number.textContent + " · " + title);
    node.onclick = () => select(i);
    node.onpointerenter = (e) => {
      if (e.pointerType === "mouse" && !e.buttons && open) describe(i);
    };
    node.onpointerleave = () => {
      if (open) describe(selected);
    };
    root.append(node);
    return node;
  });
  const layoutButton = find("[data-layout]");
  function setLayout(titles) {
    map.classList.toggle("dx-images", !titles);
    layoutButton.setAttribute("aria-pressed", titles);
    layoutButton.ariaLabel = layoutButton.title = titles
      ? text("查看缩略图", "Show previews")
      : text("查看标题", "Show titles");
  }
  layoutButton.onclick = () => setLayout(map.classList.contains("dx-images"));
  document.body.append(map);
  layout(nodes, overview, edges);
  const camera = impress(root.id);
  camera.init();
  const toggle = bar.querySelector("[data-map]");
  const stage = Reveal.getRevealElement();
  let open = false,
    selected = index(),
    panMotion,
    zoom = 1,
    x = 0,
    y = 0;
  function labelSize() {
    const fit = Math.min(innerWidth / width, innerHeight / height, 4);
    const scale = (fit * zoom) / Number(overview.dataset.scale);
    // Keep the page number legible at fit. Titles return as we zoom in.
    pan.classList.toggle("dx-compact", scale < 0.275);
    pan.style.setProperty(
      "--dx-label-size",
      Math.max(23, Math.min(65, 10.5 / scale)) + "px",
    );
  }
  function move() {
    const boundX = (innerWidth * zoom) / 2,
      boundY = (innerHeight * zoom) / 2;
    x = Math.max(-boundX, Math.min(boundX, x));
    y = Math.max(-boundY, Math.min(boundY, y));
    pan.classList.toggle("dx-zoomed", zoom > 1 || x !== 0 || y !== 0);
    pan.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
  }
  function reset() {
    x = y = 0;
    zoom = 1;
    labelSize();
    move();
  }
  function scale(factor, cx = 0, cy = 0) {
    const next = Math.min(5, Math.max(0.55, zoom * factor));
    x = cx - ((cx - x) * next) / zoom;
    y = cy - ((cy - y) * next) / zoom;
    const changed = zoom !== next;
    zoom = next;
    if (changed) labelSize();
    move();
  }
  // The highlighted node is a pending choice. Browsing the map must
  // never reveal fragments or change the live slide under it.
  function highlight(i) {
    selected = Math.min(nodes.length - 1, Math.max(0, i));
    nodes.forEach((node, j) => {
      node.setAttribute("aria-current", j === selected ? "step" : "false");
      node.tabIndex = j === selected ? 0 : -1;
    });
    if (open) describe(selected);
    sync(selected, open);
  }
  function mark() {
    toggle.setAttribute("aria-pressed", open);
    toggle.title = toggle.ariaLabel = open
      ? text("返回放映 (O)", "Present (O)")
      : text("三维画布 (O)", "Spatial canvas (O)");
    map.inert = !open;
    stage.inert = open;
    document.body.classList.toggle("dx-mapped", open);
    highlight(index());
  }
  function show(animate = true) {
    if (open) return;
    panMotion?.cancel();
    open = true;
    if (layoutButton.hidden) {
      setLayout(false);
      loadPreviews().then((ready) => {
        if (signal.aborted) return;
        if (ready) layoutButton.hidden = false;
        else setLayout(true);
      });
    }
    reset();
    mark();
    // Position the hidden camera once on entry, not on every slide change.
    if (animate && !reduced) {
      camera.goto(nodes[index()], 0);
      root.getBoundingClientRect();
    }
    map.classList.add("dx-visible");
    camera.goto(overview, reduced || !animate ? 0 : 320);
  }
  function focus() {
    if (!open) return;
    open = false;
    mark();
    const duration = reduced ? 0 : 280;
    if (zoom !== 1 || x || y) {
      const from = pan.style.transform;
      reset();
      if (duration)
        panMotion = pan.animate(
          [{ transform: from }, { transform: pan.style.transform }],
          { duration, easing: "ease-in-out" },
        );
    }
    camera.goto(nodes[index()], duration);
    map.classList.remove("dx-visible");
  }
  function select(i) {
    if (i !== index()) jump(i);
    focus();
  }
  function browse(i) {
    if (!open) return;
    highlight(i);
    // Recenter on keyboard navigation only if the chosen card is off-screen.
    const r = nodes[selected].getBoundingClientRect();
    if (
      pan.classList.contains("dx-zoomed") &&
      (r.left < 0 ||
        r.right > innerWidth ||
        r.top < 72 ||
        r.bottom > innerHeight - 105)
    ) {
      x += innerWidth / 2 - r.left - r.width / 2;
      y += innerHeight / 2 - r.top - r.height / 2;
      move();
    }
    nodes[selected].focus({ preventScroll: true });
  }
  bar.querySelector("[data-prev]").onclick = () =>
    open ? browse(selected - 1) : Reveal.prev();
  bar.querySelector("[data-next]").onclick = () =>
    open ? browse(selected + 1) : Reveal.next();
  toggle.onclick = () => (open ? focus() : show());
  find("[data-open]").onclick = () => select(selected);
  find("[data-plus]").onclick = () => scale(1.35);
  find("[data-minus]").onclick = () => scale(1 / 1.35);
  find("[data-reset]").onclick = reset;
  pan.onwheel = (e) => {
    e.preventDefault();
    scale(
      Math.exp(-Math.min(150, Math.max(-150, e.deltaY)) * 0.0025),
      e.clientX - innerWidth / 2,
      e.clientY - innerHeight / 2,
    );
  };
  // Capture only after a drag starts so an ordinary tap still selects the node.
  const pointers = new Map();
  let dragging = false;
  function gesture() {
    const [a, b = a] = pointers.values();
    return {
      cx: (a.clientX + b.clientX) / 2 - innerWidth / 2,
      cy: (a.clientY + b.clientY) / 2 - innerHeight / 2,
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  }
  pan.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size >= 2) return;
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      dragging = true;
      for (const id of pointers.keys()) pan.setPointerCapture(id);
    }
  };
  pan.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const previous = gesture();
    if (
      !dragging &&
      Math.hypot(
        e.clientX - innerWidth / 2 - previous.cx,
        e.clientY - innerHeight / 2 - previous.cy,
      ) < 5
    )
      return;
    dragging = true;
    pan.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    const next = gesture();
    x += next.cx - previous.cx;
    y += next.cy - previous.cy;
    scale(
      previous.distance ? next.distance / previous.distance : 1,
      next.cx,
      next.cy,
    );
  };
  function release(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) dragging = false;
  }
  window.addEventListener("pointerup", release, { signal });
  window.addEventListener("pointercancel", release, { signal });
  window.addEventListener(
    "resize",
    (e) => {
      if (e.target !== window) return;
      layout(nodes, overview, edges);
      reset();
      camera.goto(open ? overview : nodes[index()], 0);
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        document.querySelector("dialog[open]") ||
        e.target.closest(
          "input,textarea,select,[contenteditable],#dx-picker",
        ) ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        Reveal.isPaused() ||
        Reveal.isOverlayOpen()
      )
        return;
      const key = e.key.toLowerCase();
      function handle() {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      if (key === "o" || key === "escape") {
        handle();
        if (!e.repeat) toggle.click();
        return;
      }
      if (!open) return;
      if (key === "enter" || key === " ") {
        if (e.target.closest("button:not(.dx-node)")) {
          e.stopImmediatePropagation();
          return;
        }
        handle();
        select(selected);
      } else if (
        [
          "arrowleft",
          "pageup",
          "p",
          "arrowright",
          "pagedown",
          "n",
          "home",
          "end",
        ].includes(key)
      ) {
        handle();
        if (key === "home") browse(0);
        else if (key === "end") browse(nodes.length - 1);
        else
          browse(
            selected + (["arrowleft", "pageup", "p"].includes(key) ? -1 : 1),
          );
      } else if (key === "arrowdown" || key === "arrowup") {
        handle();
        const { x, y } = nodes[selected].dataset;
        const row = Number(y) + (key === "arrowdown" ? pitchY : -pitchY);
        let nearest = selected,
          distance = Infinity;
        nodes.forEach((node, i) => {
          const d = Math.abs(node.dataset.x - x);
          if (Number(node.dataset.y) === row && d < distance) {
            distance = d;
            nearest = i;
          }
        });
        browse(nearest);
      }
    },
    { capture: true, signal },
  );
  document.addEventListener("dx-map", () => show(), { signal });
  document.addEventListener("dx-focus", focus, { signal });
  Reveal.on("slidechanged", focus);
  if (startOnMap) show(false);
  else {
    mark();
    camera.goto(nodes[index()], 0);
  }
  return () => {
    Reveal.off("slidechanged", focus);
    panMotion?.cancel();
    stage.inert = false;
    document.body.classList.remove("dx-mapped");
    camera.tear();
    map.remove();
  };
}
