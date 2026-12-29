// VATRA — un singur flux de date pentru toate modulele. Apache-2.0 — Alexio.
// Utilizare: node tools/fetch.mjs <director-ieșire>   (date © OpenStreetMap, ODbL)
// Iese: <ieșire>/<modul>/<județ>.json și index.json; rând = [lat, lon, id, nume, {etichete}]
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export const COUNTIES = 'B IF PH CL AG GR DB IL TR BZ AB AR BC BH BN BR BT BV CJ CS CT CV DJ GJ GL HD HR IS MH MM MS NT OT SB SJ SM SV TL TM VL VN VS'.split(' ');
const UA = 'VATRA/0.1 (+https://github.com/chiuta/vatra-date)';
const clean = s => String(s || '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, 80);
export const query = (m, c) => `[out:json][timeout:180];area["ISO3166-2"="RO-${c}"]->.a;(${m.select.map(s => s + '(area.a);').join('')});out center tags;`;
export function toList(m, elements) {
  const seen = new Set(), out = [];
  for (const e of elements) {
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, id = e.type?.[0] + e.id;
    if (lat == null || lon == null || seen.has(id) || e.tags?.route || e.tags?.route_master) continue; // rutele nu sunt locuri
    seen.add(id);
    const tags = Object.fromEntries(m.keep.filter(k => e.tags?.[k]).map(k => [k, clean(e.tags[k])]));
    out.push([+lat.toFixed(6), +lon.toFixed(6), id, clean(e.tags?.name), tags]);
  }
  return out;
}
const read = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
export function writeIndex(dir) {
  const files = {};
  for (const c of COUNTIES) {
    const d = read(`${dir}/${c}.json`); if (!d?.p?.length) continue;
    const la = d.p.map(x => x[0]), lo = d.p.map(x => x[1]);
    files[c] = { b: [Math.min(...la), Math.min(...lo), Math.max(...la), Math.max(...lo)], n: d.p.length, at: d.at };
  }
  // „at” = cel mai vechi județ, ca aplicația să nu pretindă date mai noi decât are
  const at = Math.min(...Object.values(files).map(f => f.at), Date.now());
  writeFileSync(`${dir}/index.json`, JSON.stringify({ source: '© OpenStreetMap contributors, ODbL', at, files }));
  return Object.keys(files).length;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// o singură cerere pe modul: serverul parcurge județele și anunță fiecare județ înaintea punctelor lui
export const countryQuery = m => `[out:json][timeout:900][maxsize:536870912];area["ISO3166-2"~"^RO-"];foreach->.a(.a out tags;(${m.select.map(s => s + '(area.a);').join('')});out center tags;);`;
export function splitCounties(m, elements) {
  const by = {};
  let c = null;
  for (const e of elements) {
    if (e.type === 'area') { c = e.tags?.['ISO3166-2']?.slice(3); by[c] = []; }
    else if (c) by[c].push(e);
  }
  const missing = COUNTIES.filter(k => !by[k]);
  if (missing.length) throw new Error(`răspuns incomplet, lipsesc: ${missing.join(' ')}`);
  return Object.fromEntries(COUNTIES.map(k => [k, toList(m, by[k])]));
}
async function download(m) {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': UA }, body: new URLSearchParams({ data: countryQuery(m) }), signal: AbortSignal.timeout(960_000) });
  if (!r.ok) throw new Error(`Overpass HTTP ${r.status}`);
  const j = await r.json();
  if (j.remark) throw new Error(j.remark);
  return splitCounties(m, j.elements);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = process.argv[2] || 'data';
  const end = Date.now() + (Number(process.env.VATRA_BUDGET_MIN) || 20) * 60_000;
  const mods = readdirSync('modules').filter(f => f.endsWith('.json')).map(f => read('modules/' + f)).filter(m => m.select); // fără „select” = altă sursă decât Overpass
  // cel mai vechi modul primul (un județ lipsă = vechime maximă)
  const jobs = mods.map(m => ({ m, at: Math.min(...COUNTIES.map(c => read(`${out}/${m.id}/${c}.json`)?.at || 0)) })).sort((a, b) => a.at - b.at);
  let failures = 0;
  for (const { m, at } of jobs) {
    if (Date.now() > end || failures >= 5) break;
    if (Date.now() - at < (m.refreshH || 20) * 3600_000) continue;
    mkdirSync(`${out}/${m.id}`, { recursive: true });
    try {
      const all = await download(m);
      for (const c of COUNTIES) writeFileSync(`${out}/${m.id}/${c}.json`, JSON.stringify({ at: Date.now(), p: all[c] }));
      console.log(`${m.id}: ${COUNTIES.reduce((n, c) => n + all[c].length, 0)} puncte`); failures = 0; await sleep(30_000);
    } catch (e) { console.error(`${m.id}: ${e.message} ${e.cause?.code || ''}`); failures++; await sleep(failures * 60_000); } // server ocupat: așteaptă tot mai mult
  }
  for (const m of mods) { mkdirSync(`${out}/${m.id}`, { recursive: true }); console.log(`${m.id}: ${writeIndex(`${out}/${m.id}`)}/${COUNTIES.length} județe`); }
}
