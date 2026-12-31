// Design, Code, Simulate, Build: what the whole window is for. A mode is read from the panel and the editor, so it can
// never disagree with what is on screen.

let designTab = 'checks';
const modeNow = () => (tab === 'guide' ? 'build' : tab === 'sim' ? (codeOpen ? 'code' : 'simulate') : 'design');

function setMode(mode) {
  if (mode === modeNow()) return;
  if (mode !== 'code' || brain()) $('toast').hidden = true; // what it said was about the screen being left
  if (mode === 'code') {
    if (!brain())
      return toast('Put a board that runs a program, such as an Arduino or a Pico, on the design first.', true);
    openCode();
    showSheet(''); // the editor needs the room an open panel takes on a phone, and opening it opens one
    return render();
  }
  if (mode === 'simulate' || mode === 'build') {
    if (codeOpen) closeCode();
    return setTab(mode === 'build' ? 'guide' : 'sim');
  }
  if (codeOpen) closeCode();
  setTab(designTab);
}
// the frame follows: the stylesheet lays each mode out, and the header marks the one that is on
function drawMode() {
  const mode = modeNow();
  if (mode === 'design') designTab = tab;
  document.body.dataset.mode = mode;
  for (const b of $('modes').children) {
    b.classList.toggle('on', b.dataset.mode === mode);
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
  }
  drawFiles();
}
// in Code mode the left side is the project: a folder for each board, with the files of its program
const shutBoards = new Set();
function drawFiles() {
  if (modeNow() !== 'code') return;
  const shown = brain()?.ref;
  const file = (ref, name, text, on) =>
    `<button data-file="${ref}" data-name="${esc(name)}" class="extra${on ? ' on' : ''}" aria-pressed="${on}">${ic('square-code')}<span>${esc(text)}${dirty(name, ref) ? '<b class="unsaved">*</b>' : ''}</span></button>`;
  $('files').innerHTML = `<h4>${ic('folder-open')}${esc(projectName())}</h4>${brainsOf(doc)
    .map(p => {
      const open = !shutBoards.has(p.ref),
        mine = p.ref === shown;
      const files = [
        file(p.ref, '', mainName(boardOf(p.id).language), mine && !codeFile),
        ...Object.keys(filesOf(doc, p.ref))
          .sort()
          .map(name => file(p.ref, name, name, mine && name === codeFile)),
      ];
      return `<button data-board="${p.ref}" aria-expanded="${open}" title="Right-click for a new file or to rename">${ic('chevron-right')}${ic(open ? 'folder-open' : 'folder')}<span>${esc(p.name || p.ref)}<small>${esc(cat.get(p.id).name)}</small></span></button>${open ? files.join('') : ''}`;
    })
    .join('')}`;
}
$('modes').onclick = e => {
  const mode = e.target.closest('[data-mode]')?.dataset.mode;
  if (!mode) return;
  // on a small screen the mode that is on closes its panel, as an open tab does
  if (mode === modeNow() && mode !== 'code' && getComputedStyle($('right')).display === 'contents')
    return toggleSheet('panel');
  setMode(mode);
};
$('files').onclick = e => {
  const folder = e.target.closest('[data-board]')?.dataset.board;
  if (folder) {
    if (!shutBoards.delete(folder)) shutBoards.add(folder);
    return drawFiles();
  }
  const { file: ref, name } = e.target.closest('[data-file]')?.dataset ?? {};
  if (!ref) return;
  pickBoard(ref);
  showFile(name);
  render();
};
$('files').addEventListener('contextmenu', e => {
  const folder = e.target.closest('[data-board]')?.dataset.board,
    { file, name } = e.target.closest('[data-file]')?.dataset ?? {},
    ref = folder ?? file ?? brain()?.ref;
  if (!ref) return;
  e.preventDefault();
  openMenu(e, name || cat.get(doc.parts.find(p => p.ref === ref).id).name, [
    entry('New file', 'plus', () => newFileFor(ref)),
    ...(name
      ? [
          '-',
          entry('Rename file', 'pencil', () =>
            actOnFile(ref, name, () => $('cfiles').querySelector('[data-fileact="rename"]').click()),
          ),
          entry('Delete file', 'trash-2', () => actOnFile(ref, name, deleteFile)),
        ]
      : []),
    ...(folder ? [entry('Rename board', 'pencil', () => ((codeOpen = false), partAction('name', ref)))] : []),
  ]);
});
