# Ctrl S writes to a chosen file and then back to the same one; opening that file makes no copy.
page.evaluate(
    """() => { window.disk = { writes: [], picks: 0 };
    const handle = { name: 'lamp.perfwright',
      createWritable: async () => ({ write: async t => disk.writes.push(t), close: async () => {} }),
      getFile: async () => new File([disk.writes.at(-1)], 'lamp.perfwright') };
    window.showSaveFilePicker = async () => (disk.picks++, handle);
    window.showOpenFilePicker = async () => [handle]; }"""
)
page.keyboard.press("Escape")
page.evaluate("if (document.getElementById('gallery').hidden) document.getElementById('demos').click()")
page.click("#gallery [data-demo]")
page.keyboard.press("Control+s")
page.wait_for_function("disk.writes.length === 1")
check("Ctrl S asks once and writes the project", page.evaluate("disk.picks === 1 && JSON.parse(disk.writes[0]).parts.length > 0"))
page.fill("#pname", "Desk lamp")
page.press("#pname", "Enter")
check("a change marks the file as behind", page.inner_text("#psave") == "File not saved", page.inner_text("#psave"))
page.keyboard.press("Control+s")
page.wait_for_function("disk.writes.length === 2")
check("Ctrl S again writes the same file without asking", page.evaluate("disk.picks === 1 && JSON.parse(disk.writes[1]).name === 'Desk lamp'"))
check("and the file is up to date", page.inner_text("#psave") == "Saved")
page.keyboard.press("Control+Shift+S")
page.wait_for_function("disk.writes.length === 3")
check("Ctrl Shift S asks for a new file", page.evaluate("disk.picks === 2"))
count = "Object.keys(JSON.parse(localStorage.getItem('perfwright-projects')).items).length"
before = page.evaluate(count)
page.evaluate("document.getElementById('imp').click()")
page.wait_for_timeout(300)
check("opening the saved file makes no second copy", page.evaluate(count) == before, (before, page.evaluate(count)))
# a different board under a name already taken here: numbered in the app, not in the file
page.evaluate("""() => { const d = JSON.parse(disk.writes.at(-1)); d.board.rows += 2;
    disk.writes.push(JSON.stringify(d)); document.getElementById('imp').click(); }""")
page.wait_for_function("document.getElementById('pname').value === 'Desk lamp 2'")
page.keyboard.press("Control+s")
page.wait_for_function("disk.writes.length === 5")
check("saving keeps the name the file had", page.evaluate("JSON.parse(disk.writes.at(-1)).name === 'Desk lamp'"))
