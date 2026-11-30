const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
try{
const c=await b.newContext({offline:true,timezoneId:'Asia/Taipei',acceptDownloads:true,viewport:{width:1100,height:850}});
const p=await c.newPage(), faults=[], http=[];
p.on('pageerror',e=>faults.push(e.message));
p.on('console',e=>{if(e.type()==='error')faults.push(e.text())});
p.on('request',r=>{if(/^https?:/i.test(r.url()))http.push(r.url())});
await p.clock.setFixedTime(new Date('2026-11-29T16:20:00Z'));
await p.goto(pathToFileURL(process.cwd()+'/apps/name-date-stamp.html').href);
const el=id=>p.locator('#'+id);
const check=async s=>assert.equal(await el('date-preview').textContent(),'日期預覽：'+s);
await check('115/11/30');
assert.equal(await el('png').isDisabled(),true);
await el('name').fill('  離線測試𠮷  ');
await el('era').selectOption('ad');await check('2026/11/30');
for (const [key,value] of [['dash','2026-11-30'],['dot','2026.11.30'],['zh','西元2026年11月30日'],['compact','20261130'],['month-day','11/30'],['year-month','2026/11']]){
await el('date-format').selectOption(key);await check(value);
}
await el('era').selectOption('roc');await el('date').fill('1911-12-31');await el('date-format').selectOption('zh');await check('民前1年12月31日');
await el('date').fill('1912-01-01');await check('民國1年1月1日');
await el('date-format').selectOption('compact');await check('0010101');
await el('date').fill('2024-02-29');await check('1130229');
await el('date').fill('');assert.equal(await el('png').isDisabled(),true);
await el('today').click();assert.equal(await el('date').inputValue(),'2026-11-30');
const canvas=el('stamp'), original=await canvas.evaluate(x=>x.toDataURL());
await el('font').selectOption('sans');assert.notEqual(await canvas.evaluate(x=>x.toDataURL()),original);
await el('font').selectOption('kai');await el('font').selectOption('round');
await el('ink').fill('#204080');
await el('size').selectOption('600');
for(const [key,h] of [['round',600],['square',600],['oval',396],['wide',396]]){
await el('shape').selectOption(key);assert.deepEqual(await canvas.evaluate(x=>[x.width,x.height]),[600,h]);
}
for(const [key,ext] of [['png','png'],['jpeg','jpg']]){
const [d]=await Promise.all([p.waitForEvent('download'),el(key).click()]);
assert.equal(d.suggestedFilename(),'印章-2026-11-30.'+ext);
const bytes = require('node:fs').readFileSync(await d.path()).toString('base64');
const pixel = await p.evaluate(async ({bytes,key})=>{
 const data=Uint8Array.from(atob(bytes),x=>x.charCodeAt(0));
 const bm=await createImageBitmap(new Blob([data],{type:'image/'+key}));
 const copy=document.createElement('canvas');copy.width=bm.width;copy.height=bm.height;
 const cx=copy.getContext('2d');cx.drawImage(bm,0,0);
 return [bm.width,bm.height,...cx.getImageData(0,0,1,1).data];
},{bytes,key});
assert.deepEqual(pixel,key==='png'?[600,396,0,0,0,0]:[600,396,255,255,255,255]);
}
await el('name').fill('<img src=x onerror=alert(1)>');
assert.equal(await p.locator('img').count(),0);
await el('name').fill('離線測試');
await p.screenshot({path:'test-desktop.png'});
await p.setViewportSize({width:360,height:800});
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360);
await p.screenshot({path:'test-mobile.png',fullPage:true});
await p.reload();assert.equal(await el('name').inputValue(),'');assert.deepEqual(http,[]);assert.deepEqual(faults,[]);
console.log('Offline file://, mock local date at UTC rollover, ROC 1911/1912/leap day, 7 formats, 4 borders, fonts, downloads, no storage/HTTP/errors, mobile width: pass');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
