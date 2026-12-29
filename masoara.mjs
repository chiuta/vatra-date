const UA = { 'User-Agent': 'VATRA/0.1 (+https://github.com/chiuta/vatra-date; alexio@trom.tf)' };
const cities = { Bucuresti: [44.4361, 26.1027], Cluj: [46.7712, 23.6236], Timisoara: [45.7489, 21.2087], Iasi: [47.1585, 27.6014], Brasov: [45.6427, 25.5887], Sibiu: [45.7983, 24.1256], Constanta: [44.1733, 28.6383], Ploiesti: [44.9286, 26.03] };
const api = async (p, n = 0) => { await new Promise(r => setTimeout(r, 2000)); const r = await fetch('https://commons.wikimedia.org/w/api.php?format=json&' + new URLSearchParams(p), { headers: UA }); if (r.status === 429 && n < 5) { await new Promise(x => setTimeout(x, 20000 * (n + 1))); return api(p, n + 1); } if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200)); const j = await r.json(); if (j.error) throw new Error(j.error.info); return j; };
let out = [];
process.on('uncaughtException', e => { console.log('::error::' + out.join(' || ') + ' || ' + e.message.replace(/\s+/g, ' ')); process.exit(1); });
for (const [n, [a, o]] of Object.entries(cities)) {
  const ids = new Set();
  // mai multe cercuri mici, ca limita de 500 pe cerere să nu taie rezultatele
  for (const dy of [-0.012, 0, 0.012]) for (const dx of [-0.017, 0, 0.017]) for (const g of (await api({ action: 'query', list: 'geosearch', gscoord: `${a + dy}|${o + dx}`, gsradius: 1000, gsnamespace: 6, gslimit: 500 })).query.geosearch) ids.add(g.pageid);
  const all = [...ids]; let old = 0, dated = 0; const ex = [];
  for (let i = 0; i < all.length; i += 50) {
    const j = await api({ action: 'query', pageids: all.slice(i, i + 50).join('|'), prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'DateTimeOriginal' });
    for (const p of Object.values(j.query.pages)) {
      const y = +(String(p.imageinfo?.[0]?.extmetadata?.DateTimeOriginal?.value || '').match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1];
      if (y) dated++; if (y && y < 1970) { old++; if (ex.length < 3) ex.push(y + ' ' + p.title.slice(5, 60)); }
    }
  }
  out.push(`${n}: ${all.length} fotografii cu coordonate, ${dated} datate, ${old} înainte de 1970 [${ex.join(' ; ')}]`);
  console.log('::notice::' + out.at(-1));
}
