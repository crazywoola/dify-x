"""Exercise both playback engines on every translated and standalone deck."""

import asyncio
import functools
import shutil
import threading
from http.server import ThreadingHTTPServer

from playwright.async_api import async_playwright

from slides import ROOT, QuietHandler

AT = "i => Reveal.getSlides()[i] === Reveal.getCurrentSlide()"


async def check(browser, base, deck, limit):
    async with limit:
        page = await browser.new_page(
            viewport={"width": 1440, "height": 810}, reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(12000)
        try:
            for engine in ("space", "story"):
                await page.goto(base + deck + "?engine=" + engine,
                                wait_until="domcontentloaded", timeout=45000)
                await page.wait_for_function(
                    "id => document.documentElement.dataset.engine === id", arg=engine
                )
                count = await page.evaluate("Reveal.getSlides().length")
                if engine == "space":
                    await page.wait_for_selector(".dx-thumbnails .dx-images")
                    nodes = page.locator(".dx-node")
                    assert await nodes.locator(".dx-thumb").count() == count
                    assert await nodes.first.locator(".dx-thumb").is_visible()
                    assert await nodes.count() == count
                    await nodes.nth(4).click()
                    await page.wait_for_function(AT, arg=4)
                    await page.keyboard.press("o")
                    await page.wait_for_selector("body.dx-mapped")
                    await page.click("[data-open]")
                    await page.wait_for_selector("body:not(.dx-mapped)")
                else:
                    await page.evaluate("window.scrollTo(0,document.body.scrollHeight)")
                    await page.wait_for_function(AT, arg=count-1)
                    await page.evaluate("window.scrollTo(0,0)")
                    await page.wait_for_function(AT, arg=0)
                    await page.keyboard.press("ArrowRight")
                    await page.wait_for_function("scrollY>0")
                await page.keyboard.press("m")
                await page.fill(".dx-dialog input", "3")
                await page.keyboard.press("Enter")
                await page.wait_for_function(AT, arg=2)
                await page.set_viewport_size({"width": 390, "height": 844})
                await page.wait_for_function("innerWidth===390 && !Reveal.isScrollView()")
                await page.wait_for_function(AT, arg=2)
                await page.set_viewport_size({"width": 1440, "height": 810})
        except Exception as exc:
            errors.append(f"{engine} {exc}")
        finally:
            print(deck, errors or "OK", flush=True)
            await page.close()
        return errors


async def run(base):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=shutil.which("chromium"))
        limit = asyncio.Semaphore(3)
        paths = sorted(f.relative_to(ROOT).as_posix() for f in ROOT.glob("*/index*.html"))
        reports = await asyncio.gather(*(check(browser, base, f, limit) for f in paths))
        await browser.close()
        if not reports or any(reports):
            raise SystemExit(1)
        print(f"{len(paths)} entries passed in both engines")


if __name__ == "__main__":
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        asyncio.run(run(f"http://127.0.0.1:{server.server_port}/"))
