# A click on a jumper offers colours; the pick shows on the board, survives Route and can be undone.
page.keyboard.press("Escape")
page.evaluate("if (document.getElementById('gallery').hidden) document.getElementById('demos').click()")
page.click("#gallery [data-demo]")


def hole(x, y):
    return page.evaluate(
        """([x, y]) => { const s = document.querySelector('#stage svg'), cell = s.viewBox.baseVal.width / window.__pw.doc.board.cols;
        const p = new DOMPoint((x + 0.5) * cell, (y + 0.5) * cell).matrixTransform(s.getScreenCTM()); return [p.x, p.y]; }""",
        [x, y],
    )


# a jumper by hand, on an empty row near the bottom
row = page.evaluate("window.__pw.doc.board.rows - 2")
page.keyboard.press("j")
page.mouse.click(*hole(1, row))
page.mouse.click(*hole(8, row))
page.mouse.click(*hole(8, row))
page.keyboard.press("v")
wire = "window.__pw.doc.routes.wires.findIndex(w => w.manual)"
stroke = f"""() => [...document.querySelectorAll('#stage polyline')].some(l => l.getAttribute('stroke') === '#8d5bd0')"""


def click_wire(button="left"):
    at = page.evaluate(f"""() => {{ const l = document.querySelector(`#stage [data-c="wire:${{{wire}}}"]`);
        const p = l.getPointAtLength(l.getTotalLength() / 2).matrixTransform(l.getScreenCTM());
        return [p.x, p.y]; }}""")
    page.mouse.click(*at, button=button)


click_wire()
check("a left click on a jumper opens nothing", not page.is_visible("#ctx"))
click_wire("right")
check("a right click on a jumper offers colours", page.is_visible("#ctx") and "Violet" in page.inner_text("#ctx"))
page.click("#ctx button:has-text('Violet')")
check("the pick is drawn on the board", page.evaluate(stroke))
page.click("#undo")
check("and can be undone", not page.evaluate(stroke))
click_wire("right")
page.click("#ctx button:has-text('Violet')")
page.click("#route")
page.wait_for_timeout(500)
check("a hand wire keeps its colour when the board is routed", page.evaluate(stroke))
click_wire("right")
page.keyboard.press("Escape")
page.keyboard.press("Delete")
check("Delete still removes the clicked wire", not page.evaluate(stroke))
check("and closes the menu", not page.is_visible("#ctx"))
