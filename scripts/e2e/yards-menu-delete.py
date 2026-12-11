"""
Saved yards: the × arms first. One tap arms (name "Tap again to remove", red), a second removes; Escape, another row, the
3 s timeout and opening a yard disarm; Escape leaves the Options menu open. axe `button-name` is clean on the ×.

  VITE_AUTH_ENABLED=false (a signed-in dev user) makes the "On your account" list show; its server functions are mocked here.
  AXE_JS=/path/to/axe.min.js [CHROME=/path/to/chrome] [SHOTS=dir] python3 scripts/e2e/yards-menu-delete.py http://127.0.0.1:8091
Needs playwright (python) and axe-core on disk (not a repo dependency). Exit 1 on any failure.
"""
import base64, json, os, re, sys
from playwright.sync_api import sync_playwright

U = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8091"
AXE = open(os.environ["AXE_JS"]).read()
SHOTS = os.environ.get("SHOTS")
PROMPTS = ["bookcase 36 wide 72 tall 12 deep", "toy chest 30 wide 16 deep 18 tall"]
fails = []

def check(ok, what):
    print(("ok   " if ok else "FAIL ") + what)
    if not ok: fails.append(what)

def build(pg, q):
    pg.goto(U + "/workspace?q=" + q.replace(" ", "+") + "&test=1", wait_until="domcontentloaded", timeout=120000)
    for _ in range(120):
        if re.search(r"[1-9]\d* parts", pg.locator("body").inner_text()): break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1500)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for name, kw in [("desktop", dict(viewport={"width": 1440, "height": 900})), ("phone", dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True))]:
        pg = b.new_context(**kw).new_page()
        for q in PROMPTS: build(pg, q)
        def opts():
            if not pg.locator("[data-yard-yards]").count():
                pg.get_by_label("Options: size, view and build options").click()
            pg.wait_for_selector("[data-yard-yards]")
        opts()
        x = pg.locator("[data-yard-yard-delete]"); x.nth(1).wait_for()
        state = lambda: pg.eval_on_selector_all("[data-yard-yard-delete]", "els=>els.map(e=>e.dataset.yardYardDelete+'|'+e.getAttribute('aria-label'))")
        check(len(state()) == 2 and all(s == "idle|Remove" for s in state()), f"{name}: two saved yards, each × is idle and named Remove: {state()}")
        pg.add_script_tag(content=AXE)
        found = pg.evaluate("async()=>(await axe.run(document.querySelector('[data-yard-yards]'),{runOnly:['button-name']})).violations.map(v=>v.id+' x'+v.nodes.length)")
        check(not found, f"{name}: axe button-name {found or 'clean'}")
        # one tap arms and removes nothing
        x.nth(0).click()
        check(state() == ["armed|Tap again to remove", "idle|Remove"], f"{name}: first tap arms only that row: {state()}")
        check(pg.locator("[data-yard-yards] [role=status]").first.inner_text() == "Tap again to remove", f"{name}: the live region announces it")
        if SHOTS: pg.screenshot(path=f"{SHOTS}/yards-delete-armed-{name}.png")
        # arming another row disarms the first (one armed id)
        x.nth(1).click()
        check(state() == ["idle|Remove", "armed|Tap again to remove"], f"{name}: arming the other row disarms the first: {state()}")
        # Escape disarms and keeps the menu open
        x.nth(1).focus(); pg.keyboard.press("Escape")
        check(state() == ["idle|Remove", "idle|Remove"] and pg.locator("[data-yard-yards]").count() == 1, f"{name}: Escape disarms, menu stays open: {state()}")
        # nothing armed: Escape closes the menu as before
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        check(pg.locator("[data-yard-yards]").count() == 0, f"{name}: Escape with nothing armed still closes Options")
        opts()
        # 3 s timeout disarms
        x.nth(0).click(); pg.wait_for_timeout(3400)
        check(state() == ["idle|Remove", "idle|Remove"], f"{name}: after 3 s it disarms by itself: {state()}")
        # blur disarms
        x.nth(0).click(); pg.get_by_text("On this device").click()
        check(state() == ["idle|Remove", "idle|Remove"], f"{name}: blur disarms: {state()}")
        # second tap within 3 s removes that yard only
        names = pg.eval_on_selector_all("[data-yard-yards] ul:first-of-type li > button:first-child", "els=>els.map(e=>e.textContent)")
        x.nth(0).click(); x.nth(0).click()
        left = pg.eval_on_selector_all("[data-yard-yards] ul:first-of-type li > button:first-child", "els=>els.map(e=>e.textContent)")
        check(len(left) == 1 and left[0] == names[1] and len(state()) == 1, f"{name}: second tap removes only the first yard: {names} -> {left}")
        check(pg.evaluate("JSON.parse(localStorage.getItem('yard_library_v1')).length") == 1, f"{name}: gone from storage too")
        pg.context.close()
    # "On your account": the same yard is in both lists, so one tap must arm exactly one ×; the second removes it remotely.
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    rows = ["shared-1", "remote-only-1"]  # shared-1 is also the id of the yard built on this device
    card = lambda i: '{"t":10,"i":%d,"p":{"k":["id","name","prompt","kind","savedAt"],"v":[{"t":1,"s":"%s"},{"t":1,"s":"Remote %s"},{"t":1,"s":"p"},{"t":1,"s":"k"},{"t":1,"s":"2026-12-01"}]},"o":0}' % (i, rows[i - 2], rows[i - 2])  # noqa
    wrap = lambda v: '{"t":10,"i":0,"p":{"k":["result","error","context"],"v":[%s,{"t":2,"s":1},{"t":11,"i":4,"p":{"k":[],"v":[]},"o":0}]},"o":0}' % v
    deleted = []
    def serverfn(route):
        req = route.request
        fn = json.loads(base64.urlsafe_b64decode(req.url.split("/_serverFn/")[1].split("?")[0] + "==")).get("export", "")
        if fn.startswith("listRemoteYards"):
            body = wrap('{"t":9,"i":1,"a":[%s,%s],"o":0}' % (card(2), card(3)))
        elif fn.startswith("deleteRemoteYard"):
            deleted.append(req.post_data or "")
            body = wrap('{"t":10,"i":1,"p":{"k":["ok"],"v":[{"t":2,"s":2}]},"o":0}')
        else:
            return route.continue_()
        route.fulfill(status=200, content_type="application/json", headers={"x-tss-serialized": "true"}, body=body)
    pg.route("**/_serverFn/**", serverfn)
    build(pg, PROMPTS[0])
    pg.evaluate("""(id) => {
      const lib = JSON.parse(localStorage.getItem('yard_library_v1')), old = lib[0].id;
      for (const k of ['yard_full_' + old, 'yard_project_v1']) localStorage.setItem(k.replace(old, id), localStorage.getItem(k).split(old).join(id));
      localStorage.removeItem('yard_full_' + old); lib[0].id = id; localStorage.setItem('yard_library_v1', JSON.stringify(lib));
    }""", rows[0])
    mid = rows[0]
    pg.goto(U + "/workspace?test=1", wait_until="domcontentloaded"); pg.wait_for_timeout(3000)
    if not pg.locator("[data-yard-yards]").count(): pg.get_by_label("Options: size, view and build options").click()
    x = pg.locator("[data-yard-yard-delete]"); x.nth(2).wait_for()
    state = lambda: pg.eval_on_selector_all("[data-yard-yard-delete]", "els=>els.map(e=>e.dataset.yardYardDelete)")
    check(len(state()) == 3, f"account: 1 on this device + 2 on your account: {state()}")
    x.nth(0).click(); x.nth(1).click()
    check(state() == ["idle", "armed", "idle"], f"account: the same yard in both lists arms only the row tapped: {state()}")
    x.nth(1).click()
    pg.wait_for_timeout(500)
    check(len(deleted) == 1 and mid in deleted[0] and len(state()) == 2, f"account: second tap calls deleteRemoteYard once for that id and drops the row: {len(deleted)} {state()}")
    check(pg.evaluate("JSON.parse(localStorage.getItem('yard_library_v1')).length") == 1, "account: the copy on this device is still there")
    ctx.close()
    b.close()
sys.exit(1 if fails else 0)
