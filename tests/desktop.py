"""Desktop and touch layout checks. Run with the server described in site.py."""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:3000/"
GAMES = ("flappy pinball breaker invaders solitaire checkers mahjong minesweeper "
         "blackjack poker slots roulette").split()


def check(engine):
    opts = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        opts["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = engine.launch(**opts)
    errors = []
    for touch in [False, True]:
        page = browser.new_page(has_touch=touch, reduced_motion="reduce")
        page.set_default_timeout(6000)
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())
        page.on("pageerror", lambda error: errors.append(str(error)))
        sizes = [(390, 844), (844, 390)] if touch else [
            (1366, 768), (1920, 1080), (1280, 720), (1024, 768),
            (960, 640), (768, 1024), (920, 490),
        ]
        for game in GAMES:
            page.set_viewport_size({"width": sizes[0][0], "height": sizes[0][1]})
            page.goto(ROOT + game + ".html")
            page.evaluate("document.fonts.ready")
            js = page.evaluate
            if not touch:
                page.click("#help")
                assert not js(r"/\b(tap|swipe|touch)\b/i.test(document.querySelector('dialog').innerText)"), game
                page.click("dialog[open] form button")
                if game == "minesweeper":
                    page.focus("#board button")
                    page.keyboard.press("f")
                    assert js("flags===1")
                    page.locator("#board button").first.click(button="right")
                    assert js("flags===0")
            for w, h in sizes:
                page.set_viewport_size({"width": w, "height": h})
                page.evaluate("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))")
                info = (engine.name, game, touch, w, h)
                if game in ("pinball", "invaders", "breaker"):
                    assert page.is_visible(".pad") == touch, info
                if game == "minesweeper":
                    assert page.is_visible("#actions .touchOnly") == touch, info
                if not touch:
                    assert not js(r"/\b(tap|swipe|touch)\b/i.test(document.body.innerText)"), info
                    issue = js("""[...document.querySelectorAll('.toolbar :is(a,button,h1)')].filter(el=>{
                      const r=el.getBoundingClientRect();
                      return r.width && (r.left<0 || r.right>innerWidth+1 || r.top<0 || r.bottom>innerHeight+1);
                    }).map(el=>el.textContent)""")
                    assert not issue, (info, issue)
                    if w >= 1024 and h >= 720:
                        assert js("""() => {
                          const lounge = document.querySelector('.lounge');
                          return !lounge || lounge.scrollHeight <= lounge.clientHeight+1;
                        }"""), info
            # Start with a physical key on desktop and the visible pad on touch.
            if game in ("breaker", "invaders", "pinball"):
                if touch:
                    page.set_viewport_size({"width": 390, "height": 844})
                    page.tap('[data-key="action"]')
                else:
                    page.keyboard.press("Space")
                page.wait_for_function("started" if game == "invaders" else "balls.length>0")
            if touch and game == "minesweeper":
                page.tap("#actions .touchOnly")
                page.locator("#board button").first.tap()
                assert js("flags===1")
            assert not errors, errors
        print(engine.name, "touch" if touch else "desktop", "passed")
        page.close()
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ["chromium"]:
            check(getattr(pw, name))
