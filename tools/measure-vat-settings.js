// Run with the same Playwright setup as tests/browser-smoke.cjs.
// Pass one or more standalone builds. Timing is informational, never a CI threshold.
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
async function measure(browser,file){
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 try{
  const url=pathToFileURL(file);
  url.hash='vatSample=large&vatView=settings';
  await page.goto(url.href);
  await page.waitForSelector('#view-settings.active .vat-settings-nav217',{timeout:80000});
  await page.waitForSelector('.vat-sample-progress',{state:'detached',timeout:80000});
  const result=await page.evaluate(()=>{
   const root=document.querySelector('#view-settings'),add=document.querySelector('#addReceiptStatusBtn');
   const observer=new MutationObserver(()=>{});
   observer.observe(root,{childList:true,subtree:true});
   const first=root.querySelector('.rs-name');
   first.value='合成草稿';first.dispatchEvent(new Event('input',{bubbles:true}));
   const times=[],elements=[];
   for(let i=0;i<25;i++){
    void root.offsetWidth;
    const start=performance.now();add.click();void root.offsetWidth;
    times.push(performance.now()-start);
    let count=0;
    for(const record of observer.takeRecords()){
     for(const node of record.addedNodes)if(node.nodeType===1)count+=1+node.querySelectorAll('*').length;
    }
    elements.push(count);
   }
   observer.disconnect();
   const median=values=>values.sort((a,b)=>a-b)[12];
   return {title:document.title,medianMs:+median(times).toFixed(2),medianAddedElements:median(elements),
    preservedDraft:root.querySelector('.rs-name').value==='合成草稿',retainedInput:first.isConnected};
  });
  console.log(JSON.stringify(result));
 }finally{await page.context().close();}
}
(async()=>{
 const files=process.argv.slice(2);
 const browser=await chromium.launch({args:['--no-sandbox']});
 try{
  for(const file of files.length?files:['apps/vat-workbench.html'])await measure(browser,file);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
