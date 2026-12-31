# Random but repeatable clicks, drags and keys: nothing may throw, and the project must still save and open.
import json
import os
import random

E = page.evaluate
E("document.getElementById('gallery').hidden || (document.getElementById('gallery').hidden = true)")
example = json.loads((root / "examples" / "555-blinker.json").read_text())


def load():
    E("d => { window.__pw.doc = d }", example)


load()
KEYS = ["Escape", "Delete", "Backspace", "r", "f", "v", "w", "x", "e", "n", "l", "g", "m", "h", "1", "2", "3", "4",
        "Control+z", "Control+y", "Control+a", "Control+c", "Control+v", "Control+d", "Control+s", "Control+k",
        "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Shift+ArrowDown", "Enter", "Tab", "+", "-", "0", "?", "/"]
steps = int(os.environ.get("MONKEY_STEPS", "300"))


def anywhere(box):
    return box["x"] + random.random() * box["width"], box["y"] + random.random() * box["height"]


def press_somewhere():
    buttons = page.locator("button:visible:enabled")
    n = buttons.count()
    if not n:
        return
    b = buttons.nth(random.randrange(n))
    # left alone: things that leave the page or open the system's own windows
    words = ((b.get_attribute("id") or "") + " " + (b.inner_text() or "") + " " + (b.get_attribute("title") or "")).lower()
    if any(w in words for w in ("print", "open file", "import", "upload", "download", "export", "share", "github", "desktop", "back up", "restore", "camera", "photo", "connect", "install", "reload")):
        return
    b.click(timeout=1000, force=True)


for seed in (11, 23):
    random.seed(seed)
    load()
    trail, broken = [], None
    for i in range(steps):
        stage = page.locator("#stage").bounding_box() or {"x": 0, "y": 0, "width": 1000, "height": 700}
        what = random.choice(["click"] * 4 + ["drag"] * 2 + ["right", "double", "wheel"] + ["key"] * 5 + ["button"] * 3 + ["type"])
        try:
            if what == "click":
                page.mouse.click(*anywhere(stage))
            elif what == "right":
                page.mouse.click(*anywhere(stage), button="right")
            elif what == "double":
                page.mouse.dblclick(*anywhere(stage))
            elif what == "drag":
                page.mouse.move(*anywhere(stage))
                page.mouse.down()
                page.mouse.move(*anywhere(stage), steps=4)
                page.mouse.up()
            elif what == "wheel":
                page.mouse.move(*anywhere(stage))
                page.mouse.wheel(0, random.choice([-240, 240]))
            elif what == "key":
                what = random.choice(KEYS)
                page.keyboard.press(what)
            elif what == "button":
                press_somewhere()
            else:
                page.keyboard.type(random.choice(["555 blinker", "<img src=x onerror=window.__bad=1>", "10k", "R1", '"&', "gnd"]))
        except Exception as e:  # a button that moved or is covered is not a fault of the page
            if not any(w in str(e) for w in ("Timeout", "not visible", "not attached", "outside of the viewport")):
                raise
        trail.append(what)
        if i % 20 == 19 and not E("""() => { const d = window.__pw.doc, refs = d.parts.map(p => p.ref);
                return new Set(refs).size === refs.length && !!JSON.stringify(d) && !window.__bad }"""):
            broken = i
            break
    check(f"monkey seed {seed}: project stays sound", broken is None, trail[-25:])
    check(f"monkey seed {seed}: no markup gets in through typed text", E("!window.__bad && !document.querySelector('img[src=x]')"), trail[-25:])
    page.reload()
    page.wait_for_selector("#stage svg")
    check(f"monkey seed {seed}: the page opens again with what was left", E("Array.isArray(window.__pw.doc.parts)"))
    page.keyboard.press("Escape")
    E("document.getElementById('gallery').hidden || (document.getElementById('gallery').hidden = true)")
