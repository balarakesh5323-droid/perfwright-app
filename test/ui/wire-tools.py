page.keyboard.press("Escape")
page.evaluate("if (document.getElementById('gallery').hidden) document.getElementById('demos').click()")
page.click("#gallery [data-demo]")
page.wait_for_timeout(300)


def hole(x, y):
    return page.evaluate(
        """([x, y]) => { const s = document.querySelector('#stage svg'), cell = s.viewBox.baseVal.width / window.__pw.doc.board.cols;
        const p = new DOMPoint((x + 0.5) * cell, (y + 0.5) * cell).matrixTransform(s.getScreenCTM()); return [p.x, p.y]; }""",
        [x, y],
    )


def middle():
    return page.evaluate(
        """() => { const l = document.querySelector('#stage [data-c="wire:0"]');
        const p = l.getPointAtLength(l.getTotalLength() / 2).matrixTransform(l.getScreenCTM()); return [p.x, p.y]; }"""
    )


page.click("#route")
page.wait_for_timeout(300)
count = "window.__pw.doc.routes.wires.length"
page.mouse.click(*middle(), button="right")
page.click("#ctx >> text=Thickness and current")
page.select_option("#wireawg", "26")
page.fill("#wireamps", "5")
page.click("#wiredlg button[value=save]")
page.wait_for_timeout(200)
check("a wire too thin for its current is reported", "AWG 26 wire takes 2.2 A" in page.inner_text("body"))

before = page.evaluate("window.__pw.doc.nets.map(n => n.amps || 0)")
page.mouse.click(*middle(), button="right")
page.click("#ctx >> text=Thickness and current")
page.fill("#wireamps", "-3")
page.click("#wiredlg button[value=save]")
check("a current below zero is not taken", page.is_visible("#wiredlg"))
page.keyboard.press("Escape")
check("and Esc leaves the wire as it was", page.evaluate("window.__pw.doc.nets.map(n => n.amps || 0)") == before)

page.mouse.click(*middle(), button="right")
page.click("#ctx >> text=Lock wire")
page.wait_for_timeout(200)
locked = "window.__pw.doc.routes.wires.filter(w => w.locked).length"
page.click("#undo")
check("undo frees the wire", page.evaluate(locked) == 0)
page.click("#redo")
check("and redo locks it", page.evaluate(locked) == 1)
page.keyboard.press("Control+k")
page.fill("#cmdq", "Remove all wires")
page.keyboard.press("Enter")
page.wait_for_timeout(300)
check("Remove all wires leaves a locked one", page.evaluate(count) == 1, page.evaluate(count))

page.keyboard.press("Control+k")
page.fill("#cmdq", "Measure a distance")
page.keyboard.press("Enter")
page.wait_for_timeout(200)
page.mouse.click(*hole(1, 18))
page.mouse.click(*hole(5, 18))
said = page.text_content("#stage .tape text")
check("the ruler gives the distance", said == "10.2 mm (4 × 0 holes)", said)
page.keyboard.press("Escape")
check("and Esc puts it away", not page.query_selector("#stage .tape"))

page.keyboard.press("Control+k")
page.keyboard.type("Measure a distance")
page.keyboard.press("Enter")
count = page.evaluate("window.__pw.doc.parts.length")
page.locator("#left .part").first.click()
check("picking a part puts the ruler away", page.evaluate("!document.querySelector('#stage .tape')"))
free = hole(*page.evaluate("[window.__pw.doc.board.cols - 4, window.__pw.doc.board.rows - 4]"))
page.mouse.click(free[0], free[1])
check("and the next click places it", page.evaluate("window.__pw.doc.parts.length") == count + 1)
