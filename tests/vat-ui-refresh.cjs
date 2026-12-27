'use strict';
// VAT 2.47 UI refresh: pure helpers, token contrast (WCAG AA), offline rules, embed order. Synthetic only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const {pure}=require('../vat/ui-refresh247.js');
const css=fs.readFileSync(path.join(ROOT,'vat/ui-refresh247.css'),'utf8');
const js=fs.readFileSync(path.join(ROOT,'vat/ui-refresh247.js'),'utf8');
let count=0;const test=(name,fn)=>{fn();count++;console.log('ok',name)};

test('scroll restore only for replaced containers that came back at the top',()=>{
 const before=[{id:'workClientList',top:420,left:0},{id:'acctList',top:90,left:0},{id:'gone',top:50,left:0}];
 const after=[{id:'workClientList',same:false,top:0,left:0},{id:'acctList',same:true,top:0,left:0}];
 assert.deepEqual(pure.scrollRestorePlan(before,after),[{id:'workClientList',top:420,left:0}]);
 assert.deepEqual(pure.scrollRestorePlan(before,[{id:'workClientList',same:false,top:120,left:0}]),[],'a render that scrolled on purpose wins');
 assert.deepEqual(pure.scrollRestorePlan([],after),[]);
});
test('focus returns only when the old field vanished and focus fell to body',()=>{
 const base={hadId:true,oldConnected:false,activeIsBody:true,newExists:true,newVisible:true};
 assert.equal(pure.shouldRestoreFocus(base),true);
 for(const k of ['hadId','activeIsBody','newExists','newVisible'])assert.equal(pure.shouldRestoreFocus({...base,[k]:false}),false,k);
 assert.equal(pure.shouldRestoreFocus({...base,oldConnected:true}),false);
});
test('first typing field skips buttons, checkboxes, hidden and read-only fields',()=>{
 const f=(tag,type,extra={})=>({tag,type,disabled:false,readOnly:false,visible:true,...extra});
 assert.equal(pure.firstFieldIndex([f('input','checkbox'),f('input','text',{readOnly:true}),f('input','date')]),2);
 assert.equal(pure.firstFieldIndex([f('input','hidden'),f('input','text',{visible:false}),f('select')]),2);
 assert.equal(pure.firstFieldIndex([f('input','button'),f('input','file')]),-1,'confirm dialogs keep focus on the dialog, not on a button');
 assert.equal(pure.firstFieldIndex([f('textarea')]),0);
});
test('tab trap wraps at both ends and pulls stray focus inside',()=>{
 assert.equal(pure.trapIndex(3,2,false),0);assert.equal(pure.trapIndex(3,0,true),2);
 assert.equal(pure.trapIndex(3,1,false),-2,'middle items use the browser default');
 assert.equal(pure.trapIndex(3,-1,false),0);assert.equal(pure.trapIndex(3,-1,true),2);assert.equal(pure.trapIndex(0,-1,false),-1);
});
test('hidden detection for class and attribute toggles',()=>{
 assert.equal(pure.wasHidden('pane hidden',false),true);assert.equal(pure.wasHidden('pane',true),true);
 assert.equal(pure.wasHidden('pane is-hidden-later',false),false);assert.equal(pure.wasHidden(null,false),false);
});
test('system dark mode seeds the theme only on a first run',()=>{
 assert.equal(pure.initialTheme(null,true),'dark');assert.equal(pure.initialTheme(null,false),null);
 assert.equal(pure.initialTheme('light',true),null,'an explicit choice is never overridden');assert.equal(pure.initialTheme('dark',false),null);
});

function tokens(block){const out={};for(const m of block.matchAll(/--(uir-[a-z0-9-]+):\s*([^;]+);/g))out[m[1]]=m[2].trim();return out}
const lightBlock=css.slice(css.indexOf(':root{'),css.indexOf('[data-theme="dark"]{'));
const darkBlock=css.slice(css.indexOf('[data-theme="dark"]{'));
const light=tokens(lightBlock),dark={...light,...tokens(darkBlock.slice(0,darkBlock.indexOf('}')))};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lum=rgb=>{const a=rgb.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return a[0]*.2126+a[1]*.7152+a[2]*.0722};
const ratio=(a,b)=>{const x=lum(hex(a)),y=lum(hex(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
test('token text pairs meet WCAG AA 4.5:1 in light and dark',()=>{
 const pairs=[['uir-text','uir-bg'],['uir-text','uir-surface'],['uir-text','uir-surface-2'],['uir-text','uir-surface-3'],['uir-text-muted','uir-surface'],['uir-text-muted','uir-surface-2'],['uir-text-muted','uir-bg'],['uir-brand','uir-surface'],['uir-brand','uir-brand-soft'],['uir-danger','uir-surface'],['uir-danger','uir-danger-soft']];
 for(const [name,t] of [['light',light],['dark',dark]])for(const [fg,bg] of pairs){const r=ratio(t[fg],t[bg]);assert(r>=4.5,`${name} ${fg} on ${bg} = ${r.toFixed(2)}`)}
 assert(ratio('#ffffff','#086864')>=4.5,'white on the primary button');assert(ratio('#ffffff','#06504d')>=4.5,'white on primary hover');
});
test('non-text UI: strong borders reach 3:1 against surfaces',()=>{
 for(const [name,t] of [['light',light],['dark',dark]]){for(const bg of ['uir-surface','uir-surface-2']){const r=ratio(t['uir-border-strong'],t[bg]);assert(r>=3,`${name} strong border on ${bg} ${r.toFixed(2)}`)}}
});
test('offline: no network, no web fonts, no eval',()=>{
 for(const [name,text] of [['css',css],['js',js]]){
  assert(!/https?:\/\//i.test(text.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'')),name+' has no URLs outside comments');
  assert(!/@import|@font-face|url\(/i.test(text),name+' loads nothing');
 }
 assert(!/\beval\(|new Function\(|fetch\(|XMLHttpRequest|localStorage\.setItem/.test(js));
});
test('reduced motion is honoured by CSS and JS',()=>{
 assert(/prefers-reduced-motion:reduce/.test(css)&&/html\[data-motion="reduce"\]/.test(css));
 assert(/dataset.motion==='reduce'/.test(js)&&/prefers-reduced-motion: reduce/.test(js));
 for(const m of css.matchAll(/animation:([a-zA-Z0-9]+247)\b/g))assert(css.includes('@keyframes '+m[1]),'keyframes exist for '+m[1]);
 assert(!/print/.test(css.replace(/\/\*[\s\S]*?\*\//g,'')),'print styles untouched');
});
test('embedded last in both lists',()=>{
 const embed=fs.readFileSync(path.join(ROOT,'tools/embed-vat.py'),'utf8');
 const lists=[...embed.matchAll(/for name in \[([^\]]+)\]/g)].map(m=>m[1].split(',').map(x=>x.trim().replace(/'/g,'')));
 assert.equal(lists[0].at(-1),'ui-refresh247.css');assert.equal(lists[1].at(-1),'ui-refresh247.js');
 const html=fs.readFileSync(path.join(ROOT,'apps/vat-workbench.html'),'utf8');
 assert(html.includes('uiRefresh247')&&html.includes('uir-boot247'));
});
console.log(`vat-ui-refresh: ${count} tests passed`);
