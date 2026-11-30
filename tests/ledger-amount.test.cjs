const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=process.argv[2]||path.join(__dirname,'../apps/ledger-analyzer.html');
const text=fs.readFileSync(file,'utf8');
function segment(a,b){const start=text.indexOf(a),end=text.indexOf(b,start);assert(start>=0&&end>start);return text.slice(start,end);}
const context=vm.createContext({pause:async()=>{}});
vm.runInContext(segment('  const COMBO_LIMIT','  function comboNature')+segment('  async function solveCombo','  function selectCombo')+'\nthis.solve=solveCombo;',context);
const solve=(values,target)=>context.solve(values,target,()=>false);
function brute(v,t){
 const patterns=new Set();
 for(let m=1;m<(1<<v.length);m++){
  let sum=0n, ids=[];
  for(let i=0;i<v.length;i++)if(m&(1<<i)){sum+=v[i];ids.push(i);}
  if(sum===t)patterns.add(ids.join(','));
 }
 return patterns;
}
(async()=>{
 let seed=1773;
 const random=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%n;
 for(let i=0;i<180;i++){
  const v=Array.from({length:1+random(10)},()=>BigInt(random(17)-8));
  const t=BigInt(random(27)-13),expected=brute(v,t),r=await solve(v,t);
  assert.equal(r.limited,false);assert.equal(r.matches.length,Math.min(expected.size,20));assert.equal(r.extra,expected.size>20);
  assert.equal(new Set(r.matches.map(x=>x.join(','))).size,r.matches.length);
  for(const result of r.matches)assert(expected.has(result.join(',')));
 }
 const v=Array.from({length:1000},(_,i)=>100n+BigInt(i)*2n);
 const large=await solve(v,202n);assert.equal(large.limited,true);assert(large.matches.some(x=>x.join(',')==='0,1'));
 const exact=await solve([9007199254740991n, 9007199254740991n, -9007199254740990n], 9007199254740992n);
 assert.deepEqual(Array.from(exact.matches[0]),[0,1,2]);
 const empty=await solve([],0n);assert.equal(empty.matches.length,0);
 assert.equal(await context.solve(Array(30).fill(1n),100n,()=>true),null);
 console.log('PASS: 180 brute-force comparisons, signed cents, result caps, exact large integer arithmetic, cancellation, and bounded large-ledger search.');
})().catch(e=>{console.error(e);process.exitCode=1});
