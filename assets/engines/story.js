import { gsap, ScrollTrigger } from "./vendor/motion.js";

// Reveal handles the actual navigation, including groups of fragments.
// A stream of trackpad momentum belongs to the same step as the first notch.
function bindGestures(signal, blocked) {
  const advance = (delta) => (delta > 0 ? Reveal.next() : Reveal.prev());
  function nativeInput(target) {
    if (window.visualViewport?.scale > 1) return true;
    if (!(target instanceof Element)) return false;
    if (
      target.closest(
        "dialog,input,textarea,select,[contenteditable],video,audio",
      )
    )
      return true;
    // Keep scrolling local to code panes and other embedded readers.
    for (
      let el = target;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      if (
        el.scrollHeight > el.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(el).overflowY)
      )
        return true;
    }
    return false;
  }

  let last = 0,
    distance = 0;
  window.addEventListener(
    "wheel",
    (e) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        !e.deltaY ||
        nativeInput(e.target)
      )
        return;
      e.preventDefault();
      if (blocked() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const delta =
        e.deltaY *
        (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
      if (e.timeStamp - last > 150 || distance * delta < 0) distance = 0;
      last = e.timeStamp;
      const before = distance;
      distance += delta;
      if (Math.abs(before) < 32 && Math.abs(distance) >= 32) advance(delta);
    },
    { passive: false, signal },
  );

  // Cancel inertial page scrolling during a one-finger swipe only.
  // Leave taps, pinch zoom, and gestures inside native controls alone.
  let touch;
  window.addEventListener(
    "touchstart",
    (e) => {
      touch =
        e.touches.length === 1 && !nativeInput(e.target) ? e.touches[0] : null;
    },
    { passive: true, signal },
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      if (touch && e.cancelable) e.preventDefault();
    },
    { passive: false, signal },
  );
  window.addEventListener(
    "touchcancel",
    () => {
      touch = null;
    },
    { signal },
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (!touch) return;
      const dx = touch.clientX - e.changedTouches[0].clientX;
      const dy = touch.clientY - e.changedTouches[0].clientY;
      touch = null;
      const delta = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (!blocked() && Math.abs(delta) >= 42) advance(delta);
    },
    { signal },
  );
}

let suspended = false;
export function mount({ slides, index, jump, reduced, signal }) {
  const restoration = history.scrollRestoration;
  history.scrollRestoration = "manual";
  if (suspended) ScrollTrigger.enable();
  else gsap.registerPlugin(ScrollTrigger);
  suspended = false;
  const stops = [];
  const starts = slides.map((slide, i) => {
    const first = stops.length;
    stops.push({ i, f: -1 });
    const groups = new Set(
      [...slide.querySelectorAll(".fragment")].map((el) =>
        Number(el.dataset.fragmentIndex),
      ),
    );
    for (const f of [...groups].sort((a, b) => a - b)) stops.push({ i, f });
    return first;
  });
  const last = stops.length - 1;
  function current() {
    const i = index();
    // During reverse navigation Reveal can briefly report the visible element
    // count instead of the group index. Never let that spill into another slide.
    return Math.min(
      starts[i] + (Reveal.getIndices().f ?? -1) + 1,
      (starts[i + 1] ?? stops.length) - 1,
    );
  }
  const blocked = () =>
    Reveal.isOverview() ||
    Reveal.isPaused() ||
    document.documentElement.classList.contains("dx-switching") ||
    document.querySelector("dialog[open],#dx-picker:not([hidden])");
  const track = document.createElement("div");
  track.className = "dx-track";
  const meter = document.createElement("div");
  meter.className = "dx-story-progress";
  document.body.append(track, meter);
  document.documentElement.classList.add("dx-story");

  let stride, at;
  function follow() {
    if (signal.aborted) return;
    const step = current();
    const top = step * stride;
    if (Math.abs(window.scrollY - top) > 0.5) window.scrollTo(0, top);
    if (step !== at) {
      gsap.to(meter, {
        scaleX: (step + 1) / stops.length,
        duration: at == null || reduced ? 0 : 0.24,
        ease: "power2.out",
        overwrite: true,
      });
    }
    at = step;
  }
  function measure() {
    stride = Math.round(Math.max(210, Math.min(innerHeight * 0.46, 480)));
    track.style.height = innerHeight + stride * last + "px";
    follow();
  }
  measure();
  // Support direct scroll positioning and assistive input without a second
  // snap timer that could undo a keyboard, toolbar or slide navigator action.
  const trigger = ScrollTrigger.create({
    start: 0,
    end: () => Math.max(1, last * stride),
    onUpdate() {
      if (blocked() || ScrollTrigger.isRefreshing || signal.aborted) return;
      const target = Math.max(
        0,
        Math.min(last, Math.round(window.scrollY / stride)),
      );
      if (target !== current()) {
        const { i, f } = stops[target];
        jump(i, f);
      }
      follow();
    },
  });
  const events = [
    "slidechanged",
    "fragmentshown",
    "fragmenthidden",
    "overviewhidden",
    "resumed",
  ];
  for (const name of events) Reveal.on(name, follow);
  window.addEventListener(
    "resize",
    () => {
      measure();
      trigger.refresh();
    },
    { signal },
  );
  bindGestures(signal, blocked);
  return () => {
    for (const name of events) Reveal.off(name, follow);
    trigger.kill();
    if (!ScrollTrigger.getAll().length) {
      ScrollTrigger.disable();
      suspended = true;
    }
    gsap.killTweensOf(meter);
    meter.remove();
    track.remove();
    document.documentElement.classList.remove("dx-story");
    history.scrollRestoration = restoration;
    window.scrollTo(0, 0);
  };
}
