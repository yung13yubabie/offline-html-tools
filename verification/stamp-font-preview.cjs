const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome'});
try{
const c=await b.newContext({offline:true,timezoneId:'Asia/Taipei',acceptDownloads:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await c.newPage(), faults=[], requests=[];
p.on('pageerror',e=>faults.push(e.message));
p.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url())});
await p.clock.setFixedTime(new Date('2026-11-29T16:20:00Z'));
await p.goto(pathToFileURL(process.cwd()+'/apps/name-date-stamp.html').href);
const el=id=>p.locator('#'+id);
assert.equal(await el('stamp-date').textContent(),'115/11/30');
assert.equal(await el('font').locator('option').count(),12);
assert.equal(await el('png').isDisabled(),true);
await el('name').fill('驗收專用');
await el('date').fill('2024-02-29');
assert.equal(await el('stamp-name').textContent(),'驗收專用');
assert.equal(await el('stamp-date').textContent(),'113/02/29');
for(const id of ['stamp-name','stamp-date']){
assert.ok(await el(id).evaluate(n=>{const r=n.getBoundingClientRect(), s=getComputedStyle(n);return r.width>10 && r.height>4 && s.visibility==='visible' && s.fill==='rgb(165, 45, 45)' && s.opacity==='1';}));
}
async function ink(buffer) {
return p.evaluate(async s=>{
 const bm=await createImageBitmap(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]));
 const cx=document.createElement('canvas').getContext('2d');
 cx.canvas.width=bm.width;cx.canvas.height=bm.height;cx.drawImage(bm,0,0);
 const {width:w,height:h}=cx.canvas;
 const roi=(start,end)=>Array.from(cx.getImageData(Math.floor(w*.28),Math.ceil(h*start),Math.floor(w*.44),Math.floor(h*(end-start))).data);
 const red=a=>a.filter((v,i)=>i%4===0&&v>100&&v<220&&a[i+1]<90&&a[i+2]<90&&a[i+3]>170).length;
 const name=roi(.30,.50),date=roi(.61,.74);
 return {w,h,corner:Array.from(cx.getImageData(0,0,1,1).data),name,date,ink:[red(name),red(date)]};
},buffer.toString('base64'));
}
async function output(id) {
const [d]=await Promise.all([p.waitForEvent('download'),el(id).click()]);
return ink(readFileSync(await d.path()));
}
await el('size').selectOption('600');
const shot=await ink(await el('stamp').screenshot());
console.log('preview screenshot',shot.w,shot.h,shot.ink,await el('stamp').boundingBox(),await el('stamp-name').boundingBox(),await el('stamp-date').boundingBox());
assert.ok(shot.ink.every(n=>n>30),'the visible preview has name and date pixels');
const a=await output('png');
assert.deepEqual([a.w,a.h,a.corner],[600,600,[0,0,0,0]]);
assert.ok(a.ink.every(n=>n>60),'the PNG has name and date pixels');
await el('name').fill('測試更名');const n=await output('png');
assert.notDeepEqual(n.name,a.name);assert.deepEqual(n.date,a.date);
await el('era').selectOption('ad');await el('date-format').selectOption('zh');
assert.equal(await el('stamp-date').textContent(),'西元2024年2月29日');
const d=await output('png');assert.deepEqual(d.name,n.name);assert.notDeepEqual(d.date,n.date);
await el('font').selectOption('noto');assert.equal(await el('stamp-name').getAttribute('font-weight'),'900');
for (const [key, h] of [['round',600],['square',600],['oval',396],['wide',396]]) {
await el('shape').selectOption(key);
assert.equal(await el('stamp').getAttribute('viewBox'),'0 0 600 '+h);
}
await el('font-file').setInputFiles('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
await p.waitForFunction(()=>document.querySelector('#font').value==='custom');
assert.match(await el('stamp-name').getAttribute('font-family'),/^StampLocal1,/);
assert.equal(await p.evaluate(()=>[...document.fonts].some(f=>f.family==='StampLocal1'&&f.status==='loaded')),true);
await el('name').fill('Local FONT 123');assert.ok((await output('png')).ink[0]>60);
await el('font-file').setInputFiles({name:'invalid.ttf',mimeType:'font/ttf',buffer:Buffer.from('not a font')});
await p.waitForFunction(()=>document.querySelector('#font-status').textContent.includes('讀不到'));
assert.equal(await el('font').inputValue(),'custom');
const jpg=await output('jpeg');assert.deepEqual([jpg.w,jpg.h,jpg.corner],[600,396,[255,255,255,255]]);
await el('today').click();assert.equal(await el('stamp-date').textContent(),'西元2026年11月30日');
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
await p.reload();assert.equal(await el('name').inputValue(),'');
assert.deepEqual(requests,[]);assert.deepEqual(faults,[]);
console.log('Mobile file:// offline, visible SVG text, PNG name/date pixel changes, imported font via zero HTTPS, JPG, and layout: pass');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
