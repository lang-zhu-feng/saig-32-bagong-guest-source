const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const fs=require('node:fs');
const url=file=>pathToFileURL(resolve(file)).href;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:960}});
 const errors=[];
 ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 ctx.on('page',pg=>pg.on('pageerror',e=>errors.push(e.message)));
 const p=await ctx.newPage();
 p.setDefaultTimeout(4200);
 const click=s=>p.locator(s).click(),body=()=>p.locator('body').innerText();
 fs.mkdirSync('tmp/offline',{recursive:true});
 const snap=async name=>{await p.screenshot({path:'tmp/offline/'+name+'.png',fullPage:true})};
 const ask=async q=>{await p.fill('#question',q);await p.press('#question','Enter')};
 await p.goto(url('SAIG32-纯离线.html'));
 await snap('01-住客指南');
 assert.match(await body(),/住宿指南 · 未连接 AI/);
 await ask('你好');assert.match(await body(),/本地答复 · 未调用模型/);await click('#reset');
 await click('[data-ask="in"]');assert.match(await body(),/14:00/);
 await ask('早一点可以吗？');assert.match(await body(),/提前入住/);
 await ask('那退房呢？');assert.match(await body(),/12:00/);
 await click('#reset');await click('[data-ask="history"]');
 assert.match(await body(),/1910/);
 assert.match(await p.locator('.sources a').first().getAttribute('href'),/2494358/);
 await snap('02-建筑史实与出处');
 await ask('来源？');assert.equal(await p.locator('.sources a').count(),2);
 await click('#en');await click('#reset');
 await ask('Where can I have breakfast tomorrow?');assert.match(await body(),/ground-floor restaurant/);
 await snap('03-English-breakfast');
 await ask('Is it included?');assert.match(await body(),/booking/);
 await click('#reset');await click('[data-topic="4"]');await click('[data-ask="airport"]');
 assert.match(await body(),/Tianhe Airport/);await p.mouse.move(4,4);
 await p.setViewportSize({width:390,height:844});
 await snap('04-Mobile-airport');
 await p.setViewportSize({width:1440,height:960});
 await click('#zh');await click('#reset');await ask('我今天早上九点到，带着五岁的孩子。');await ask('改成下午三点了');await ask('我们想订两间，今晚有房吗？');
 assert.match(await body(),/实时房态/);
 assert.equal(await p.locator('#transfer').isVisible(),false);
 assert.doesNotMatch(await body(),/演示|已接单/);
 await click('#reset');await ask('护照 TEST12345678');assert.doesNotMatch(await body(),/12345678/);
 assert.match(await body(),/丢弃/);
 await ask('<img onerror=alert(1)>');assert.equal(await p.locator('#log img').count(),0);
 assert.equal(await p.locator('.ticket').count(),0);
 await p.goto(url('index.html')+'#offline');
 await click('[data-topic="5"]');await click('[data-action="more"]');await click('[data-topic="0"]');
 for(const width of [320,360,390,600,768,820,1024,1280,1440]){
   await p.setViewportSize({width,height:width<700?844:800});
   for(const lang of ['en','zh']){
     await click('#'+lang);
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+lang);
     if([320,390,768].includes(width))await p.screenshot({path:'tmp/'+width+lang+'.png',fullPage:true});
   }
 }
 assert(await p.locator('#openDesk').isVisible());
 if(fs.existsSync('一页说明.html')){
   await p.goto(url('一页说明.html'));await p.pdf({path:'一页说明.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
 }
 assert.deepEqual(errors,[]);
 console.log('Edge offline: standalone, source, languages, references, privacy, offline contact controls, 9 viewport widths passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

