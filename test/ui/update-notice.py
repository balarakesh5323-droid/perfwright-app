# The desktop notice about a newer release, with its changelog folded away.
page.evaluate(
    """() => { window.opened = [];
    window.__TAURI__ = { core: { invoke: async name => (opened.push(name), []) } };
    window.fetch = async () => new Response(JSON.stringify([
      { tag_name: 'v99.0.0', body: '### Added\\n\\n- A new thing.' }, { tag_name: 'v0.1.0', body: 'old' }])); }"""
)
page.evaluate("document.getElementById('cmdkbtn').click()")
page.keyboard.type("Check for updates")
page.wait_for_timeout(150)
page.keyboard.press("Enter")
page.wait_for_selector("#update:not([hidden])")
check("a newer release is announced", "99.0.0" in page.inner_text("#updatetitle"))
check("the changelog is folded until asked for", not page.is_visible("#updatenotes"))
page.click("#update summary")
notes = page.inner_text("#updatenotes")
check("expanded, it lists what changed in newer versions only", "A new thing." in notes and "old" not in notes, notes)
page.click("#updateget")
check("Download opens the release page", page.evaluate("opened.includes('open_releases')"))
page.click("#updatelater")
check("Later puts it away", not page.is_visible("#update"))
