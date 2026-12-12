import { gsap, ScrollTrigger, SplitText } from "./vendor/motion.js";

export function mount({ slides, index, jump, reduced, audience }) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const stage = Reveal.getRevealElement();
  // Each group of matching fragment indices is a separate stop in the narrative.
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
  const current = () => starts[index()] + (Reveal.getIndices().f ?? -1) + 1;
  let at = current(),
    driving = false;
  const track = document.createElement("div");
  track.className = "dx-track";
  const meter = document.createElement("div");
  meter.className = "dx-story-progress";
  document.body.append(track);
  if (!audience) document.body.append(meter);
  document.documentElement.classList.add("dx-story");
  history.scrollRestoration = "manual";
  let stride;
  function measure() {
    stride = Math.round(Math.max(210, Math.min(innerHeight * 0.46, 480)));
    track.style.height = innerHeight + stride * last + "px";
    window.scrollTo(0, at * stride);
  }
  measure();

  // Restore the original DOM on every exit, including rapid scrubbing.
  let entrance;
  function introduce(slide) {
    entrance?.revert();
    if (reduced || Reveal.isOverview()) return;
    entrance = gsap.context(() => {
      const heading = slide.querySelector("h1,h2");
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (heading && !heading.closest(".fragment,.visually-hidden")) {
        const plain =
          !heading.childElementCount &&
          heading.textContent.length <= 85 &&
          heading.offsetHeight <
            parseFloat(getComputedStyle(heading).fontSize) * 1.8;
        if (plain) {
          const split = SplitText.create(heading, {
            type: "words,chars",
            tag: "span",
            aria: "auto",
          });
          timeline.from(split.chars, {
            yPercent: 32,
            opacity: 0,
            stagger: { amount: 0.24 },
            duration: 0.43,
            onComplete: () => split.revert(),
          });
        } else timeline.from(heading, { y: 28, opacity: 0, duration: 0.5 });
      }
      const items = [
        ...slide.querySelectorAll(
          "article, figure, .card, .nordic-card, .tile, .step, .box, .pane, .node, .grid > div, .atlas-card",
        ),
      ].filter((el) => !el.closest(".fragment,aside") && !el.contains(heading));
      if (items.length) {
        timeline.from(
          items.slice(0, 10),
          { y: 34, opacity: 0, duration: 0.5, stagger: { amount: 0.26 } },
          0.09,
        );
      }
      const image = slide.querySelector(
        ".photo-bg, .slide-visual img, .split-visual-frame img, figure img",
      );
      if (image)
        timeline.from(
          image,
          { scale: 1.08, duration: 0.95, ease: "power2.out" },
          0,
        );
    }, slide);
  }
  function draw(position) {
    const step = Math.round(position);
    if (step !== at) {
      driving = true;
      at = step;
      const { i, f } = stops[at];
      jump(i, f);
      driving = false;
    }
    meter.style.transform = "scaleX(" + (position + 1) / stops.length + ")";
    if (reduced || Reveal.isOverview()) return;
    const delta = position - step;
    const neighbor = stops[step + Math.sign(delta)];
    const amount = neighbor && neighbor.i !== stops[step].i ? delta * 2 : 0;
    // Subtle perspective at the edges of each scene; text is full-size at rest.
    gsap.set(stage, {
      scale: 1 - amount * 0.045,
      yPercent: -amount * 3,
      opacity: 1 - Math.pow(amount, 4) * 0.76,
    });
  }
  const trigger = ScrollTrigger.create({
    start: 0,
    end: () => Math.max(1, last * stride),
    onUpdate: (self) => {
      if (!Reveal.isOverview() && !Reveal.isPaused())
        draw(self.progress * last);
    },
    snap: last
      ? {
          snapTo: 1 / last,
          directional: true,
          inertia: false,
          delay: 0.14,
          duration: reduced ? 0 : 0.28,
          ease: "power2.out",
        }
      : false,
  });
  function follow() {
    if (driving) return;
    trigger.getTween(true)?.kill?.();
    at = current();
    window.scrollTo(0, at * stride);
    draw(at);
  }
  Reveal.on("slidechanged", ({ currentSlide }) => {
    follow();
    introduce(currentSlide);
  });
  for (const name of [
    "fragmentshown",
    "fragmenthidden",
    "overviewhidden",
    "resumed",
  ])
    Reveal.on(name, follow);
  Reveal.on("overviewshown", () => {
    entrance?.revert();
    gsap.set(stage, { clearProps: "opacity,transform" });
  });
  window.addEventListener("resize", () => {
    measure();
    trigger.refresh();
  });
  introduce(Reveal.getCurrentSlide());
  draw(at);
}
