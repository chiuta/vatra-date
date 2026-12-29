const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os');
test('conversie, index și interogare', async () => {
  const f = await import('../tools/fetch.mjs');
  const m = JSON.parse(fs.readFileSync(__dirname + '/../modules/cismeaua.json'));
  const el = { type: 'node', id: 1, lat: 44.4, lon: 26.1, tags: { name: '<b>Cișmea', fee: 'no', x: 'y' } };
  const p = f.toList(m, [el, el, { type: 'way', id: 2 }, { type: 'relation', id: 3, center: { lat: 47, lon: 28 }, tags: { route: 'train' } }]);
  assert.deepEqual(p, [[44.4, 26.1, 'n1', 'bCișmea', { fee: 'no' }]]);
  assert.match(f.query(m, 'B'), /RO-B.*drinking_water/);
  const d = fs.mkdtempSync(os.tmpdir() + '/v-');
  fs.writeFileSync(d + '/B.json', JSON.stringify({ at: 5, p }));
  assert.equal(f.writeIndex(d), 1);
  assert.equal(JSON.parse(fs.readFileSync(d + '/index.json')).at, 5);
});
