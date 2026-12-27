// Desktop app only: says when a newer release is out, with what changed. Nothing is installed by itself.

const UPDATE_OFF = 'perfwright-no-update-check';
const RELEASES_API = 'https://api.github.com/repos/cvcvka5/perfwright-app/releases?per_page=20';

// asked: the person chose "Check for updates", so say something either way
async function checkForUpdate(asked) {
  try {
    if (asked) localStorage.removeItem(UPDATE_OFF);
    else if (localStorage.getItem(UPDATE_OFF)) return;
    const reply = await fetch(RELEASES_API);
    if (!reply.ok) throw new Error(`GitHub answered ${reply.status}`);
    const newer = newerReleases(await reply.json(), '__VERSION__');
    if (!newer.length) return asked && toast('You have the newest version.');
    $('updatetitle').textContent = `Perfwright ${newer[0].tag_name.replace(/^v/, '')} is available`;
    $('updatenotes').innerHTML = newer.map(r => `<h4>${esc(r.tag_name)}</h4>${notesHtml(r.body)}`).join('');
    $('update').hidden = false;
  } catch (e) {
    if (asked) toast(`Could not check for updates. ${e.message}`, true);
  }
}
$('updateget').onclick = () => window.__TAURI__.core.invoke('open_releases').catch(e => toast(String(e), true));
$('updatelater').onclick = () => ($('update').hidden = true);
$('updateoff').onclick = () => {
  localStorage.setItem(UPDATE_OFF, '1');
  $('update').hidden = true;
  toast('No more update checks. "Check for updates" in the command search turns them on again.');
};
