'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function travelAllowance(browser,url){
 const out=path.resolve(__dirname,'../test-results/browser');fs.mkdirSync(out,{recursive:true});
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1365,height:900},timezoneId:'Asia/Taipei'});
 const page=await context.newPage(),errors=[],external=[];page.on('pageerror',e=>errors.push(String(e)));
 await context.route(/^https?:/,r=>{external.push(r.request().url());return r.abort();});
 const changeDate=async(id,v)=>{await page.locator('#'+id).fill(v);await page.locator('#'+id).dispatchEvent('change');};
 const download=async(id,file)=>{const wait=page.waitForEvent('download');await page.locator('#'+id).click();const d=await wait;const target=path.join(out,file);await d.saveAs(target);return fs.readFileSync(target);};
 try{
  await page.goto(url);assert.equal(await page.locator('#region option').count(),7);
  await changeDate('start','2026-01-05');await changeDate('end','2026-01-09');
  assert.equal(await page.locator('#fx').inputValue(),'31.69');assert.equal(await page.locator('#fxDate').inputValue(),'2026-01-02');assert.equal(await page.locator('#usdTotal').innerText(),'US$ 1,286');assert.match(await page.locator('#ntdTotal').innerText(),/40,753.34/);
  await page.locator('#mode').selectOption('receipt');await page.locator('#lodging').fill('12000');await page.locator('#airfare').fill('18000');await page.locator('#ground').fill('800');await page.locator('#taxi').fill('200');
  assert.match(await page.locator('#combinedResult').innerText(),/52,802.72/);assert(await page.locator('#assumptionNote').isVisible());
  await page.locator('#mode').selectOption('flat');assert.equal(await page.locator('#lodgingResult').innerText(),'已含於日支額');
  await changeDate('start','2026-02-23');await changeDate('end','2026-02-25');assert.equal(await page.locator('#fxDate').inputValue(),'2026-02-13');assert.equal(await page.locator('#fx').inputValue(),'31.775');
  await page.locator('#search').fill('New York');await page.locator('#searchResults button').filter({hasText:'紐約市'}).click();
  await changeDate('start','2026-08-31');await changeDate('end','2026-09-02');assert.equal(await page.locator('#usdTotal').innerText(),'US$ 1,264');await page.locator('#dailyDetails').evaluate(el=>el.open=true);assert.equal(await page.locator('#dailyBody tr').count(),3);
  await page.screenshot({path:path.join(out,'travel-2026-desktop.png'),fullPage:true});
  let png=await download('pngBtn','travel-trip.png');assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),1200);assert(png.readUInt32BE(20)>500);assert(await page.locator('#preview').isVisible());assert(await page.locator('#preview').evaluate(img=>img.complete&&img.naturalWidth===1200));
  let svg=(await download('svgBtn','travel-trip.svg')).toString();assert(svg.includes('1,264'));assert(svg.includes('2026-08-31'));assert(svg.includes('31.885'));assert(!svg.includes('foreignObject'));
  await page.locator('#exportScope').selectOption('country');svg=(await download('svgBtn','travel-country.svg')).toString();assert(svg.includes('紐約市'));assert(svg.includes('其他'));assert(svg.includes('NT$'));assert(svg.includes('cash')===false); // bank type stays readable Chinese
  await page.locator('#region').selectOption('大陸、香港及澳門');assert.equal(await page.locator('#country').inputValue(),'大陸地區');assert(await page.locator('#mode option[value="receipt"]').isDisabled());await page.locator('#city').selectOption('C19');assert.match(await page.locator('#baseRate').innerText(),/194/);
  await page.locator('#country').selectOption('香港(Hong Kong)');assert(!(await page.locator('#mode option[value="receipt"]').isDisabled()));
  await page.locator('#exportScope').selectOption('trip');await page.locator('#special').check();assert(await page.locator('#calcError').isVisible());assert(await page.locator('#pngBtn').isDisabled());await page.locator('#exportScope').selectOption('country');assert(!(await page.locator('#pngBtn').isDisabled()));await page.locator('#special').uncheck();
  await changeDate('start','2026-12-20');await changeDate('end','2026-12-24');assert.equal(await page.locator('#fx').inputValue(),'');assert.match(await page.locator('#ntdTotal').innerText(),/待補匯率/);
  await page.locator('#fxMode').selectOption('manual');await page.locator('#fx').fill('32');await page.locator('#fxDate').fill('2026-12-19');await page.locator('#fxProof').fill('水單 <test> & "quoted"');assert.match(await page.locator('#resultFx').innerText(),/<test>/);await page.locator('#exportScope').selectOption('trip');svg=(await download('svgBtn','travel-manual.svg')).toString();assert(svg.includes('&lt;test&gt;'));assert(svg.includes('&amp;'));assert(!svg.includes('<test>'));
  await page.locator('#fxMode').selectOption('auto');await changeDate('start','2026-01-05');await changeDate('end','2026-01-09');
  for(const width of [390,320]){await page.setViewportSize({width,height:850});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`horizontal overflow at ${width}`);await page.screenshot({path:path.join(out,`travel-2026-${width}.png`),fullPage:true});}
  await page.setViewportSize({width:1365,height:900});await page.locator('#dailyDetails').evaluate(el=>el.open=true);await page.pdf({path:path.join(out,'travel-2026-print.pdf'),format:'A4',printBackground:true});
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);console.log('travel browser: offline file, selectors, dates/FX, methods, exceptions, PNG/SVG, mobile, PDF passed');
 }finally{await context.close();}
};
