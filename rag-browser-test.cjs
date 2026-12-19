'use strict';
const {chromium}=require('playwright');
const {createServer}=require('./server.cjs');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const fs=require('node:fs');
async function listen(options){
 const server=createServer(options).listen(0,'127.0.0.1');await once(server,'listening');return server;
}
const base=s=>'http://127.0.0.1:'+s.address().port+'/';
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 const mock=await listen({mode:'mock'});
 const calls=[];
 let signalPending;
 const pending=new Promise(resolve=>signalPending=resolve);
 const stub=await listen({mode:'live',key:'non-secret-unit-test',transport:async(url,init)=>{
   const data=JSON.parse(JSON.parse(init.body).messages[1].content);
   calls.push(data);
   if(data.question==='早餐在哪？')return new Response(null,{status:401});
   if(data.question==='什么时候吃早餐'){signalPending();await new Promise(r=>setTimeout(r,400))}
   const parts=data.question==='你好'?
    [{id:'hello',zh:data.repeatGreeting?'我还在听。':'你好呀。',en:data.repeatGreeting?'Still here.':'Hi.'}]:
    [{id:'breakfast',zh:'请到一楼餐厅享用早餐。',en:'Join us downstairs for breakfast.'}];
   return Response.json({id:'test-abcdef01',usage:{total_tokens:123},choices:[{finish_reason:'stop',message:{content:JSON.stringify({parts})}}]});
 }});
 try{
  fs.mkdirSync('tmp',{recursive:true});
  const p=await browser.newPage({viewport:{width:1440,height:980}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(4500);
  await p.route('**/*',route=>{
    const target=new URL(route.request().url());
    if(target.hostname==='127.0.0.1')return route.continue();
    errors.push(target.hostname);return route.abort();
  });
  const question=async q=>{await p.fill('#question',q);await p.press('#question','Enter')};
  const ask=async q=>{
    await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/ask')),question(q)]);
    await p.waitForSelector('#send:enabled');
  };
  const body=()=>p.locator('body').innerText();
  await p.goto(process.argv[2]||base(mock));
  await p.locator('#mode').filter({hasText:'资料查询 · 未调用模型'}).waitFor();
  await ask('巴公房子的名字是怎么来的？');
  assert.match(await body(),/资料检索 · 未调用模型/);assert.match(await body(),/1910/);
  assert.match(await p.locator('.sources a').first().getAttribute('href'),/wuhan\.gov\.cn/);
  await p.screenshot({path:'tmp/mock-history.png'});
  await p.click('#reset');await p.click('#en');await ask('What time is breakfast?');await ask('Is it included?');
  assert.match(await body(),/Guide only · No model call/);assert.equal(await p.locator('.response').count(),2);
  await p.setViewportSize({width:390,height:844});await p.screenshot({path:'tmp/mock-mobile.png',fullPage:true});
  await p.goto(base(stub));
  await p.locator('#mode').filter({hasText:'DeepSeek'}).waitFor();
  await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/ask')),p.click('[data-ask="breakfast"]')]);
  await p.waitForSelector('#send:enabled');
  assert.equal(calls.length,1);assert.equal(calls[0].evidence[0].id,'breakfast');
  await p.click('details.evidence summary');
  assert.match(await p.locator('.evidence').innerText(),/07:00/);
  assert.match(await body(),/调用 #1 · 123 tokens · ID …abcdef01/);
  await p.click('#reset');
  await ask('你好');await ask('你好');
  assert.deepEqual(calls.slice(1).map(x=>x.repeatGreeting),[false,true]);
  assert.deepEqual(await p.locator('.response').allTextContents(),['你好呀。','我还在听。']);
  assert.equal(await p.locator('.sources').count(),0);
  await p.locator('#mode').filter({hasText:'3/60'}).waitFor();
  await question('护照 TEST12345678');assert.equal(calls.length,3);assert.doesNotMatch(await body(),/12345678/);
  await question('今晚还有房吗');assert.equal(calls.length,3);
  assert.match(await p.locator('.route').last().innerText(),/未调用模型/);
  await p.click('#reset');
  await ask('Where is breakfast?');assert.match(await body(),/Join us downstairs/);
  await p.click('#zh');assert.match(await body(),/请到一楼餐厅享用早餐/);
  await ask('早餐在哪？');assert.match(await body(),/密钥或权限异常/);
  await question('什么时候吃早餐');await Promise.race([pending,p.waitForTimeout(2000)]);await p.click('[data-action="cancel"]');await p.waitForTimeout(550);
  assert.doesNotMatch(await body(),/什么时候吃早餐/);assert.equal(calls.length,6);
  // Exercise the older live service contract with loopback fixtures only.
  const legacy=[];
  await p.route('**/api/status',r=>r.fulfill({json:{mode:'live',used:legacy.length,limit:60}}));
  await p.route('**/api/ask',r=>{
    const {question}=r.request().postDataJSON();
    legacy.push(question);
    assert.deepEqual(require('./engine.js').lookup(question),['history']);
    const text=legacy.length===1?['您好，我在听。','Hello.']:['建于 1910 年。','Built in 1910.'];
    return r.fulfill({json:{route:'live',ids:['history'],parts:[{id:'history',zh:text[0],en:text[1]}]}});
  });
  await p.reload();await p.locator('#mode').filter({hasText:'DeepSeek'}).waitFor();
  await ask('你好');
  assert.equal(await p.locator('.sources').count(),0);
  await ask('你好');
  assert.equal(await p.locator('.sources').count(),1);
  assert.notEqual(legacy[0],legacy[1]);
  assert(legacy.every(q=>q.includes('你好')));
  assert.deepEqual(errors,[]);
  console.log('Browser: mock replies, shortcut, repeated greetings, provider metadata, direct answers, private-input guard, injected provider response, language switch, local fallback and cancellation passed.');
 }finally{await browser.close();mock.close();stub.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

