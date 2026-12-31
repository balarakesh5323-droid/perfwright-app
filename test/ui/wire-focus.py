# A chosen wire lights up along its line; no box is drawn round it, even after a key press.
page.evaluate("document.querySelector('#demos').click()") if page.locator("#gallery").is_hidden() else None
page.click('#gallery [data-demo="555 blinker 2 Hz"]')
page.click("#vsch")
page.locator("#stage [data-wire]").first.focus()
page.keyboard.press("Shift")
style = page.evaluate(
    "(() => { const g = document.querySelector('#stage [data-wire]:focus-visible');"
    " return g && [getComputedStyle(g).outlineStyle, getComputedStyle(g.querySelector('polyline')).strokeWidth]; })()"
)
check("a focused wire has no box, its line lights up", style == ["none", "3.2px"], style)
page.screenshot(path="/tmp/shot-wire.png")
page.click("#vtop")
