const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome'});
try {
 const context=await browser.newContext({offline:true,timezoneId:'Asia/Taipei',acceptDownloads:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage(), errors=[],web=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))web.push(r.url());});
 await page.clock.setFixedTime(new Date('2026-11-29T16:20:00Z'));
 const path=pathToFileURL(process.cwd()+'/apps/name-date-stamp.html').href;
 const staticContext=await browser.newContext({offline:true,javaScriptEnabled:false});
 const staticPage=await staticContext.newPage();
 await staticPage.goto(path);
 assert.equal(await staticPage.locator('#startup').isVisible(),true);
 assert.equal(await staticPage.locator('#font option').count(),12);
 assert.equal(await staticPage.locator('#png').isDisabled(),true);
 await staticContext.close();
 await page.addInitScript(()=>{
  Object.defineProperty(window,'Path2D',{value:undefined,configurable:true});
  HTMLCanvasElement.prototype.toBlob=undefined;
  Intl.Segmenter=undefined;
  SVGTextContentElement.prototype.getComputedTextLength=()=>{throw new Error('Unavailable in this browser shell')};
 });
 await page.goto(path);
 assert.equal(await page.locator('#startup').isVisible(),false);
 assert.equal(await page.locator('#font option').count(),12);
 const el=id=>page.locator('#'+id);
 assert.equal(await el('mode').inputValue(),'name');assert.equal(await el('shape').inputValue(),'square');
 assert.equal(await el('date-fields').isVisible(),false);assert.equal(await el('date-preview').isVisible(),false);
 assert.equal(await el('name-layout-field').isVisible(),true);assert.equal(await el('png').isDisabled(),true);
 assert.equal(await el('stamp-rule').getAttribute('d'),'');
 await el('name').fill('A');await el('size').selectOption('600');
 async function pixels(button, filename) {
  const [d]=await Promise.all([page.waitForEvent('download'),el(button).click()]);
  assert.equal(d.suggestedFilename(),filename);
  await page.waitForFunction(()=>document.querySelector('#save-image').naturalWidth>0);
  assert.equal(await el('save-result').isVisible(),true);
  assert.equal(await el('save-link').getAttribute('download'),filename);
  assert.match(await el('save-image').getAttribute('src'),/^blob:|^data:image\//);
  return readFileSync(await d.path());
 }
 async function decode(buf) {
  return page.evaluate(async base=>{
   const im=await createImageBitmap(new Blob([Uint8Array.from(atob(base),v=>v.charCodeAt(0))]));
   const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
   const ctx=cv.getContext('2d');ctx.drawImage(im,0,0);
   const px=(x,y)=>Array.from(ctx.getImageData(Math.round(cv.width*x),Math.round(cv.height*y),1,1).data);
   const ink=(x,y,w,h)=>{const a=ctx.getImageData(Math.floor(cv.width*x),Math.floor(cv.height*y),Math.floor(cv.width*w),Math.floor(cv.height*h)).data;let n=0;for(let i=0;i<a.length;i+=4)if(a[i]>100&&a[i]<220&&a[i+1]<90&&a[i+2]<90&&a[i+3]>170)n++;return n};
   return {dims:[im.width,im.height],corner:px(0,0),rule:px(.25,.565),middle:ink(.40,.29,.20,.41),date:ink(.30,.62,.40,.12)};
  },buf.toString('base64'));
 }
 assert.equal(await el('stamp-name').textContent(),'A');
 assert.ok((await decode(await el('stamp').screenshot())).middle>40);
 const a=await decode(await pixels('png','姓名章.png'));
 assert.deepEqual([a.dims,a.corner,a.rule,a.date],[[600,600],[0,0,0,0],[0,0,0,0],0]);assert.ok(a.middle>60);
 await el('name').fill('王小明');assert.equal(await el('save-result').isVisible(),false);await el('name-layout').selectOption('vertical');
 assert.deepEqual(await el('stamp-name').locator('tspan').allTextContents(),['王','小','明']);
 const rows=await el('stamp-name').locator('tspan').evaluateAll(ns=>ns.map(n=>({y:+n.getAttribute('y'),box:n.getBoundingClientRect().height})));
 assert.ok(rows.every((r,i)=>r.box>5&&(i===0||r.y>rows[i-1].y)));
 const v=await pixels('png','姓名章.png');assert.ok((await decode(v)).middle>60);
 await el('name-layout').selectOption('horizontal');assert.equal(await el('stamp-name').locator('tspan').count(),1);
 assert.notDeepEqual(await pixels('png','姓名章.png'),v);
 await el('mode').selectOption('dated');
 assert.equal(await el('name-layout-field').isVisible(),false);assert.equal(await el('date-fields').isVisible(),true);
 assert.equal(await el('stamp-date').textContent(),'115/11/30');
 await el('date').fill('2024-02-29');await el('era').selectOption('ad');await el('date-format').selectOption('zh');
 assert.equal(await el('stamp-date').textContent(),'西元2024年2月29日');
 const d=await decode(await pixels('png','姓名日期章-2024-02-29.png'));assert.ok(d.rule[3]>180&&d.date>50);
 await el('date').fill('');assert.equal(await el('png').isDisabled(),true);
 await el('today').click();assert.equal(await el('stamp-date').textContent(),'西元2026年11月30日');
 await el('font').selectOption('noto');assert.equal(await el('stamp-name').locator('tspan').getAttribute('font-weight'),'900');
 await el('font-file').setInputFiles('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');
 await page.waitForFunction(()=>document.querySelector('#font').value==='custom');
 await el('name').fill('Local Font');
 assert.equal(await el('stamp-name').locator('tspan').getAttribute('font-family').then(s=>s.split(',')[0]),'StampLocal1');
 for(const [key,h] of [['round',600],['square',600],['oval',396],['wide',396]]){
  await el('shape').selectOption(key);assert.equal(await el('stamp').getAttribute('height'),String(h));
 }
 await el('ink').fill('#204080');
 assert.equal(await el('stamp-name').locator('tspan').getAttribute('fill'),'#204080');
 const j=await decode(await pixels('jpeg','姓名日期章-2026-11-30.jpg'));
 assert.deepEqual([j.dims,j.corner],[[600,396],[255,255,255,255]]);
 await el('mode').selectOption('name');
 assert.equal(await el('stamp-date').locator('tspan').count(),0);assert.equal(await el('stamp-rule').getAttribute('d'),'');assert.equal(await el('date-preview').textContent(),'');
 await el('mode').selectOption('dated');assert.equal(await el('date').inputValue(),'2026-11-30');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 await el('font').selectOption('serif');await el('ink').fill('#a52d2d');
 await el('mode').selectOption('name');await el('name').fill('A');await el('shape').selectOption('square');
 await el('polarity').selectOption('negative');
 assert.equal(await el('rim').isDisabled(),true);
 const white=await decode(await pixels('png','姓名章.png'));
 assert.ok(white.rule[0]>140&&white.rule[3]===255);
 assert.ok(white.middle>10000);
 const negSvg=await pixels('svg','姓名章.svg');
 assert.match(negSvg.toString(),/<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/);
 assert.match(negSvg.toString(),/<mask/);
 assert.equal(await el('save-image').evaluate(i=>i.naturalWidth),600);
 await el('polarity').selectOption('positive');await el('rim').selectOption('none');
 assert.equal(await el('stamp-border').getAttribute('d'),'');
 for(const [key,h] of [['slim',300],['signature',200],['printer',221]]){
  await el('shape').selectOption(key);
  assert.equal(await el('stamp').getAttribute('height'),String(h));
  assert.deepEqual((await decode(await pixels('png','姓名章.png'))).dims,[600,h]);
 }
 await el('shape').selectOption('round');
 await el('mode').selectOption('triple');await el('date').fill('2024-02-09');
 await el('era').selectOption('roc');await el('date-format').selectOption('dot-short');
 assert.equal(await el('stamp-date').textContent(),'113.2.9');
 await el('date-format').selectOption('english');
 assert.equal(await el('stamp-date').textContent(),'FEB 09 2024');assert.equal(await el('era').isDisabled(),true);
 await el('third').fill('收件');
 assert.equal(await el('stamp-third').textContent(),'收件');assert.equal((await el('stamp-rule').getAttribute('d')).split('M ').length,3);
 const tri=(await pixels('svg','姓名日期章-2024-02-09.svg')).toString();
 assert.match(tri,/FEB 09 2024/);assert.match(tri,/收件/);
 await el('font').selectOption('custom');assert.equal(await el('svg').isDisabled(),true);
 await el('mode').selectOption('name');
 assert.equal(await el('third-field').isVisible(),false);assert.equal(await el('stamp-third').textContent(),'');
 const issues=await page.evaluate(()=>{
   const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);
   const controls=[...document.querySelectorAll('input,button,select')].map(n=>n.id);
   const badRefs=[...document.querySelectorAll('[for],[aria-labelledby]')].flatMap(n=>(n.getAttribute('for')||n.getAttribute('aria-labelledby')).split(/\s+/)).filter(id=>!document.getElementById(id));
   const expected=['mode','name','name-layout','date','today','era','date-format','shape','font','font-file','ink','size','png','jpeg','third','rim','polarity','svg'];
   return [ids.length-new Set(ids).size,controls.filter(id=>!expected.includes(id)),expected.filter(id=>!controls.includes(id)),badRefs];
 });
 assert.deepEqual(issues,[0,[],[],[]]);assert.deepEqual(errors,[]);assert.deepEqual(web,[]);
 console.log('No-script guidance and real save fallback; offline pure-name horizontal/vertical, date mode and toggling, actual PNG/JPG pixels, every interactive control, valid labels and IDs, no network: pass');
} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
