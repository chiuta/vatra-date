// VATRA — fotografii de dinainte de 1970, cu coordonate, de pe Wikimedia Commons (modulul „ieri”). Apache-2.0 — Alexio.
// Utilizare: node tools/poze.mjs <director-ieșire>   Fiecare fotografie își păstrează autorul și licența.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export const BEFORE = 1970;
// reședințele de județ (și câteva orașe cu arhive bogate)
export const CITIES = {
  B: [[44.4361, 26.1027]], AB: [[46.0677, 23.5700]], AR: [[46.1866, 21.3123]], AG: [[44.8565, 24.8692]], BC: [[46.5672, 26.9146]], BH: [[47.0722, 21.9211]], BN: [[47.1333, 24.5000]],
  BT: [[47.7486, 26.6694]], BV: [[45.6427, 25.5887]], BR: [[45.2692, 27.9575]], BZ: [[45.1500, 26.8333]], CS: [[45.3008, 21.8892]], CL: [[44.2000, 27.3333]], CJ: [[46.7712, 23.6236]],
  CT: [[44.1733, 28.6383]], CV: [[45.8667, 25.7833]], DB: [[44.9258, 25.4567]], DJ: [[44.3302, 23.7949]], GL: [[45.4353, 28.0080]], GR: [[43.9037, 25.9699]], GJ: [[45.0342, 23.2747]],
  HR: [[46.3600, 25.8017]], HD: [[45.8833, 22.9000], [45.7500, 22.9000]], IL: [[44.5647, 27.3633]], IS: [[47.1585, 27.6014]], MM: [[47.6567, 23.5850]], MH: [[44.6369, 22.6597]],
  MS: [[46.5425, 24.5575], [46.2197, 24.7925]], NT: [[46.9275, 26.3708]], OT: [[44.4300, 24.3700]], PH: [[44.9400, 26.0300]], SM: [[47.7900, 22.8900]], SJ: [[47.1800, 23.0600]],
  SB: [[45.7983, 24.1256]], SV: [[47.6514, 26.2556]], TR: [[43.9750, 25.3333]], TM: [[45.7489, 21.2087]], TL: [[45.1787, 28.8050]], VS: [[46.6333, 27.7333]], VL: [[45.1000, 24.3667]], VN: [[45.7000, 27.1833]]
};
const text = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
export const year = s => +(text(s).match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1] || 0;
export function toRow(page, at) {
  const i = page.imageinfo?.[0], m = i?.extmetadata || {}, y = year(m.DateTimeOriginal?.value);
  if (!at || !y || y >= BEFORE || !/\.(jpe?g|png)$/i.test(page.title) || !/^https:\/\/upload\.wikimedia\.org\//.test(i.thumburl || '')) return null;
  return [+at[0].toFixed(6), +at[1].toFixed(6), 'w' + page.pageid, `${y} · ${text(page.title.replace(/^[^:]+:|\.\w+$/g, ''))}`.slice(0, 90),
    { year: String(y), img: i.thumburl, page: i.descriptionurl, author: text(m.Artist?.value).slice(0, 80), license: text(m.LicenseShortName?.value).slice(0, 40) }];
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(params, tries = 0) {
  await sleep(2000);
  const r = await fetch('https://commons.wikimedia.org/w/api.php?format=json&' + new URLSearchParams(params), { headers: { 'User-Agent': 'VATRA/0.1 (+https://github.com/chiuta/vatra-date; alexio@trom.tf)' }, signal: AbortSignal.timeout(60_000) });
  if (r.status === 429 && tries < 5) { await sleep(20_000 * (tries + 1)); return api(params, tries + 1); }
  if (!r.ok) throw new Error('Commons HTTP ' + r.status);
  const j = await r.json();
  if (j.error && /busy/i.test(j.error.info) && tries < 4) { await sleep(30_000 * (tries + 1)); return api(params, tries + 1); }
  if (j.error) throw new Error(j.error.info); return j;
}
async function county(points) {
  const at = new Map();
  for (const [lat, lon] of points) for (const dy of [-0.012, 0, 0.012]) for (const dx of [-0.017, 0, 0.017])
    for (const g of (await api({ action: 'query', list: 'geosearch', gscoord: `${lat + dy}|${lon + dx}`, gsradius: 1000, gsnamespace: 6, gslimit: 500 })).query.geosearch) at.set(g.pageid, [g.lat, g.lon]);
  const ids = [...at.keys()], rows = [];
  for (let k = 0; k < ids.length; k += 50) {
    const j = await api({ action: 'query', pageids: ids.slice(k, k + 50).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'DateTimeOriginal|Artist|LicenseShortName' });
    for (const p of Object.values(j.query.pages)) { const row = toRow(p, at.get(p.pageid)); if (row) rows.push(row); }
  }
  return rows;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = process.argv[2] || 'data/ieri';
  const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
  const end = Date.now() + 12 * 60_000;
  let failures = 0;
  mkdirSync(out, { recursive: true });
  for (const [c, points] of Object.entries(CITIES)) {
    if (Date.now() > end || failures >= 6) break;
    const old = read(`${out}/${c}.json`);
    if (old && Date.now() - old.at < 30 * 86400_000) continue;
    try { const p = await county(points); writeFileSync(`${out}/${c}.json`, JSON.stringify({ at: Date.now(), p })); console.log(`::notice::ieri ${c}: ${p.length}`); failures = 0; }
    catch (e) { console.log(`::warning::ieri ${c}: ${e.message}`); failures++; await sleep(30_000); }
  }
  const files = {};
  for (const c of Object.keys(CITIES)) {
    const d = read(`${out}/${c}.json`); if (!d?.p?.length) continue;
    const la = d.p.map(x => x[0]), lo = d.p.map(x => x[1]);
    files[c] = { b: [Math.min(...la), Math.min(...lo), Math.max(...la), Math.max(...lo)], n: d.p.length, at: d.at };
  }
  const at = Math.min(...Object.values(files).map(f => f.at), Date.now());
  writeFileSync(`${out}/index.json`, JSON.stringify({ source: 'Wikimedia Commons (autor și licență la fiecare fotografie)', at, files }));
}
