// Which releases are newer than the running app, and their notes as safe HTML.
import { esc } from './util.mjs';

const numbers = version => String(version).replace(/^v/, '').split('.').map(Number);
export function isNewer(version, than) {
  const a = numbers(version),
    b = numbers(than);
  const at = a.findIndex((n, i) => n !== (b[i] || 0));
  return at >= 0 && a[at] > (b[at] || 0);
}

// releases: GitHub's list, newest first. Only published ones that are newer than `current`.
export const newerReleases = (releases, current) =>
  releases.filter(r => !r.draft && !r.prerelease && isNewer(r.tag_name, current));

const inline = text =>
  esc(text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'))
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');

// The part of Markdown the changelog uses: headings, bullet lists and paragraphs. Links stay as their words.
export function notesHtml(markdown) {
  let html = '',
    list = false;
  for (const line of String(markdown || '').split(/\r?\n/)) {
    const item = /^\s*[-*] (.*)/.exec(line),
      head = /^#+ (.*)/.exec(line);
    if (/^\[How to install\]/.test(line)) continue;
    if (!!item !== list) {
      html += item ? '<ul>' : '</ul>';
      list = !!item;
    }
    if (item) html += `<li>${inline(item[1])}</li>`;
    else if (head) html += `<h5>${inline(head[1])}</h5>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  return html + (list ? '</ul>' : '');
}
