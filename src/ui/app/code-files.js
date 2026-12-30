// The files of the program that is shown: the tabs above the editor, and adding, renaming and deleting.

let codeFile = '', // the file in the editor; '' is the main program
  naming = null, // the name being typed: '' for a new file, else the file that is renamed
  deleting = ''; // the file whose delete button was pressed once
const codeFiles = () => filesOf(doc, brain()?.ref);
// every file but the one in the editor, for the names to suggest
function otherFiles() {
  const main = mainName(languageName()),
    all = { ...codeFiles(), [main]: program() };
  delete all[codeFile || main];
  return all;
}
const shownText = () => (codeFile ? (codeFiles()[codeFile] ?? '') : program());
// line numbers that run, stop and go wrong say which file they are in
const shownBase = () => (codeFile ? lineBase(codeFiles(), codeFile) : 0);
const atLine = line => {
  const text = lineText(line, codeFiles());
  return text[0].toUpperCase() + text.slice(1);
};
// everything that runs on a board, to see whether it has changed
const stampOf = (ref, text) => text + '\0' + JSON.stringify(filesOf(doc, ref));
const codeStamp = () => stampOf(brain()?.ref, program());

// a name being typed and an armed delete belong to what was open
function openFile(name) {
  codeFile = name in codeFiles() ? name : '';
  naming = null;
  deleting = '';
}
function showFile(name) {
  openFile(name);
  codePainted = null;
  showText(shownText());
  drawCode();
  drawFiles();
}
// breakpoints stay in their file when the files around it change
function changeFiles(mine, renamed = {}) {
  const ref = brain().ref,
    old = codeFiles(),
    stops = [...breaks].map(n => placeOf(n, old));
  doc = withFiles(doc, ref, mine);
  breaks.clear();
  for (const { file, line } of stops) {
    const name = renamed[file] ?? file;
    if (!name) breaks.add(line);
    else if (name in mine) breaks.add(lineBase(mine, name) + line);
  }
  if (nano?.breaks) nano.breaks = breaks;
  codeError = null;
  codeWarnings = [];
  save();
}
function nameFile(name) {
  const language = languageName(),
    mine = { ...codeFiles() };
  if (name === naming) return showFile(name);
  if (!validName(name, language))
    return toast(
      language === 'arduino'
        ? 'A file name ends in .h, .cpp, .c or .ino, without spaces: motor.h'
        : 'A file name ends in .py, with letters, numbers and _: motor.py',
      true,
    );
  const clash = caseTwin(mine, name) === naming ? undefined : caseTwin(mine, name);
  const taken = clash || (name !== naming && Object.hasOwn(mine, name) && name);
  if (taken) return toast(`There is already a file named ${taken}.`, true);
  if (!naming && Object.keys(mine).length >= MOST_FILES)
    return toast(`A board can have ${MOST_FILES} extra files.`, true);
  const text = naming ? mine[naming] : /\.(h|hpp)$/.test(name) ? '#pragma once\n' : '';
  delete mine[naming];
  mine[name] = text;
  const added = !naming;
  changeFiles(mine, naming ? { [naming]: name } : {});
  showFile(name);
  if (added) $('csrc').focus(); // a new file is there to be written in
  applyEdit(); // a running program takes the change, and its line numbers with it
}
// Does the program import this Python module?
const imported = module =>
  [program(), ...Object.values(codeFiles())].some(text =>
    new RegExp(`^[ \\t]*(from[ \\t]+${module}[ \\t]+import\\b|import[ \\t][\\w., \\t]*\\b${module}\\b)`, 'm').test(
      text,
    ),
  );
// A file that was opened goes to the tab of its name, which is made for a header, a source file or a module
// that the program imports. A sketch or a script that has no tab is the program itself.
function openedFile(name, text) {
  const language = languageName(),
    arduino = language === 'arduino',
    mine = codeFiles(),
    tab =
      name.toLowerCase() === mainName(language)
        ? ''
        : caseTwin(mine, name) || (Object.hasOwn(mine, name) ? name : null),
    own = validName(name, language) && (arduino ? /\.(h|hpp|c|cpp)$/.test(name) : imported(name.slice(0, -3)));
  if (tab === null && own) {
    if (Object.keys(mine).length >= MOST_FILES) return toast(`A board can have ${MOST_FILES} extra files.`, true);
    changeFiles({ ...mine, [name]: text });
    showFile(name);
    applyEdit();
    return toast(`Added ${name} as a new file.`);
  }
  // a part of a program must not take the place of all of it
  if (tab === null && (arduino ? /\.(h|hpp|c|cpp)$/i : /\.(h|hpp)$/i).test(name))
    return toast(
      arduino
        ? `${name} cannot be a file here. Use letters, numbers, - and _ in the name, without spaces.`
        : `${name} is a C++ header, and this board is programmed in Python.`,
      true,
    );
  if (tab !== null) showFile(tab);
  else if (/\.(ino|py)$/i.test(name)) showFile('');
  typeCode(text, true);
  runSketch();
}
function deleteFile() {
  if (deleting !== codeFile) {
    deleting = codeFile;
    return drawCodeFiles();
  }
  const mine = { ...codeFiles() };
  delete mine[codeFile];
  changeFiles(mine);
  showFile('');
  applyEdit();
}
let filesPainted = '';
function drawCodeFiles() {
  const bar = $('cfiles'),
    names = Object.keys(codeFiles()).sort(),
    tab = (name, text) =>
      `<button data-file="${esc(name)}"${name === codeFile ? ' class="on"' : ''}>${esc(text)}</button>`;
  const html =
    tab('', mainName(languageName())) +
    names.map(name => tab(name, name)).join('') +
    '<div>' +
    (naming === null
      ? `<button class="sq" data-fileact="new" title="Add a file" aria-label="Add a file">${ic('plus')}</button>` +
        (codeFile
          ? `<span></span><button data-fileact="rename">Rename</button><button data-fileact="delete"${deleting ? ' class="danger"' : ''}>${deleting ? `Delete ${esc(codeFile)}?` : 'Delete'}</button>`
          : '')
      : `<input aria-label="File name" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="45" value="${esc(naming)}" placeholder="${languageName() === 'arduino' ? 'motor.h' : 'motor.py'}">`) +
    '</div>';
  // drawn again only when it changes, so a name being typed is not lost
  if (html === filesPainted) return;
  filesPainted = html;
  const had = bar.contains(document.activeElement) && document.activeElement.dataset;
  bar.innerHTML = html;
  // with many files the bar scrolls: the open one stays in sight, beside the buttons pinned at the end
  bar.style.scrollPaddingRight = bar.lastElementChild.scrollWidth + 14 + 'px';
  bar.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // the keyboard stays where it was
  if (had) {
    const same = [...bar.querySelectorAll('button')].find(
      b => b.dataset.file === had.file && b.dataset.fileact === had.fileact,
    );
    (same || bar.querySelector('.on'))?.focus({ preventScroll: true });
  }
}
$('cfiles').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const { file, fileact } = button.dataset;
  if (file !== undefined) return showFile(file);
  if (fileact === 'delete') return deleteFile();
  naming = fileact === 'rename' ? codeFile : '';
  deleting = '';
  drawCodeFiles();
  $('cfiles').querySelector('input').select();
});
// a click elsewhere takes back an armed delete, and a name box nothing was typed into
document.addEventListener('click', e => {
  if (e.composedPath().includes($('cfiles'))) {
    if (!deleting || e.target.dataset.fileact === 'delete') return;
  }
  const box = naming === null ? null : $('cfiles').querySelector('input');
  if (!deleting && !(box && box.value === naming)) return;
  deleting = '';
  if (box && box.value === naming) naming = null;
  drawCodeFiles();
});
$('cfiles').addEventListener('keydown', e => {
  if (e.target.tagName !== 'INPUT') return;
  e.stopPropagation();
  if (e.key === 'Enter') {
    e.preventDefault(); // or it would be typed into the new file, which takes the keyboard
    nameFile(e.target.value.trim());
  } else if (e.key === 'Escape') {
    naming = null;
    drawCodeFiles();
  }
});
