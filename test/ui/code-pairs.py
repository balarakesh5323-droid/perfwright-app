# Brackets and quotes close themselves, as in other editors.
page.fill("#gen", "traffic light")
page.press("#gen", "Enter")
page.click('#modes [data-mode="code"]')
page.click('[data-code="edit"]') if page.locator('[data-code="edit"]').count() else None


def typed(keys):
    page.fill("#csrc", "")
    page.focus("#csrc")
    for key in keys:
        page.keyboard.press(key)
    value = page.input_value("#csrc")
    at = page.evaluate("document.querySelector('#csrc').selectionStart")
    return value[:at] + "|" + value[at:]


for keys, want in (
    (["("], "(|)"),
    (["["], "[|]"),
    (['"'], '"|"'),
    (["(", ")"], "()|"),
    (["(", "Backspace"], "|"),
    (['"', "a", '"'], '"a"|'),
    (["d", "o", "n", "'", "t"], "don't|"),
    (["x", "ArrowLeft", "("], "(|x"),
    ([" ", " ", "x", "Home"], "  |x"),
    ([" ", " ", "x", "Home", "Home"], "|  x"),
):
    got = typed(keys)
    check(f"typing {' '.join(keys)!r}", got == want, repr(got))
