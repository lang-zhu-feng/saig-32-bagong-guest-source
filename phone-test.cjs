'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),{once}=require('node:events');
const {createServer}=require('./server.cjs'),{makeGateway}=require('./phone.cjs');
const {simulate}=require('./rag.cjs');
(async()=>{
 let calls=0;
 const source=createServer({mode:'managed',vault:{forget(){}},key:'private-fixture-only',transport:(...args)=>{calls++;return simulate(...args)}});
 source.listen(0,'127.0.0.1');await once(source,'listening');
 const port=source.address().port;
 const loop={address:'127.0.0.1',cidr:'127.0.0.1/8'};
 const {service}=makeGateway(loop,'test-only',0,'http://127.0.0.1:'+port);
 service.listen(0,loop.address);await once(service,'listening');
 const url='http://127.0.0.1:'+service.address().port+'/test-only/';
 const b=await chromium.launch({channel:'msedge'});
 try{
  const m=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  m.setDefaultTimeout(5000);
  const errs=[];m.on('pageerror',e=>errs.push(e.message));
  await m.goto(url);await m.waitForSelector('#send:enabled');
  assert.match(await m.locator('#mode').innerText(),/DeepSeek · 待验证/);
  await m.click('[data-ask="breakfast"]');await m.waitForSelector('#send:enabled');
  assert.equal(calls,1);assert.match(await m.locator('#log').innerText(),/一楼/);
  await m.fill('#question','写作业');await m.press('#question','Enter');assert.equal(calls,1);
  await m.fill('#question','那几点结束？');await m.press('#question','Enter');await m.waitForSelector('#send:enabled');
  assert.equal(calls,2);assert.match(await m.locator('.response').last().innerText(),/10:00/);
  assert.equal((await fetch(url+'server.cjs')).status,404);
  assert.equal((await fetch(new URL('/',url))).status,404);
  const bad=await fetch(url+'api/ask',{method:'POST',headers:{Origin:'http://invalid.invalid','Content-Type':'application/json'},body:'{}'});
  assert.equal(bad.status,403);
  await m.locator('#mode').filter({hasText:'DeepSeek RAG'}).waitFor();
  const guest=await b.newPage({viewport:{width:1440,height:960}});
  const desk=await b.newPage();
  for(const p of [guest,desk]){p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.message))}
  await guest.goto(url);await guest.waitForSelector('#send:enabled');
  await m.click('#transfer');await m.waitForSelector('.ticket:has-text("B001")');
  await guest.click('#transfer');await guest.waitForSelector('.ticket:has-text("B002")');
  const enter=async(p,q)=>{await p.fill('#question',q);await p.press('#question','Enter');await p.waitForSelector('#send:enabled')};
  await enter(m,'护照 TEST12345678');await enter(m,'能否提供儿童椅？');
  await m.reload();await m.waitForSelector('.ticket:has-text("儿童椅")');
  await enter(guest,'我需要一条毛巾');
  await desk.goto('http://127.0.0.1:'+port+'/staff');
  await desk.waitForSelector('#accept');
  assert.equal(await desk.locator('nav button').count(),2);
  assert.match(await desk.locator('#chat').innerText(),/儿童椅/);
  assert.doesNotMatch(await desk.locator('#chat').innerText(),/12345678|毛巾/);
  await desk.click('#accept');await desk.fill('textarea','我来为您确认儿童椅的数量。');await desk.click('#reply');
  await m.waitForSelector('.ticket:has-text("数量")');
  assert.match(await m.locator('.ticket').innerText(),/已接单/);
  assert.doesNotMatch(await guest.locator('.ticket').innerText(),/儿童椅|已接单/);
  await guest.screenshot({path:'tmp/second-guest.png'});
  await desk.screenshot({path:'tmp/staff.png'});
  await m.click('[data-action=end]');await m.waitForSelector('.ticket:has-text("会话已结束")');
  await desk.waitForSelector('#title:has-text("B002")');
  await desk.click('#accept');await desk.fill('textarea','请到前台领取毛巾。');await desk.click('#reply');
  await guest.waitForSelector('.ticket:has-text("请到前台")');
  // Only use an unconfigured server for the delivery screenshot.
  const origin='http://127.0.0.1:'+port;
  const post=(route,body)=>fetch(route,{method:'POST',headers:{Origin:new URL(route).origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  for(const name of ['settings','staff','qr','api/configure','api/staff','credentials.cjs','settings.html']){
   assert.equal((await fetch(url+name)).status,404);assert.equal((await post(url+name,{op:'list'})).status,404);
  }
  assert.equal((await post(url+'api/ticket',{op:'read',id:'B002'})).status,404);
  assert.equal((await post(url+'api/ticket',{op:'accept',code:'B002'})).status,404);
  assert.equal(calls,2);
  assert.equal((await post(origin+'/api/configure',{forget:true})).status,200);
  assert.equal((await post(url+'api/ask',{question:'早餐'})).status,503);
  await guest.reload();await guest.waitForSelector('.ticket:has-text("请到前台")');await guest.waitForSelector('body[data-backend=pending]');
  await guest.mouse.move(0,0);
  require('node:fs').mkdirSync('tmp/offline',{recursive:true});
  await guest.screenshot({path:'tmp/offline/05-人工接单与回复.png'});
  await enter(guest,'好的，谢谢');await desk.waitForSelector('#chat:has-text("好的，谢谢")');
  desk.on('dialog',d=>d.accept());await desk.click('#close');await guest.waitForSelector('.ticket:has-text("已结束")');
  assert.equal(calls,2);assert.deepEqual(errs,[]);
  console.log('Mobile gateway on loopback with fixture provider: status, retrieved answer, local guard, follow-up and route isolation, two isolated guests, staff replies, pending mode, restore and closure passed.');
 }finally{await b.close();for(const server of [source,service]){server.closeAllConnections();server.close()}}
})().catch(e=>{console.error(e);process.exitCode=1});
