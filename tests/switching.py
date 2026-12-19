"""Exercise live switches and navigation with normal animation timing."""

import functools
import shutil
import threading
from http.server import ThreadingHTTPServer

from playwright.sync_api import sync_playwright

from slides import ROOT, QuietHandler


def open_workshop(page, base, engine, position=""):
    page.goto(
        base + "stripe-agent-workshop/index.html?engine=" + engine + position,
        wait_until="domcontentloaded",
    )
    page.wait_for_function(
        "id => document.documentElement.dataset.engine === id", arg=engine
    )


def position(page):
    return page.evaluate("[Reveal.getIndices().h, Reveal.getIndices().f]")


def library(page, base):
    page.goto(base + "?lang=zh&engine=story")
    first = page.locator("#results .entry").first
    first.evaluate("el => window.firstCard = el")
    for engine in ("space", "classic", "story"):
        page.click(f"#engines [data-engine={engine}]")
        assert first.evaluate("el => el === window.firstCard"), "Library rebuilt"
        expected = None if engine == "classic" else engine
        actual = first.evaluate("el => new URL(el.href).searchParams.get('engine')")
        assert actual == expected


def live_switch(page, base):
    open_workshop(page, base, "story")
    for _ in range(3):
        page.keyboard.press("ArrowRight")
    page.wait_for_function("Reveal.getIndices().h === 1 && Reveal.getIndices().f === 1")
    page.evaluate("window.initialSlide = Reveal.getCurrentSlide()")
    for engine in ("story", "space", "classic", "story", "classic", "space", "story"):
        page.keyboard.press("m")
        page.click(f".dx-engines [data-engine={engine}]")
        page.wait_for_function(
            """id => !document.querySelector('.dx-dialog').open &&
                     !document.activeElement.closest('.dx-dialog') &&
                     document.documentElement.dataset.engine === id""",
            arg=engine,
        )
        assert page.evaluate("Reveal.getCurrentSlide() === window.initialSlide"), engine
        assert page.evaluate("Reveal.getIndices().f") == 1, engine
        assert page.locator(".present .fragment.visible").count() == 3, engine
        assert page.locator(".dx-dock").count() == int(engine != "classic"), engine
    page.keyboard.press("ArrowLeft")
    assert page.evaluate("Reveal.getIndices().f") == 0


def picker_and_reader(page, base):
    page.set_viewport_size({"width": 390, "height": 844})
    open_workshop(page, base, "story", "#/1/0/1")
    page.evaluate("window.sameDocument = document")
    page.click(".dx-choice")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    page.wait_for_selector("html[data-engine=space]")
    assert position(page) == [1, 1]
    assert not page.locator(".dx-universe").is_visible()
    page.click(".dx-choice")
    page.keyboard.press("Escape")
    assert not page.locator("#dx-picker").is_visible()
    assert not page.locator(".dx-universe").is_visible()
    for controls_visible in (False, True):
        page.keyboard.press("a")
        page.wait_for_function(
            "visible => !document.body.classList.contains('dx-audience') === visible",
            arg=controls_visible,
        )
        assert page.locator(".dx-dock").is_visible() == controls_visible
        assert position(page) == [1, 1]
    page.click(".dx-menu")
    page.click("[data-view]")
    page.wait_for_function("Reveal.isScrollView() && Reveal.getIndices().f === 1")
    page.click(".dx-menu")
    page.click(".dx-engines [data-engine=story]")
    page.wait_for_selector("html[data-engine=story]")
    assert page.evaluate("window.sameDocument === document")
    assert position(page) == [1, 1]


def spatial(page, base):
    open_workshop(page, base, "space", "#/1/0/0")
    assert not page.locator(".dx-universe").is_visible(), "Deep link opened the map"
    # Observe the whole transition, including brief overlays that a final
    # screenshot or a reduced-motion test would miss.
    page.evaluate("""() => {
        const map = document.querySelector('.dx-universe');
        window.flashes = 0;
        window.observer = new MutationObserver(() => {
            if (map.classList.contains('dx-visible')) window.flashes++;
        });
        window.observer.observe(map, { attributes: true, attributeFilter: ['class'] });
    }""")
    for key in ("ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft"):
        page.keyboard.press(key)
    page.wait_for_timeout(750)
    assert page.evaluate("observer.disconnect(); window.flashes") == 0, "Map flashed"
    assert position(page) == [1, 0]
    page.keyboard.press("o")
    page.wait_for_selector("body.dx-mapped")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("document.body.classList.contains('dx-mapped')")
    assert position(page) == [1, 0]
    page.keyboard.press("Enter")
    page.wait_for_function(
        "!document.body.classList.contains('dx-mapped') && Reveal.getIndices().h === 2"
    )


def wheel(page, base):
    open_workshop(page, base, "story")
    page.mouse.move(600, 360)
    page.mouse.wheel(0, 1800)
    page.wait_for_function("Reveal.getIndices().h > 0")
    # Let momentum and snapping settle before checking for a second advance.
    page.wait_for_timeout(700)
    assert position(page) == [1, -1]


def run(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        for test in (library, live_switch, picker_and_reader, spatial, wheel):
            page = browser.new_page(reduced_motion="no-preference")
            page.set_default_timeout(10000)
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            try:
                test(page, base)
                assert not errors, errors
                print(test.__name__, "OK", flush=True)
            finally:
                page.close()
        browser.close()


if __name__ == "__main__":
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        run(f"http://127.0.0.1:{server.server_port}/")
