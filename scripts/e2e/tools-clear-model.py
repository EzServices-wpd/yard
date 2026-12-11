"""Tools stop covering the model (Growth review item 11).

Usage: python3 scripts/e2e/tools-clear-model.py http://127.0.0.1:8131 [--out DIR]

At 1440x900 and 390x844, on a kitchen base with doors:
  (a) a tool that reframes the model folds the More tray when it turns on, and the cards over the bench
      (window.__yardFrame.overlays) leave at least 65% of the canvas height free above them;
  (b) See inside / Open doors are on screen without opening More, and the same chip turns the tool off again;
  (c) the picked piece's Remove needs two taps: one tap arms it (parts unchanged), it disarms by itself, the
      second tap removes, and Ctrl+Z brings the part back.
Exits 1 on any failure. Zero network beyond the origin; no xAI calls (the build is a known object).
"""
import argparse, os, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yard_browser import launch, wait_ready, watch

ap = argparse.ArgumentParser()
ap.add_argument("base", nargs="?", default="http://127.0.0.1:8131")
ap.add_argument("--out", default="")
A = ap.parse_args()
Q = "kitchen base cabinet 30 wide 24 deep 34 tall two doors"
PIECES = "() => document.querySelector('[data-yard-pieces]')?.getAttribute('data-yard-pieces')"
FREE = "() => { const f = window.__yardFrame; return f ? Math.min(f.viewport.h, ...f.overlays.map(o => o.top)) / f.viewport.h : 0 }"
fails = []

def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

def run(b, name, ctx_kw):
    ctx = b.new_context(**ctx_kw); pg = ctx.new_page(); d = watch(pg)
    pg.goto(f"{A.base}/workspace?offline=1&test=1&q={quote(Q)}", wait_until="domcontentloaded")
    wait_ready(pg, 120000, name, d, A.out); pg.wait_for_timeout(2500)
    tray = pg.locator("#yard-tray"); more = pg.locator('[data-yard-more="1"]')
    for tool in ("inside", "operate"):
        chip = pg.locator(f'[data-yard-tool="{tool}"]:visible').first
        check(chip.count() > 0 and not tray.is_visible(), f"{name} {tool}: chip on screen with More closed")
        more.click(); pg.wait_for_timeout(500)
        check(tray.is_visible(), f"{name} {tool}: More opens the tray")
        st = lambda: (chip.get_attribute("aria-pressed"), chip.inner_text())
        s0 = st(); chip.click(); pg.wait_for_timeout(2500); s1 = st()
        check(not tray.is_visible(), f"{name} {tool}: the tray folds when the tool turns on")
        free = pg.evaluate(FREE)
        check(free >= 0.65, f"{name} {tool}: cards leave {free:.0%} of the canvas height free (>= 65%)")
        if A.out: pg.screenshot(path=os.path.join(A.out, f"{name}-{tool}.png"))
        chip.click(); pg.wait_for_timeout(1500)
        check(s1 != s0 and st() == s0, f"{name} {tool}: the same chip turns it off ({s0} -> {s1} -> {st()})")
    # Remove: select by one click on the model, then two taps.
    pg.wait_for_timeout(1500)
    box = pg.locator("canvas").first.bounding_box(); f = pg.evaluate("() => window.__yardFrame")
    xs, ys = [c["x"] for c in f["corners"]], [c["y"] for c in f["corners"]]
    mx, my = box["x"] + (min(xs) + max(xs)) / 2, box["y"] + (min(ys) + max(ys)) / 2
    rm = pg.locator("[data-yard-remove]"); n0 = pg.evaluate(PIECES)
    for dx, dy in [(0, 0), (-40, 10), (40, -10), (0, 40), (0, -40), (-80, 0), (80, 0)]:
        pg.mouse.click(mx + dx, my + dy); pg.wait_for_timeout(700)
        if rm.count(): break
    check(rm.count() == 1, f"{name} remove: a piece row with Remove shows after one click on the model")
    rm.click(); pg.wait_for_timeout(600)
    check(pg.evaluate(PIECES) == n0 and rm.get_attribute("data-yard-remove") == "armed", f"{name} remove: one tap arms, parts unchanged ({n0})")
    rm.focus(); pg.keyboard.press("Escape")
    check(pg.evaluate(PIECES) == n0 and rm.get_attribute("data-yard-remove") == "idle", f"{name} remove: Escape disarms")
    check(pg.locator("[data-yard-remove] + [role=status]").count() == 1, f"{name} remove: the armed state has a live region")
    rm.click(); pg.wait_for_timeout(3400)
    check(rm.count() == 1 and rm.get_attribute("data-yard-remove") == "idle", f"{name} remove: disarms by itself")
    rm.click(); rm.click(); pg.wait_for_timeout(1200)
    n1 = pg.evaluate(PIECES)
    check(int(n1) == int(n0) - 1, f"{name} remove: the second tap removes the part ({n0} -> {n1})")
    pg.keyboard.press("Control+z"); pg.wait_for_timeout(1200)
    check(pg.evaluate(PIECES) == n0, f"{name} remove: Ctrl+Z brings it back")
    check(not d["errors"], f"{name}: no page errors {d['errors'][:2]}")
    ctx.close()

if A.out: os.makedirs(A.out, exist_ok=True)
with sync_playwright() as p:
    b = launch(p, **({"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}))
    try:
        run(b, "desktop", dict(viewport={"width": 1440, "height": 900}))
        run(b, "phone", dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2))
    finally:
        b.close()
print("FAILED: " + "; ".join(fails) if fails else "ALL PASS"); sys.exit(1 if fails else 0)
