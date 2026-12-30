"""Run against a local server like boards.py. All score uploads are mocked."""
import os
from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:3000/"


def check(engine):
    opts = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        opts["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = engine.launch(**opts)
    page = browser.new_page(viewport={"width": 320, "height": 568}, has_touch=True)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.sent = []; window.handlers = {};
      Object.defineProperty(navigator, 'clipboard', {value:{writeText:t=>window.copied=t}});
      window.mqtt = {connect:()=>({
        on(event, callback) { handlers[event]=callback },
        subscribe(){}, unsubscribe(){},
        publish(path,data,opts,ack){ sent.push({row:JSON.parse(data),ack}) }
      })}""")
    js = page.evaluate
    page.goto(ROOT)
    start = page.locator(".ticker-track span").first.text_content()
    page.reload()
    assert start != page.locator(".ticker-track span").first.text_content()
    js("""localStorage.setItem("buttcoin-arcade-best-pinball","99999");
      localStorage.setItem("buttcoin-arcade-mahjong-0-seconds","1")""")
    page.goto(ROOT+"pinball.html")
    assert js("best === 0")
    js("score=2000;lives=1;lose();wakeFrame()")
    page.wait_for_selector(".copyScore")
    assert js("best === 2000 && !sent.length && ButtBoard.personalBest()===best")
    page.click(".copyScore")
    assert js("copied.includes('2,000 points') && copied.endsWith('/pinball.html')")
    page.wait_for_function("!document.querySelector('.recordCoin')")
    page.emulate_media(reduced_motion="reduce")
    page.goto(ROOT+"mahjong.html")
    assert page.inner_text("#best") == "Best —"
    js("handlers.connect()")
    assert js("sent.length===1 && sent[0].row.game==='pinball' && sent[0].row.score===2000")
    js("sent[0].ack(new Error('offline'))")
    assert js("!!localStorage.getItem('buttcoin-pending-pinball')")
    page.wait_for_function("sent.length===2",timeout=12000)
    js("sent[1].ack()")
    assert not js("localStorage.getItem('buttcoin-pending-pinball')")
    assert js("board.firstChild.offsetWidth>=34 && view.scrollHeight<=view.clientHeight+1")
    page.get_by_role("button",name="Zoom",exact=True).click()
    assert js("board.firstChild.offsetWidth>=56 && view.scrollTop>0")
    page.get_by_role("button",name="Fit",exact=True).click()
    js("elapsed=60000;finish('Won',true)")
    assert js("!document.querySelector('.recordCoin') && ButtBoard.personalBest()===60")
    js("reset();elapsed=40000;finish('Won',true);sent[2].ack()")
    assert js("JSON.parse(localStorage.getItem('buttcoin-pending-mahjong')).score===40")
    js("sent[3].ack()")
    assert page.inner_text("#best") == "Best 0:40"
    page.reload()
    assert page.inner_text("#best") == "Best 0:40"
    js("""handlers.message('buttcoin-arcade/v1/board/mahjong/butt-1234',
      JSON.stringify({name:'Bob',game:'mahjong',id:'butt-1234',score:1,at:Date.now()+86400000}))""")
    assert js("ButtBoard.rankFor('butt-1234')===0")
    assert not errors, errors
    print(engine.name, "offline retry, stale acknowledgments, personal bests, copy, lore and tile fit passed")
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        check(playwright.chromium)
