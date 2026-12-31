# A lead to a part off the board has the colour menu a jumper has.
import json

parts = [{"ref": "R1", "id": "pot-panel", "x": 4, "y": 3, "rot": 0}, {"ref": "R2", "id": "res-quarter", "x": 14, "y": 3, "rot": 0}]
nets = [{"name": "A", "pins": ["R1.2", "R2.1"]}]
project = {"board": {"cols": 24, "rows": 14}, "parts": parts, "nets": nets}
page.set_input_files(
    "#file", files=[{"name": "lead.json", "mimeType": "application/json", "buffer": json.dumps(project).encode()}]
)
page.wait_for_function("window.__pw.doc.parts.length === 2")
page.click('#stage g[data-ref="R1"] .hit', button="right", force=True)
page.click('#ctx [data-act="case"]')
page.locator("#stage [data-lead]").dispatch_event("contextmenu")
check("a lead offers the wire colours", "Wire colour, net A" in page.inner_text("#ctx"), page.inner_text("#ctx"))
page.click('#ctx button:has-text("Violet")')
check("the picked colour is on the lead", page.locator('#stage path.lead[stroke="#8d5bd0"]').count() == 1)
page.locator("#stage [data-pad]").first.dispatch_event("contextmenu")
check("its pad offers them too", "Wire colour, net A" in page.inner_text("#ctx"))
page.keyboard.press("Escape")
check(
    "a part drawn over a lead takes the click, not the lead",
    page.evaluate(
        "!!(document.querySelector('#stage [data-lead]').compareDocumentPosition("
        "document.querySelector('#stage g[data-ref]')) & Node.DOCUMENT_POSITION_FOLLOWING)"
    ),
)
