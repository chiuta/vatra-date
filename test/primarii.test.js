import test from 'node:test';
import assert from 'node:assert/strict';
import { csv, contacts, lookup, toUnits, simplify } from '../tools/primarii.mjs';
test('contactele se citesc din CSV și se unesc după SIRUTA', () => {
  const book = contacts(csv('Judet,Localitate,SIRUTA,Website,E-mail general,E-mail registratura,Telefon,Adresa\nGORJ,MUNICIPIUL TARGU JIU,10,www.x.ro,a@x.ro,R@x.ro,258819462,"Str, ""A""\nnr. 1"\n'));
  assert.deepEqual(book.get('10'), { e: 'r@x.ro', w: 'https://www.x.ro', t: '0258819462' });
  assert.equal(lookup(book, 'GJ', '', 'Târgu Jiu').e, 'r@x.ro');
  const g = [[45, 26], [45, 26.0001], [45, 27], [46, 27]].map(([lat, lon]) => ({ lat, lon }));
  const [u] = toUnits([{ tags: { name: 'X', 'siruta:code': '10' }, members: [{ type: 'way', geometry: g }] }], book);
  assert.equal(u.e, 'r@x.ro'); assert.deepEqual(u.b, [45, 26, 46, 27]);
  assert.equal(simplify([[0, 0], [0, 1], [0, 2]]).length, 2);
});
