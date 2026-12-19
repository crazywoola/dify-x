import { gsap, ScrollTrigger } from "./vendor/motion.js";

// Reveal handles the actual navigation, including groups of fragments.
// A stream of trackpad momentum belongs to the same step as the first notch.
function bindGestures({ signal, blocked, bar, reduced }) {
  const layer = Reveal.getSlidesElement();
  const resting = layer.style.translate;
  const wheelThreshold = 32,
    swipeThreshold = 42,
    wheelGap = 150;
  let hint, spring, timeout, touch;
  // Apply feedback to the slide container. Reveal keeps its transforms
  // and the player can independently animate the incoming slide.
  function release(bounce = false) {
    clearTimeout(timeout);
    if (hint) hint.style.removeProperty("background-color");
    hint = null;
    spring?.cancel();
    spring = null;
    const from = layer.style.translate;
    if (from === resting) return;
    layer.style.translate = resting;
    if (bounce && layer.animate) {
      spring = layer.animate(
        [{ translate: from }, { translate: resting || "0 0" }],
        {
          duration: 150,
          easing: "cubic-bezier(.18,.78,.24,1)",
        },
      );
    }
  }
  function preview(delta, threshold, horizontal = false) {
    const direction = delta > 0 ? "next" : "prev";
    const button = bar.querySelector(`[data-${direction}]`);
    const amount = Math.min(1, Math.abs(delta) / threshold);
    if (button.disabled || Math.abs(delta) < 4) return release();
    if (hint !== button) release();
    hint = button;
    hint.style.backgroundColor = `rgb(144 188 255 / ${0.1 + 0.2 * amount})`;
    // A fragment belongs to the same page. Only highlight the arrow.
    if (
      reduced ||
      Reveal.availableFragments()[direction] ||
      Reveal.getCurrentSlide()
        .getAnimations?.()
        .some((a) => a.playState === "running")
    )
      return;
    const shift = -Math.sign(delta) * 8 * (1 - (1 - amount) ** 2);
    layer.style.translate = horizontal ? `${shift}px 0` : `0 ${shift}px`;
  }

  const advance = (delta) => (delta > 0 ? Reveal.next() : Reveal.prev());
  function nativeInput(target) {
    if (window.visualViewport?.scale > 1) return true;
    if (!(target instanceof Element)) return false;
    if (
      target.closest(
        ".dx-dock,.dx-scrubber,.dx-menu,dialog,input,textarea,select,[contenteditable],video,audio",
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
  function cancel(e) {
    if (e?.type === "resize" && e.target !== window) return;
    touch = null;
    // Suppress the tail of a wheel gesture interrupted by a key or click.
    if (distance) distance = Math.sign(distance) * wheelThreshold;
    release();
  }
  for (const name of [
    "pointerdown",
    "keydown",
    "blur",
    "resize",
    "touchcancel",
  ]) {
    window.addEventListener(name, cancel, { signal, capture: name !== "blur" });
  }
  signal.addEventListener("abort", cancel, { once: true });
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
      if (e.timeStamp - last > wheelGap || distance * delta < 0) distance = 0;
      last = e.timeStamp;
      if (Math.abs(distance) >= wheelThreshold) return;
      distance += delta;
      if (Math.abs(distance) >= wheelThreshold) {
        release();
        advance(delta);
      } else {
        preview(distance, wheelThreshold);
        clearTimeout(timeout);
        timeout = setTimeout(() => release(true), wheelGap);
      }
    },
    { passive: false, signal },
  );

  // Cancel inertial page scrolling during a one-finger swipe only.
  // Leave taps, pinch zoom, and gestures inside native controls alone.
  function swipe(point) {
    const dx = touch.clientX - point.clientX;
    const dy = touch.clientY - point.clientY;
    return Math.abs(dx) > Math.abs(dy) ? [dx, true] : [dy, false];
  }
  window.addEventListener(
    "touchstart",
    (e) => {
      cancel();
      if (e.touches.length === 1 && !blocked() && !nativeInput(e.target))
        touch = e.touches[0];
    },
    { passive: true, signal },
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      if (!touch) return;
      if (e.cancelable) e.preventDefault();
      if (blocked()) return cancel();
      const [delta, horizontal] = swipe(e.touches[0]);
      preview(delta, swipeThreshold, horizontal);
    },
    { passive: false, signal },
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (!touch) return;
      const [delta] = swipe(e.changedTouches[0]);
      touch = null;
      const commit = !blocked() && Math.abs(delta) >= swipeThreshold;
      release(!commit);
      if (commit) advance(delta);
    },
    { signal },
  );
  return cancel;
}

let suspended = false;
export function mount({ slides, index, jump, reduced, signal, bar }) {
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
    (e) => {
      if (e.target !== window) return;
      measure();
      trigger.refresh();
    },
    { signal },
  );
  const cancel = bindGestures({ signal, blocked, bar, reduced });
  const interruptions = [
    "slidechanged",
    "fragmentshown",
    "fragmenthidden",
    "overviewshown",
    "paused",
  ];
  for (const name of interruptions) Reveal.on(name, cancel);
  return () => {
    for (const name of interruptions) Reveal.off(name, cancel);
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
