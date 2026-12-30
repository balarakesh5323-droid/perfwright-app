# The simple layout hides the extra bars without changing their own settings.
page.keyboard.press("Escape")
bars = ["#activity", "#foot", "#zoom"]
shown = lambda: [page.is_visible(b) for b in bars]


def flip():
    page.keyboard.press("Control+,")
    page.click("#pref-simple")
    page.keyboard.press("Escape")


flip()
check("the simple layout hides the extra bars", not any(shown()), str(shown()))
check("and keeps the tool row, the parts and the panel", all(page.is_visible(s) for s in ["#route", "#left", "#right"]))
flip()
check("turning it off brings them back", all(shown()), str(shown()))
