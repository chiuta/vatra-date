import {readFileSync,readdirSync} from 'node:fs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const res={};
for(const c of ['B','PH']){
 for(const f of readdirSync('cand')){
  const m=JSON.parse(readFileSync('cand/'+f));
  const q=`[out:json][timeout:180];area["ISO3166-2"="RO-${c}"]->.a;(${m.select.map(s=>s+'(area.a);').join('')});out count;`;
  let v='?';
  for(let t=0;t<3;t++){try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'User-Agent':'VATRA/0.1 (+https://github.com/chiuta/vatra-date)'},body:new URLSearchParams({data:q}),signal:AbortSignal.timeout(200000)});
   if(!r.ok){v='HTTP'+r.status;if(r.status===400)break;await sleep(30000);continue}
   const j=await r.json();v=j.remark?'REMARK':j.elements[0].tags.total;break}catch(e){v='ERR';await sleep(30000)}}
  (res[m.id]??={})[c]=v; await sleep(4000);
 }
 console.log('::notice title='+c+'::'+Object.entries(res).map(([k,x])=>k+'='+x[c]).join(' '));
}
