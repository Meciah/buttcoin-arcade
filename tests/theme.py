"""Check game control fit on a local server. No traffic goes to the broker."""
import os
from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:3000/"
SIZES = [(320, 568), (360, 740), (430, 932), (568, 320), (844, 390),
         (768, 1024), (1024, 768), (1280, 720), (1920, 1080)]


def check(engine):
    options = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        options["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = engine.launch(**options)
    page = browser.new_page(has_touch=True, reduced_motion="reduce")
    page.set_default_timeout(7000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(ROOT)
    games = page.locator(".cab").evaluate_all("links => links.map(a=>a.href)")
    assert len(games) == 12
    for url in games:
        page.goto(url)
        page.evaluate("document.fonts.ready")
        assert page.evaluate("!!getComputedStyle(document.querySelector('main')).getPropertyValue('--paper-key')")
        for w, h in SIZES:
            page.set_viewport_size(dict(width=w, height=h))
            issues = page.evaluate("""() => {
              const controls = document.querySelectorAll(
                '.toolbar :is(a,button,h1), #actions button, .pad button, .actions button, #refill');
              return [...controls].filter(el=>{
                const r=el.getBoundingClientRect();
                return r.width && (r.left < -1 || r.right > innerWidth+1 ||
                  el.scrollWidth>el.clientWidth+2 || el.scrollHeight>el.clientHeight+2);
              }).map(el=>[el.textContent,el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
            }""")
            if issues:
                errors.append((url.split("/")[-1], w,h,issues))
        page.set_viewport_size(dict(width=320, height=568))
        page.click("#help")
        assert page.evaluate("""() => {
          const d = document.querySelector('dialog[open]');
          return d.scrollTop===0 && d.scrollWidth <= d.clientWidth+1 && d.offsetWidth <= innerWidth;
        }"""), url
        page.click("dialog[open] form button")
    browser.close()
    assert not errors, errors
    print(engine.name, "all game controls and compact help screens passed")


if __name__ == "__main__":
    with sync_playwright() as pw:
        check(pw.chromium)
