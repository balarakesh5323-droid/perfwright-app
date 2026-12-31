# Wires, the eraser, names, the files tree, the editor's keys, Ctrl+S and Stop.
import json
import os

page.keyboard.press("Escape")
page.evaluate("document.getElementById('gallery').hidden || (document.getElementById('gallery').hidden = true)")
shots = os.environ.get("SHOTS")


def shot(page, name):
    if shots:
        page.screenshot(path=f"{shots}/{name}.png")


def middle(page, selector):
    r = page.locator(selector).first.bounding_box()
    return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


board = {
    "board": {"cols": 30, "rows": 20},
    "parts": [
        {"ref": "M1", "id": "arduino-nano", "x": 2, "y": 3},
        {"ref": "M2", "id": "arduino-nano", "x": 13, "y": 3},
    ],
    "nets": [],
    "routes": {
        "traces": [{"net": None, "manual": True, "cells": [[22, 9], [27, 9]]}],
        "wires": [{"net": None, "manual": True, "a": [22, 5], "b": [27, 5]}],
    },
}
page.evaluate("t => navigator.clipboard.writeText(t)", json.dumps(board))
page.keyboard.press("Control+v")
page.wait_for_function("window.__pw.doc.parts.length === 2")
count = "[window.__pw.doc.routes.traces.length, window.__pw.doc.routes.wires.length]"
check("the progress strip is off until asked for", not page.locator("#flow").is_visible())
check("turn and 3D sit with the views", page.locator("#vtop ~ #vspin ~ #v3d").count() == 1)
shot(page, "1-design")

wire = '#stage [data-c="wire:0"]'
page.mouse.click(*middle(page, wire))
check("a left click on a wire opens nothing", page.locator("#ctx").is_visible() is False)
x, y = middle(page, wire)
page.mouse.move(x, y)
page.mouse.down()
page.mouse.move(x, y + 60, steps=6)
page.mouse.up()
check("a press and drag reroutes it", page.evaluate("JSON.stringify(window.__pw.doc.routes.wires[0])").count("[") > 2, page.evaluate("JSON.stringify(window.__pw.doc.routes.wires[0])"))
page.keyboard.press("Control+z")
page.mouse.click(*middle(page, wire), button="right")
text = page.locator("#ctx").inner_text() if page.locator("#ctx").is_visible() else ""
check("right click gives the wire's menu, with removal", "Remove wire" in text, text)
shot(page, "2-wire-menu")
page.keyboard.press("Escape")

page.click("#vbot")
page.wait_for_timeout(200)
x, y = middle(page, '#stage [data-c="trace:0"]')
wx, wy = middle(page, wire)
page.click('[data-tool="erase"]')
page.mouse.move(x, y)
page.mouse.down()
page.mouse.move(wx, wy)  # one jump, as a quick hand makes
page.mouse.up()
left = page.evaluate("[window.__pw.doc.routes.traces.length, window.__pw.doc.routes.wires.length]")
check("the eraser takes all it is swept over", left == [0, 0], left)
page.keyboard.press("Control+z")
check("and one undo brings the stroke back", page.evaluate("[window.__pw.doc.routes.traces.length, window.__pw.doc.routes.wires.length]") == [1, 1])
page.click('[data-tool="select"]')
page.click("#vtop")

page.mouse.click(*middle(page, '#stage [data-ref="M1"]'), button="right")
page.get_by_text("Pinout and value").click()
page.wait_for_timeout(300)
r = page.locator("#pinouth").bounding_box()
check("Pinout and value brings the pins into view", r is not None and 0 < r["y"] < 700, r)
shot(page, "3-pinout")

page.fill('[data-name="M1"]', "Sender")
page.locator('[data-name="M1"]').press("Tab")
check("a part can be renamed", page.evaluate("window.__pw.doc.parts[0].name") == "Sender")
page.mouse.click(*middle(page, '#stage [data-ref="M2"]'))
page.fill('[data-name="M2"]', "sender")
page.locator('[data-name="M2"]').press("Tab")
check("but not to a name already taken", page.evaluate("window.__pw.doc.parts[1].name") is None)

saved = page.evaluate("window.__stopped = 0, addEventListener('keydown', e => { if (e.key === 's' && e.ctrlKey) window.__stopped = e.defaultPrevented }, true), 0")
page.click('#modes [data-mode="code"]')
page.wait_for_selector("#csrc")
check("the files are a folder for each board", page.locator("#files [data-board]").count() == 2 and "Sender" in page.locator("#files").inner_text())
shot(page, "4-files")
page.click('#files [data-board="M1"]')
check("a folder closes", page.locator('#files [data-file="M1"]').count() == 0)
page.click('#files [data-board="M1"]')

code = page.locator("#csrc")
value = lambda: page.evaluate("document.querySelector('#csrc').value")
code.click()
code.press("Control+a")
page.keyboard.insert_text("alpha\nbeta")
code.press("Control+s")
check("Ctrl+S in the editor never reaches the browser", page.evaluate("window.__stopped") is True)
code.press("Control+Home")
for _ in range(5):
    code.press("Shift+ArrowRight")
page.keyboard.press("(")
check("a bracket goes round the selection", value() == "(alpha)\nbeta", repr(value()))
code.press("Alt+ArrowDown")
check("Alt+Down moves the line", value() == "beta\n(alpha)", repr(value()))
code.press("Shift+Alt+ArrowDown")
check("Shift+Alt+Down copies it", value() == "beta\n(alpha)\n(alpha)", repr(value()))
code.press("Control+Shift+K")
check("Ctrl+Shift+K deletes it", value() == "beta\n(alpha)", repr(value()))
code.press("Control+]")
check("Ctrl+] indents", value().split("\n")[1].startswith("  "), repr(value()))
page.click("#title") if page.locator("#title").count() else code.blur()
page.evaluate("dispatchEvent(new Event('blur')), dispatchEvent(new Event('focus'))")
page.keyboard.press("Control+z")
check("undo is still there after leaving the editor", value() == "beta\n(alpha)", repr(value()))

code.click()
code.press("Control+a")
page.keyboard.insert_text("ab")
typed = page.evaluate(
    """() => document.querySelector('#csrc').dispatchEvent(
        new KeyboardEvent('keydown', {key: ']', ctrlKey: true, altKey: true, bubbles: true, cancelable: true}))"""
)
check("AltGr brackets are left to the keyboard", typed is True and value() == "ab", repr(value()))
code.press("Control+a")
page.keyboard.insert_text("void setup() {}\nvoid loop() {}\n")
code.press("Control+s")
page.click("#crun")
page.wait_for_timeout(400)
check("Stop is offered while it runs", page.locator("#cstop").is_enabled())
page.click("#cstop")
check("and ends the run", page.locator("#cstate").inner_text() == "Not running" and page.locator("#cstop").is_disabled(), page.locator("#cstate").inner_text())
shot(page, "5-stopped")
