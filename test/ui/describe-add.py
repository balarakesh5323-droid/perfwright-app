# describing parts adds them to the design that is open
more(page, "#demos") if not page.locator("#gallery [data-demo]").first.is_visible() else None
page.click('#gallery [data-demo="servo with Pico"]')
page.wait_for_timeout(300)
had = page.evaluate("window.__pw.doc.parts.length")
page.fill("#gen", "add a buzzer and a button")
page.press("#gen", "Enter")
page.wait_for_timeout(1500)
ids = page.evaluate("window.__pw.doc.parts.map(p => p.id)")
check("the parts join the open design", len(ids) >= had + 2 and "servo-sg90" in ids and "buzzer-active" in ids, ids)
page.keyboard.press("Escape")
page.click("#undo")
page.wait_for_timeout(300)
check("one undo takes them back", page.evaluate("window.__pw.doc.parts.length") == had)

# a supply that cannot work is refused, one that is not used is pointed out
def describe(text):
    page.fill("#gen", text)
    page.press("#gen", "Enter")
    page.wait_for_timeout(1500)
    return page.inner_text("#panel")

had = page.evaluate("window.__pw.doc.parts.length")
said = describe("LED from 0 V 10 mA")
check("an LED from 0 V is refused on a board with parts too", "too low" in said and page.evaluate("window.__pw.doc.parts.length") == had, said[:200])
said = describe("LED from 9 V 10 mA")
check("a supply that is not used is pointed out", "You asked for 9 V" in said, said[:300])
said = describe("555 blinker 0 Hz")
check("a 0 Hz blinker is answered with the reason", "above 0" in said, said[:200])
page.click("#undo")
page.wait_for_timeout(300)

# an empty breadboard or stripboard stays what it is when parts are typed
for kind in ("bread", "strip"):
    page.keyboard.press("Control+k")
    page.fill("#cmdq", "new project")
    page.keyboard.press("Enter")
    page.wait_for_timeout(500)
    page.select_option("#kind", kind)
    page.wait_for_timeout(300)
    describe("add a LED and a button")
    board = page.evaluate("window.__pw.doc.board")
    check(f"typed parts keep the empty {kind}board", bool(board.get(kind)), board)

# more than eight of one part is said, not cut in silence
describe("add 10 LEDs")
check("a capped count is pointed out", "At most 8 of one part" in page.inner_text("body"), "")

# the empty board that is open keeps its size
page.keyboard.press("Control+k")
page.fill("#cmdq", "new project")
page.keyboard.press("Enter")
page.wait_for_timeout(500)
size = "[window.__pw.doc.board.cols, window.__pw.doc.board.rows]"
before = page.evaluate(size)
describe("add 2 led")
check("two typed parts do not resize the empty board", page.evaluate(size) == before, [before, page.evaluate(size)])
check("the start gallery does not cover the added parts", not page.is_visible("#gallery"))
page.screenshot(path="/tmp/add2led.png")
