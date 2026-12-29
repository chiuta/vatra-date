import test from 'node:test';
import assert from 'node:assert/strict';
import { toRow } from '../tools/poze.mjs';
test('doar fotografiile vechi, cu autor și licență', () => {
  const page = y => ({ pageid: 7, title: 'File:Piata <b>.jpg', imageinfo: [{ thumburl: 'https://upload.wikimedia.org/a.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/x', extmetadata: { DateTimeOriginal: { value: y }, Artist: { value: '<a href=x>Ion</a>' }, LicenseShortName: { value: 'Public domain' } } }] });
  const row = toRow(page('<span>1928-05-01</span>'), [45, 24]);
  assert.equal(row[4].year, '1928'); assert.equal(row[4].author, 'Ion'); assert.ok(!row[3].includes('<'));
  assert.equal(toRow(page('2015'), [45, 24]), null);
});
