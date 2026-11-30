const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const f=process.argv[2]||path.join(__dirname,'../apps/ledger-analyzer.html');
const html=fs.readFileSync(f,'utf8');const c=vm.createContext({pause:async()=>{}});
vm.runInContext('const COMBO_LIMIT=20,COMBO_EXACT_LIMIT=30;'+html.slice(html.indexOf('  async function nearestCombo'),html.indexOf('  function selectCombo'))+';this.nearest=nearestCombo;',c);
(async()=>{
 let seed=39393;const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>6)%n;
 for(let t=0;t<250;t++){
   const v=Array.from({length:1+rand(10)},()=>BigInt(rand(21)-10)*2n);const target=BigInt(rand(71)-35)*2n+1n, set=new Set();let best;
   for(let k=1;k<1<<v.length;k++){const ids=v.map((x,i)=>i).filter(i=>k&(1<<i));let d=ids.reduce((s,i)=>s+v[i],0n)-target;if(d<0n)d=-d;if(best===undefined||d<best){best=d;set.clear();}if(d===best)set.add(ids.join(','));}
   const result=await c.nearest(v,target,()=>false);assert.equal(result.nearest.length,Math.min(20,set.size));assert.equal(result.extra,set.size>20);for(const ids of result.nearest)assert(set.has(ids.join(',')));
 }
 const big=Array.from({length:37},(_,i)=>BigInt(100+2*i));const r=await c.nearest(big,201n,()=>false);assert(r.nearest.some(ids=>ids.join(',')==='0,1'));
 const ties=await c.nearest([4n,6n],5n,()=>false);assert.equal(ties.nearest.length,2);assert.equal(await c.nearest(Array(30).fill(1n),-1n,()=>true),null);
 console.log('PASS: nearest tie sets vs 250 exhaustive signed oracles, bounded path, cancellation.');
})().catch(e=>{console.error(e);process.exitCode=1;});
