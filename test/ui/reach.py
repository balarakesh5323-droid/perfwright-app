# Things that are also reachable by a button, not only by command search.
import pathlib

if page.locator("#gallery").is_visible():
    page.click("#gallery [data-x]")
for x, y in ((100, 100), (210, 180), (420, 260)):
    page.click('#plist .part[data-id="ne555"]')
    page.locator("#stage svg").click(position={"x": x, "y": y})
page.keyboard.press("Escape")
page.keyboard.press("Control+a")
page.click("[data-g-across]")
xs = sorted(page.evaluate("window.__pw.doc.parts.map(p => p.x)"))
check("space evenly across is a button on a selection of three", len(xs) == 3 and abs((xs[1] - xs[0]) - (xs[2] - xs[1])) <= 1, xs)
page.click("[data-g-down]")
ys = sorted(page.evaluate("window.__pw.doc.parts.map(p => p.y)"))
check("and so is space evenly down", abs((ys[1] - ys[0]) - (ys[2] - ys[1])) <= 1, ys)
page.keyboard.press("Escape")
page.click("#v3d")
with page.expect_download() as got:
    page.click('[data-v3d="step"]')
data = pathlib.Path(got.value.path()).read_bytes()
check("the 3D view saves a STEP file", got.value.suggested_filename.endswith(".step") and data.startswith(b"ISO-10303-21;"))
page.click("#view3d [data-close]")
page.keyboard.press("?")
link = page.locator('#keys a[href$="command-line.md"]')
check("the shortcuts window links to the command line and MCP page", link.is_visible())
page.click("#keys [data-close]")
