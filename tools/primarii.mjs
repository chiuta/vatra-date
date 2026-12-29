// VATRA — granițele comunelor (OSM, ODbL) unite cu contactele primăriilor (surse/primarii.csv, CC0). Apache-2.0 — Alexio.
// Utilizare: node tools/primarii.mjs <director-ieșire>
// Iese: <ieșire>/<județ>.json = {at, u:[{s,n,e,w,t,b:[s,v,n,e],g:[[lat,lon,lat,lon,…],…]}]} și uat.json (dreptunghiul fiecărui județ)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { COUNTIES } from './fetch.mjs';

export function csv(text) {
  const rows = [[]]; let v = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') v += c; else if (text[i + 1] === '"') { v += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ',') { rows.at(-1).push(v); v = ''; }
    else if (c === '\n') { rows.at(-1).push(v.replace(/\r$/, '')); v = ''; rows.push([]); }
    else v += c;
  }
  if (v || rows.at(-1).length) rows.at(-1).push(v); else rows.pop();
  const [head, ...body] = rows;
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ''), (r[i] || '').trim()])));
}
const mail = s => (String(s).match(/[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+/i) || [''])[0].toLowerCase();
const CODES = { ALBA: 'AB', ARAD: 'AR', ARGES: 'AG', BACAU: 'BC', BIHOR: 'BH', 'BISTRITA-NASAUD': 'BN', BOTOSANI: 'BT', BRAILA: 'BR', BRASOV: 'BV', BUCURESTI: 'B', BUZAU: 'BZ', CALARASI: 'CL', 'CARAS-SEVERIN': 'CS', CLUJ: 'CJ', CONSTANTA: 'CT', COVASNA: 'CV', DAMBOVITA: 'DB', DOLJ: 'DJ', GALATI: 'GL', GIURGIU: 'GR', GORJ: 'GJ', HARGHITA: 'HR', HUNEDOARA: 'HD', IALOMITA: 'IL', IASI: 'IS', ILFOV: 'IF', MARAMURES: 'MM', MEHEDINTI: 'MH', MURES: 'MS', NEAMT: 'NT', OLT: 'OT', PRAHOVA: 'PH', SALAJ: 'SJ', 'SATU MARE': 'SM', SIBIU: 'SB', SUCEAVA: 'SV', TELEORMAN: 'TR', TIMIS: 'TM', TULCEA: 'TL', VALCEA: 'VL', VASLUI: 'VS', VRANCEA: 'VN' };
// „MUNICIPIUL TÂRGU-JIU”, „Târgu Jiu” și „TIRGU JIU” trebuie să dea aceeași cheie
export const key = (county, name) => county + ':' + String(name).normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()
  .replace(/\b(MUNICIPIUL|ORASUL|ORAS|COMUNA|BUCURESTI)\b/g, ' ').replace(/SECTORUL/g, 'SECTOR').replace(/Â|Î/g, 'A').replace(/[^A-Z0-9]/g, '')
  .replace(/^TIRGU/, 'TARGU');
export function contacts(rows) {
  const book = new Map();
  for (const r of rows) {
    const c = { e: mail(r['E-mail registratura']) || mail(r['E-mail general']),
      w: /^(https?:\/\/|www\.)[^\s"<>]+$/i.test(r.Website) ? r.Website.replace(/^www/i, 'https://www') : '',
      t: r.Telefon.replace(/[^\d+ ;,/]/g, '').replace(/^(?=[23]\d{8}$)/, '0') };
    if (r.SIRUTA) book.set(r.SIRUTA, c);
    const k = key(CODES[r.Judet], r.Localitate);
    book.set(k, !book.has(k) || book.get(k)?.e === c.e ? c : null); // două cu același nume în județ: mai bine nimic decât primăria greșită
  }
  return book;
}
export const lookup = (book, county, siruta, name) => book.get(siruta) || book.get(key(county, name)) || { e: '', w: '', t: '' };

// simplificare Douglas–Peucker; capetele rămân, deci conturul format din mai multe linii rămâne închis
export function simplify(p, tol = 0.0008) {
  if (p.length < 3) return p;
  const [ay, ax] = p[0], [by, bx] = p.at(-1), dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  let max = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const [y, x] = p[i], k = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
    const d = Math.hypot(x - ax - k * dx, y - ay - k * dy);
    if (d > max) { max = d; at = i; }
  }
  return max <= tol ? [p[0], p.at(-1)] : [...simplify(p.slice(0, at + 1), tol).slice(0, -1), ...simplify(p.slice(at), tol)];
}
export function toUnits(elements, book, county = '') {
  return elements.flatMap(r => {
    const g = (r.members || []).filter(m => m.type === 'way' && m.geometry)
      .map(m => simplify(m.geometry.map(q => [q.lat, q.lon])).flatMap(([a, b]) => [+a.toFixed(4), +b.toFixed(4)]));
    if (!g.length) return [];
    const s = r.tags?.['siruta:code'] || r.tags?.['ref:siruta'] || '', la = [], lo = [];
    for (const line of g) for (let i = 0; i < line.length; i += 2) { la.push(line[i]); lo.push(line[i + 1]); }
    return [{ s, n: String(r.tags?.['name:ro'] || r.tags?.name || '').replace(/[<>]/g, ''), ...lookup(book, county, s, r.tags?.['name:ro'] || r.tags?.name), b: [Math.min(...la), Math.min(...lo), Math.max(...la), Math.max(...lo)], g }];
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = process.argv[2] || 'data/primarul/uat';
  const book = contacts(csv(readFileSync('surse/primarii.csv', 'utf8')));
  const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
  const end = Date.now() + 15 * 60_000;
  let failures = 0;
  mkdirSync(out, { recursive: true });
  for (const c of COUNTIES) {
    if (Date.now() > end || failures >= 4) break;
    const old = read(`${out}/${c}.json`);
    if (old?.v === 2 && Date.now() - old.at < 30 * 86400_000) continue;
    // în București, primăriile de sector sunt pe nivelul 9
    const data = `[out:json][timeout:180];area["ISO3166-2"="RO-${c}"]->.a;relation["boundary"="administrative"]["admin_level"="${c === 'B' ? 9 : 8}"](area.a);out geom;`;
    try {
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'VATRA/0.1 (+https://github.com/chiuta/vatra-date)' }, body: new URLSearchParams({ data }), signal: AbortSignal.timeout(200_000) });
      if (!r.ok) throw new Error(`Overpass HTTP ${r.status}`);
      const j = await r.json(); if (j.remark) throw new Error(j.remark);
      const u = toUnits(j.elements, book, c);
      if (!u.length) throw new Error('nicio comună');
      writeFileSync(`${out}/${c}.json`, JSON.stringify({ v: 2, at: Date.now(), u }));
      console.log(`uat ${c}: ${u.length}, cu e-mail ${u.filter(x => x.e).length}`); failures = 0; await sleep(8000);
    } catch (e) { console.error(`uat ${c}: ${e.message}`); failures++; await sleep(30_000); }
  }
  const files = {};
  for (const c of COUNTIES) {
    const d = read(`${out}/${c}.json`); if (!d) continue;
    d.u = d.u.map(x => ({ ...x, ...lookup(book, c, x.s, x.n) }));
    writeFileSync(`${out}/${c}.json`, JSON.stringify(d));
    files[c] = [Math.min(...d.u.map(x => x.b[0])), Math.min(...d.u.map(x => x.b[1])), Math.max(...d.u.map(x => x.b[2])), Math.max(...d.u.map(x => x.b[3]))];
  }
  writeFileSync(`${out}/uat.json`, JSON.stringify({ source: 'Granițe © OpenStreetMap (ODbL); contacte geo-spatial.org (CC0, 2020)', files }));
}
