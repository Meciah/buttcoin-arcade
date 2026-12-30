"""Run with the same server and browsers as site.py. No public scores are sent."""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:3000/"
MOCK = """
window.cutoff = Date.parse("2026-12-29T14:00:00Z");
window.sent = [];
window.handlers = {};
window.mqtt = {connect:()=>({
 on(event, callback) {
   handlers[event]=callback;
   if(event==="connect") setTimeout(callback,0);
 },
 subscribe(path){window.subscription=path},
 unsubscribe(){window.subscription=null},
 publish(path,data,opts,ack){sent.push({path,row:JSON.parse(data),opts});ack?.()}
})}
"""


def check(engine):
    opts = {}
    if engine.name == "chromium" and os.getenv("CHROMIUM_PATH"):
        opts["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = engine.launch(**opts)
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(6000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ROOT) else r.abort())
    page.add_init_script(MOCK)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    js = page.evaluate
    page.goto(ROOT)
    alias = page.input_value("#player")
    assert alias.startswith("buttcoiner-") and len(alias) == 16
    page.click(".ticker button")
    assert js("document.querySelector('.ticker-track').style.animationPlayState==='paused'")
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    assert page.input_value("#player")==alias
    assert js("document.querySelector('.ticker-track').style.animationPlayState==='paused'")
    js("""localStorage.setItem('buttcoin-arcade-solitaire-0',JSON.stringify([{name:"Gold",score:1,at:cutoff-1},{name:"Gold",score:61,at:cutoff}]));
        localStorage.setItem('buttcoin-arcade-solitaire-1',JSON.stringify([{name:"Gold",score:59,at:cutoff+1}]))""")
    js("""() => {
      localStorage.setItem("buttcoin-arcade-best", "999");
      localStorage.setItem("buttcoin-arcade-flappy", JSON.stringify([{score:999,at:cutoff-1}]));
      localStorage.setItem("buttcoin-arcade-board-pinball", JSON.stringify([
        {id:"butt-expired",game:"pinball",score:99999,at:cutoff-1,name:"Expired"}]));
      localStorage.setItem("buttcoin-casino-v1", JSON.stringify({
        chips:1000, rounds:{}, peaks:[{score:9000,at:cutoff-1,table:"slots"}]}));
    }""")
    page.fill("#player", "Buttcoiner")
    page.click(".player-strip button")
    assert js("ArcadePlayer.name()") == alias
    page.fill("#player", "Red Peach")
    page.click('a.cab[href="pinball.html"]')
    page.wait_for_function("window.subscription")
    assert js("ArcadePlayer.name()") == "Red Peach"
    js("score=20000;lives=1;lose()")
    assert js("sent.length===1 && sent[0].row.score===20000 && sent[0].opts.retain")
    js("ButtBoard.recordRun(900)")
    assert js("sent.length===1")
    js("handlers.close();ButtBoard.recordRun(21000); handlers.connect()")
    assert js("sent.length===2 && sent[1].row.score===21000")
    page.goto(ROOT+"leaderboard.html#pinball")
    page.wait_for_function("window.subscription")
    assert js("document.querySelector('#ranking').options.length") == 8
    assert page.inner_text("[data-board-best]") == "21,000"
    js("""() => {
      const send=(id,name,score,game='pinball')=>handlers.message(subscription.slice(0,-1)+id,
        JSON.stringify({id,game,name,score,at:cutoff}));
      send('butt-123456','BUTTCOINER',22000);
      send('butt-234567','Red Peach',21000);
      send('butt-234567','Red Peach',1);
      send('butt-345678','Wrong board',33000,'flappy');
      send('butt-456789','Bad score',0);
      send(ArcadePlayer.id,'Spoof',99999);
    }""")
    page.wait_for_function("document.querySelectorAll('[data-board=community] li').length===3")
    assert page.locator("[data-board=community] .score-rank").all_text_contents() == ["#1","#2","#2"]
    assert "buttcoiner-23456" in page.inner_text("[data-board=community]")
    assert " · " in page.inner_text(".mine")
    page.fill("#player", "Gold")
    page.press("#player","Enter")
    assert js("sent.at(-1).row.name==='Gold' && sent.at(-1).row.score===21000")
    page.select_option("#ranking","minesweeper")
    page.wait_for_function("subscription.endsWith('minesweeper/+')")
    page.click("#play-ranked")
    page.wait_for_function("window.subscription")
    page.select_option("#setting",index=2)
    assert js("settingIndex()===2")
    js("finish('Lost',false)")
    assert not js("sent.length")
    js("reset();elapsed=72000;finish('Won',true);reset();elapsed=52000;finish('Won',true)")
    assert js("sent.at(-1).row.score===52 && sent.at(-1).row.game==='minesweeper'")
    page.select_option("#setting",index=0)
    assert js("subscription.endsWith('minesweeper/+') && ButtBoard.personalBest()===52")
    page.goto(ROOT+"checkers.html?mode=1")
    page.wait_for_function("window.subscription")
    jump = """position=Array(64).fill(0);position[42]=1;position[35]=position[21]=-1;
    play(legal(position,1)[0]);play(options[0])"""
    js(jump)
    assert js("sent.length===1 && sent[0].row.game==='checkers' && sent[0].row.score===1")
    page.select_option("#setting",index=3)
    js(jump)
    assert js("!subscription && sent.length===1")
    page.goto(ROOT+"leaderboard.html#solitaire-1")
    page.wait_for_function("window.subscription")
    assert page.input_value("#ranking") == "solitaire"
    assert js("ButtBoard.personalBest()===59")
    page.reload()
    assert page.locator("[data-board=local] li").count()==2
    boards = js("Rankings.boards")
    for board in boards:
        page.goto(ROOT+board["url"])
        page.wait_for_function("window.subscription")
        assert js("subscription") == "buttcoin-arcade/v1/board/"+board["slug"]+"/+"
        assert js("document.querySelector('[data-board-link]').hash") == "#"+board["slug"]
        assert js("ArcadePlayer.name()") == "Gold"
        slug = board["slug"]
        if slug=="flappy":
            assert js("!sent.length && !ButtBoard.personalBest()")
            page.click("canvas")
            page.wait_for_selector(".resultBoard")
            js("ButtBoard.recordRun(8)")
        elif board["type"]=="points":
            js("score=25000;lives=1;lose();wakeFrame()")
        elif slug=="checkers":
            js(jump)
        else:
            js("elapsed=41000;finish('Won',true)")
        page.wait_for_selector(".resultBoard")
        assert js("document.querySelector('.resultBoard').hash") == "#" + slug
        assert js("sent.at(-1).row.game") == slug
        page.click("#help")
        page.click(".postBest")
        assert "Posted Gold" in page.inner_text("dialog[open]")
        page.click("dialog[open] form button")
    for game in ["slots","blackjack","roulette","poker"]:
        page.goto(ROOT+game+".html")
        page.wait_for_function("window.subscription")
        assert js("subscription.endsWith('/'+machine.id+'/+')")
        assert page.locator("#panel [data-action=chip]").count()==5
        if game=="poker":
            page.click('[data-action=chip][data-value="25"]')
            assert "25 / 50" in page.inner_text("#panel")
            page.click('[data-action=deal]')
            page.wait_for_function("round?.active && round.bet===25 && round.cpuBet===50")
            page.reload()
            assert js("round.unit===25 && account.chips===1005")
            assert page.is_disabled("#refill")
            assert page.locator("[data-action=chip]").count()==0
        if game=="slots":
            js("""() => {
              R.slots = bet => ({bet,paid:bet*6,line:[0,0,0],stops:[0,0,0]});
              return transact("deal",5);
            }""")
            assert js("sent.length===2 && sent[0].row.game==='stack' && sent[0].row.score===1025 && sent[1].row.score===25")
            js("transact('deal',1)")
            assert js("sent.at(-1).row.score===5")
            js("""() => {
              const send=(id,score,at)=>handlers.message(subscription.slice(0,-1)+id,
                JSON.stringify({id,game:'slots',name:'Guest',score,at}));
              send('butt-expired',1000,cutoff-1);
              send('butt-old',500,cutoff);
              send('butt-new',1,cutoff+1);
              send('butt-new',5,cutoff);
            }""")
        page.click("#winsBtn")
        assert page.is_visible("#wins[open]")
        assert js("document.querySelector('[data-board-link]').hash")== "#"+game
        if game=="slots":
            page.wait_for_selector('#wins [data-board=community] li:nth-child(3)')
            assert page.locator("#wins [data-board=community] .score-pts").all_text_contents()==["+5 chips","+1 chip","+500 chips"]
            page.click("[data-board-link]")
            page.wait_for_selector(".show-wins")
            assert page.locator("#ranking option").count()==5
            assert page.locator("[data-board=local] .score-pts").all_text_contents()==["+5 chips","+25 chips"]
            assert not page.is_visible(".board-stats")
            page.select_option("#ranking","stack")
            page.wait_for_selector(".show-stacks")
            assert page.inner_text("[data-board-best]")=="1,030"
            assert page.locator("[data-board=local] .score-pts").all_text_contents()==["1,030","1,025"]
            assert page.locator(".mine .score-name").inner_text()=="Gold (you)"
            page.click(".board-tabs a:first-child")
            page.wait_for_function("subscription.endsWith('flappy/+')")
            assert page.locator("#ranking option").count()==8
        else:
            page.click('[aria-label="Close recent wins"]')
            assert not page.is_visible("#wins")
    page.goto(ROOT+"chat.html")
    assert page.input_value("#chatName") == "Gold"
    assert not errors, errors
    print(engine.name, "names, ranked games, ties, mode changes and reconnect passed")
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        for name in sys.argv[1:] or ["chromium"]:
            check(getattr(playwright,name))
