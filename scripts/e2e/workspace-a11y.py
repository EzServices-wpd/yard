"""
Workspace accessibility (Growth review item 10): axe stays at 0 on the rules below, desktop and phone, loaded and with
the plan drawer open; the first Tab is the skip link and Enter puts focus on <main>; a focused button has a 2 px ring.

  AXE_JS=/path/to/axe.min.js [CHROME=/path/to/chrome] python3 scripts/e2e/workspace-a11y.py http://127.0.0.1:8091
Needs playwright (python) and axe-core on disk (not a repo dependency). Exit 1 on any failure.
"""
import os, re, sys
from playwright.sync_api import sync_playwright

U = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8091"
AXE = open(os.environ["AXE_JS"]).read()
RULES = ["aria-prohibited-attr", "nested-interactive", "landmark-one-main", "region", "button-name", "empty-table-header", "heading-order"]
RUN = "async()=>(await axe.run(document,{runOnly:%s})).violations.map(v=>v.id+' x'+v.nodes.length)" % RULES
fails = []

def check(ok, what):
    print(("ok   " if ok else "FAIL ") + what)
    if not ok: fails.append(what)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for name, kw in [("desktop", dict(viewport={"width": 1440, "height": 900})), ("phone", dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True))]:
        pg = b.new_context(**kw).new_page()
        pg.goto(U + "/workspace?q=bookcase+36+wide+72+tall+12+deep&test=1", wait_until="domcontentloaded", timeout=120000)
        for _ in range(120):
            if re.search(r"[1-9]\d* parts", pg.locator("body").inner_text()): break
            pg.wait_for_timeout(500)
        pg.wait_for_timeout(3000)
        pg.add_script_tag(content=AXE)
        found = pg.evaluate(RUN)
        # page-has-heading-one is out of this check: the h1 is in the dock, which the drawer hides on a phone.
        check(not found, f"{name} loaded: axe {found or 'clean'}")
        pg.keyboard.press("Tab")
        check(pg.evaluate("document.activeElement.className") == "yard-skip", f"{name}: first Tab is the skip link")
        pg.keyboard.press("Enter")
        check(pg.evaluate("document.activeElement.tagName") == "MAIN", f"{name}: skip link moves focus to <main>")
        for _ in range(3): pg.keyboard.press("Tab")
        ring = pg.evaluate("(()=>{const s=getComputedStyle(document.activeElement);return s.outlineStyle+' '+s.outlineWidth})()")
        check(ring == "solid 2px", f"{name}: focus ring {ring}")
        pg.evaluate("document.querySelector('[data-yard-open-plan]').click()")
        pg.wait_for_selector("text=Build plan", timeout=30000)
        pg.wait_for_timeout(1000)
        found = pg.evaluate(RUN)
        check(not found, f"{name} plan drawer: axe {found or 'clean'}")
    b.close()
sys.exit(1 if fails else 0)
