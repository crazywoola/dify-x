"""Run from the repo root with Python Playwright and Chromium installed."""

import asyncio
import functools
import shutil
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]

# Visit each leaf, including vertical stacks. Exclude hidden presenter text,
# decorative SVGs and deliberately scrollable code panes from the viewport check.
AUDIT = """
async () => {
  const slides = Reveal.getSlides();
  const ids = slides.map(s => s.dataset.id);
  const failures = [];
  if (Reveal.VERSION !== '6.0.2' || !Reveal.getPlugin('notes') || !Reveal.getPlugin('zoom'))
    failures.push('runtime or plugins');
  if (!slides.length || new Set(ids).size !== slides.length || ids.includes(undefined))
    failures.push('missing or duplicate slide IDs');
  if (document.querySelectorAll('.dx-results button').length !== slides.length)
    failures.push('navigator count');
  Reveal.configure({transition:'none', backgroundTransition:'none', hash:false});
  for (const [index, slide] of slides.entries()) {
    const {h,v} = Reveal.getIndices(slide);
    Reveal.slide(h, v, 999);
    await new Promise(requestAnimationFrame);
    if (Reveal.getCurrentSlide() !== slide) failures.push('navigation at '+index);
    const nodes = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      const el = node.parentElement;
      if (!node.data.trim() || el.closest('aside,script,style,svg,.visually-hidden,.notes,[aria-hidden=true]'))
        continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
      if (r.bottom > innerHeight+2 || r.right > innerWidth+2 || r.x < -2 || r.y < -2) {
        failures.push(slide.dataset.id+' overflow '+node.data.trim().slice(0,40));
        break;
      }
    }
  }
  return {count: slides.length, failures};
}
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


async def check(browser, base, deck, limit):
    async with limit:
        page = await browser.new_page(
            viewport={"width": 1440, "height": 810}, reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(15000)
        try:
            await page.goto(base + deck, wait_until="domcontentloaded", timeout=45000)
            await page.wait_for_function("window.Reveal?.isReady()")
            await page.evaluate("document.fonts.ready")
            if deck.startswith("aispeech/"):
                await page.wait_for_function("document.querySelector('.slides mjx-container')")
                await page.evaluate("MathJax.startup.promise.then(() => true)")
                if await page.locator(".slides mjx-merror").count():
                    errors.append("MathJax rendering failed")
            report = await page.evaluate(AUDIT)
            errors.extend(report["failures"])
            await page.set_viewport_size({"width": 390, "height": 844})
            await page.wait_for_function("Reveal.isScrollView()")
            await page.locator(".dx-menu").click()
            number = min(5, report["count"])
            await page.locator(".dx-dialog input").fill(str(number))
            await page.keyboard.press("Enter")
            await page.wait_for_function(
                """n => !document.querySelector('.dx-dialog').open &&
                    document.querySelectorAll('.scroll-page section')[n-1] === Reveal.getCurrentSlide()""",
                arg=number,
            )
            print(deck, report["count"], errors or "OK", flush=True)
            return report["count"], errors
        except Exception as exc:
            print(deck, errors, exc, flush=True)
            return 0, [str(exc)]
        finally:
            await page.close()


async def run(base):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=shutil.which("chromium"))
        limit = asyncio.Semaphore(4)
        pages = sorted(f.relative_to(ROOT).as_posix() for f in ROOT.glob("*/index*.html"))
        reports = await asyncio.gather(*(check(browser, base, f, limit) for f in pages))
        await browser.close()
        print(len(reports), "decks,", sum(n for n, _ in reports), "slides")
        if not reports or any(errors for _, errors in reports):
            raise SystemExit(1)


if __name__ == "__main__":
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        asyncio.run(run(f"http://127.0.0.1:{server.server_port}/"))
