import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTIES, countryQuery, splitCounties } from '../tools/fetch.mjs';
const m = { id: 'x', select: ['nwr["amenity"="pharmacy"]'], keep: [] };
const area = c => ({ type: 'area', tags: { 'ISO3166-2': 'RO-' + c } });

test('o cerere pe modul, împărțită pe județe', () => {
  assert.match(countryQuery(m), /foreach->\.a\(\.a out tags;\(nwr\["amenity"="pharmacy"\]\(area\.a\);\);out center tags;\);$/);
  const els = COUNTIES.flatMap(c => c === 'CJ' ? [area(c), { type: 'node', id: 1, lat: 46.7, lon: 23.6 }] : [area(c)]);
  const by = splitCounties(m, els);
  assert.equal(by.CJ.length, 1);
  assert.equal(by.B.length, 0);
});

test('răspunsul incomplet e refuzat', () => {
  assert.throws(() => splitCounties(m, [area('B')]), /incomplet/);
});
