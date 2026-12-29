"""Browser checks. Serve the repository on 127.0.0.1:3000 and run with Python Playwright."""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:3000/"
CATEGORIES = {
    "arcade": ["flappy", "pinball", "breaker", "invaders"],
    "classics": ["solitaire", "minesweeper", "mahjong", "checkers"],
    "casino": ["blackjack", "slots", "poker", "roulette"],
}


def check(engine):
    options = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        options["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = engine.launch(**options)
    page = browser.new_page(has_touch=True, viewport={"width": 390, "height": 844})
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())

    def visit(name):
        page.goto(ROOT + name + ".html")
        page.evaluate("document.fonts.ready")
        assert not errors, (name, errors)

    visit("index")
    assert page.locator(".cab:visible").count() == 12
    for category, games in CATEGORIES.items():
        page.click('.filters a[href="#' + category + '"]')
        page.wait_for_function("document.querySelectorAll('.shelf:not([hidden])').length===1")
        assert page.locator(".cab:visible").count() == 4
        assert page.locator(".cab:visible").evaluate_all("els=>els.map(a=>a.getAttribute('href'))") == [g + ".html" for g in games]
        for game in games:
            visit(game)
            page.click("#help")
            page.click("dialog[open] form button")
            page.wait_for_function("!document.querySelector('dialog[open]')")
            # Exercise the fallback used on devices without native fullscreen.
            page.evaluate("() => {machine.requestFullscreen=()=>Promise.reject()}")
            page.click("#full")
            page.wait_for_selector(".machine.wide")
            assert page.evaluate("""[...document.querySelectorAll('.toolbar :is(a,button)')]
              .every(e=>e.offsetWidth>=44 && e.offsetHeight>=44)"""), game
            page.click("#full")
        visit("index")
    page.click('.cab[href="roulette.html"]')
    page.click(".toolbar a")
    page.wait_for_function("document.activeElement.classList.contains('roulette')")
    assert page.evaluate("scrollY>0 && location.hash==='#games'")
    page.click('.filters a[href="#classics"]')
    page.click('.cab[href="solitaire.html"]')
    page.focus("#board button")
    page.keyboard.press("Enter")
    page.wait_for_function("steps===1 && document.activeElement.closest('#board')!==null")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("document.activeElement.dataset.pile==='7'")
    page.select_option("#setting", "1")
    page.click('.restartPrompt [value="stay"]')
    page.wait_for_function("!paused && steps===1 && settingIndex()===0")
    page.click("#restart")
    page.click('.restartPrompt [value="restart"]')
    page.wait_for_function("!paused && steps===0")
    page.click(".toolbar a")
    assert page.url.endswith("#classics")
    visit("breaker")
    page.focus('[data-key="action"]')
    page.keyboard.press("Enter")
    page.wait_for_function("balls.length>0")
    page.click("#pauseBtn")
    page.click("#restart")
    page.keyboard.press("Escape")
    page.wait_for_function("!document.querySelector('.restartPrompt') && mode==='paused'")
    page.click(".cabinetPrompt")
    page.wait_for_function("mode==='play'")
    print(engine.name, "controls, category return, restart and keyboard passed")
    page.add_init_script("""for(const key of ['localStorage','sessionStorage']){
      Object.defineProperty(window,key,{get(){throw new DOMException('Denied','SecurityError')}})
    }""")
    for games in CATEGORIES.values():
        for game in games:
            visit(game)
            page.click("#muteBtn")
            if game in CATEGORIES["casino"]:
                assert "Temporary" in page.text_content(".cash small")
    visit("poker")
    page.click('[data-action="deal"]')
    page.wait_for_function("round?.active && account.chips===999")
    for name in ("chat", "leaderboard", "404"):
        visit(name)
    assert not errors, errors
    print(engine.name, "storage denial and community fallback passed")
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        for name in sys.argv[1:] or ["chromium"]:
            check(getattr(playwright, name))
