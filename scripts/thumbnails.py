"""Build the slide-map WebP sheets with Python Playwright, Chromium and Pillow.

Run python3 scripts/thumbnails.py to refresh the library, or pass one or more
entry points, e.g. python3 scripts/thumbnails.py milvus/index.html.
"""

import argparse
import asyncio
import functools
import io
import shutil
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image, ImageStat
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets" / "thumbnails"
COLUMNS = 5
WIDTH, HEIGHT = 400, 225

# Vertical stacks and groups of fragments use Reveal's own ordering.
SHOW = """async i => {
  const slide = Reveal.getSlides()[i];
  const {h, v} = Reveal.getIndices(slide);
  Reveal.slide(h, v, 999);
  await new Promise(requestAnimationFrame);
  if (Reveal.getCurrentSlide() !== slide) throw Error('Incorrect slide');
  const pictures = [...slide.querySelectorAll('img[src]')];
  if (slide.dataset.backgroundImage) {
    const bg = new Image();
    bg.src = slide.dataset.backgroundImage;
    pictures.push(bg);
  }
  await Promise.all(pictures.map(async img => {
    img.loading = 'eager';
    try {await img.decode()} catch {throw Error('Image unavailable: ' + img.src.slice(0,140))}
  }));
  if (slide.querySelector('[data-infographic]')) {
    while (!slide.querySelector('[data-infographic] svg')) await new Promise(requestAnimationFrame);
  }
  await document.fonts.ready;
  await new Promise(requestAnimationFrame);
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def tile(png):
    with Image.open(io.BytesIO(png)) as source:
        return source.convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)


async def render(browser, base, deck, limit):
    async with limit:
        page = await browser.new_page(
            viewport={"width": 1280, "height": 720}, reduced_motion="reduce"
        )
        try:
            await page.goto(
                base + deck.as_posix() + "?present=1&mode=slides", timeout=60000
            )
            await page.wait_for_function("window.Reveal?.isReady()")
            await page.add_style_tag(content="""
                /* Finish entry animations so elements that start hidden become visible. */
                *, *::before, *::after {
                  animation-duration: 0s !important;
                  animation-delay: 0s !important;
                  animation-iteration-count: 1 !important;
                  transition: none !important;
                }
                .dx-menu, .dx-dock, .controls, .slide-number, .reveal > .progress,
                .lang-switch, .language-switch, .slide-meta, body > .fixed, aside.notes {
                  display: none !important;
                }
            """)
            if deck.parent.name == "aispeech":
                await page.wait_for_selector(".slides mjx-container", state="attached")
                await page.evaluate("MathJax.startup.promise.then(() => true)")
                if await page.locator(".slides mjx-merror").count():
                    raise ValueError("MathJax rendering failed")
            count = await page.evaluate("""() => {
                Reveal.configure({hash:false, controls:false, progress:false, slideNumber:false});
                return Reveal.getSlides().length;
            }""")
            rows = (count + COLUMNS - 1) // COLUMNS
            sheet = Image.new("RGB", (COLUMNS * WIDTH, rows * HEIGHT), "white")
            for index in range(count):
                await asyncio.wait_for(page.evaluate(SHOW, index), 30)
                image = await asyncio.to_thread(tile, await page.screenshot())
                if max(ImageStat.Stat(image).stddev) < 2:
                    raise ValueError(f"Blank slide {index + 1}")
                sheet.paste(image, (index % COLUMNS * WIDTH, index // COLUMNS * HEIGHT))
            path = DEST / f"{deck.parent.name}-{deck.stem}.webp"
            encoded = io.BytesIO()
            await asyncio.to_thread(sheet.save, encoded, format="WEBP", quality=78)
            path.write_bytes(encoded.getvalue())
            print(path.name, count, "slides,", path.stat().st_size, "bytes", flush=True)
            return count
        except Exception as error:
            print(deck, "failed", str(error)[:600], flush=True)
            return 0
        finally:
            await page.close()


async def run(base, decks):
    DEST.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=shutil.which("chromium"))
        limit = asyncio.Semaphore(4)
        counts = await asyncio.gather(*(render(browser, base, d, limit) for d in decks))
        await browser.close()
    print(sum(bool(c) for c in counts), "sheets,", sum(counts), "slides")
    if not counts or not all(counts):
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("decks", type=Path, nargs="*")
    args = parser.parse_args()
    entries = args.decks or sorted(p.relative_to(ROOT) for p in ROOT.glob("*/index*.html"))
    # The Singapore deck already supplies a complete set of slide images.
    decks = [p for p in entries if p.parent.name != "agent-systems-sg"]
    if not decks:
        raise SystemExit(0)
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        asyncio.run(run(f"http://127.0.0.1:{server.server_port}/", decks))
