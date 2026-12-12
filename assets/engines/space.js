import {
  impress,
  Vector3,
  Quaternion,
  Matrix4,
  CatmullRomCurve3,
} from "./vendor/camera.js";

// Lay out a serpentine route in world space. The camera flies through the same
// coordinates that Three.js uses for the connections, with no WebGL requirement.
const pitchX = 488,
  pitchY = 294,
  width = 540,
  height = 320;
function layout(nodes, overview, edges) {
  const count = nodes.length;
  const w = Math.max(275, innerWidth - 70),
    h = Math.max(180, innerHeight - 180);
  const cols = Math.min(
    count,
    Math.max(2, Math.round(Math.sqrt((((count * w) / h) * pitchY) / pitchX))),
  );
  const rows = Math.ceil(count / cols);
  const fit = Math.min(innerWidth / width, innerHeight / height, 4);
  overview.dataset.scale =
    Math.max((cols * pitchX) / w, (rows * pitchY) / h) * fit * 1.04;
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
  edges.replaceChildren();
  for (let i = 1; i < count; i++) {
    const a = points[i - 1].clone(),
      b = points[i].clone();
    // Leave the center of each card clear even on a tilted camera path.
    if (a.y === b.y) {
      const offset = 174 * Math.sign(b.x - a.x);
      a.x += offset;
      b.x -= offset;
    } else {
      a.y += 83;
      b.y -= 83;
    }
    a.z -= 42;
    b.z -= 42;
    const middle = a.clone().lerp(b, 0.5);
    middle.z += 10;
    if (a.y === b.y) middle.y += 11 * Math.cos(i);
    else middle.x += 11 * Math.sign(a.x);
    const line = new CatmullRomCurve3([a, middle, b]).getPoints(10);
    for (let j = 1; j < line.length; j++) {
      const start = line[j - 1],
        delta = line[j].clone().sub(start);
      const length = delta.length();
      const rotation = new Quaternion().setFromUnitVectors(
        new Vector3(1, 0, 0),
        delta.normalize(),
      );
      const matrix = new Matrix4().compose(
        start,
        rotation,
        new Vector3(1, 1, 1),
      );
      const edge = document.createElement("i");
      edge.style.width = length + 1 + "px";
      edge.style.transform = "matrix3d(" + matrix.elements.join(",") + ")";
      edges.append(edge);
    }
  }
}

export function mount({
  slides,
  bar,
  index,
  jump,
  reduced,
  text,
  openingHash,
  audience,
  slideTitle,
}) {
  if (!impress.supported) throw new Error("CSS 3D unavailable");
  const map = document.createElement("div");
  map.className = "dx-universe";
  map.innerHTML = `
 <div class="dx-pan"><div id="dx-camera" data-width="${width}" data-height="${height}" data-max-scale="4" data-perspective="1800">
   <div class="dx-step" id="dx-orbit"></div><div class="dx-edges"></div>
 </div></div>
 <div class="dx-map-header">
  <div><strong>${text("三维画布", "Spatial canvas")}</strong><span></span></div>
  <div class="dx-map-tools">
    <button data-minus aria-label="${text("缩小", "Zoom out")}">−</button>
    <button data-reset>${text("全景", "Fit")}</button>
    <button data-plus aria-label="${text("放大", "Zoom in")}">+</button>
    <button data-open>${text("进入放映", "Present")} →</button>
  </div>
 </div>`;
  const find = (s) => map.querySelector(s);
  const root = find("#dx-camera"),
    overview = find("#dx-orbit"),
    edges = find(".dx-edges"),
    pan = find(".dx-pan");
  find(".dx-map-header span").textContent = document.title;
  const nodes = slides.map((slide, i) => {
    const node = document.createElement("button");
    node.className = "dx-step dx-node";
    node.id = "dx-node-" + i;
    const title = slideTitle(slide, i);
    const number = document.createElement("span");
    number.textContent = String(i + 1).padStart(2, "0");
    const label = document.createElement("b");
    label.textContent = title;
    node.append(number, label);
    node.title = title;
    node.onclick = () => select(i);
    root.append(node);
    return node;
  });
  document.body.append(map);
  layout(nodes, overview, edges);
  const camera = impress(root.id);
  camera.init();
  const toggle = bar.querySelector("[data-map]");
  const stage = Reveal.getRevealElement();
  let open = false,
    flight,
    zoom = 1,
    x = 0,
    y = 0;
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
    move();
  }
  function scale(factor, cx = 0, cy = 0) {
    const next = Math.min(5, Math.max(0.55, zoom * factor));
    x = cx - ((cx - x) * next) / zoom;
    y = cy - ((cy - y) * next) / zoom;
    zoom = next;
    move();
  }
  function mark() {
    nodes.forEach((node, i) =>
      node.setAttribute("aria-current", index() === i ? "step" : "false"),
    );
    toggle.setAttribute("aria-pressed", open);
    toggle.title = toggle.ariaLabel = open
      ? text("返回放映 (O)", "Present (O)")
      : text("三维画布 (O)", "Spatial canvas (O)");
    map.inert = !open;
    stage.inert = open;
    document.body.classList.toggle("dx-mapped", open);
  }
  function show(animate = true) {
    clearTimeout(flight);
    open = true;
    reset();
    mark();
    map.classList.add("dx-visible");
    camera.goto(overview, reduced || !animate ? 0 : 500);
  }
  function focus(animate = true) {
    clearTimeout(flight);
    const fromOverview = open;
    open = false;
    reset();
    mark();
    const duration = reduced || !animate ? 0 : fromOverview ? 480 : 390;
    if (duration) map.classList.add("dx-visible");
    camera.goto(nodes[index()], duration);
    flight = setTimeout(
      () => map.classList.remove("dx-visible"),
      duration * (fromOverview ? 1.5 : 1),
    );
  }
  function select(i) {
    if (i !== index()) jump(i);
    else focus();
  }
  toggle.onclick = () => (open ? focus() : show());
  find("[data-open]").onclick = () => focus();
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
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("resize", () => {
    layout(nodes, overview, edges);
    reset();
    camera.goto(open ? overview : nodes[index()], 0);
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        document.querySelector("dialog[open]") ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        Reveal.isPaused()
      )
        return;
      const key = e.key.toLowerCase();
      if (key === "o" || key === "escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggle.click();
      }
      if (open && key === "enter" && e.target === document.body) {
        e.preventDefault();
        focus();
      }
    },
    true,
  );
  document.addEventListener("dx-map", () => show());
  document.addEventListener("dx-focus", () => {
    if (open) focus();
  });
  Reveal.on("slidechanged", () => focus());
  if (openingHash || audience) focus(false);
  else show(false);
}
