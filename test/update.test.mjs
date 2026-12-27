import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer, newerReleases, notesHtml } from '../src/core/update.mjs';

test('versions are compared as numbers', () => {
  assert.ok(isNewer('v3.10.0', '3.9.9'));
  assert.ok(isNewer('4.0.0', '3.9.9'));
  assert.ok(!isNewer('v3.2.0', '3.2.0'));
  assert.ok(!isNewer('3.1.9', '3.2.0'));
});

test('drafts, prereleases and older releases are left out', () => {
  const list = [
    { tag_name: 'v3.5.0', draft: true },
    { tag_name: 'v3.4.0', prerelease: true },
    { tag_name: 'v3.3.0' },
    { tag_name: 'v3.2.0' },
  ];
  assert.deepEqual(
    newerReleases(list, '3.2.0').map(r => r.tag_name),
    ['v3.3.0'],
  );
});

test('release notes become lists and headings, and cannot carry markup', () => {
  const html = notesHtml(
    '### Added\r\n\r\n- A **big** `thing`.\n- <img src=x onerror=alert(1)>\n\n[How to install](https://x)',
  );
  assert.equal(
    html,
    '<h5>Added</h5><ul><li>A <b>big</b> <code>thing</code>.</li><li>&lt;img src=x onerror=alert(1)&gt;</li></ul>',
  );
});
