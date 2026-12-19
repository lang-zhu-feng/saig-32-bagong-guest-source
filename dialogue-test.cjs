'use strict';
const assert=require('node:assert/strict');
const {dialogue:d}=require('./engine.js');
const {gateway}=require('./rag.cjs');
const {facts}=require('./guide.js');
const {createServer}=require('./server.cjs');
const {once}=require('node:events');
const {chromium}=require('playwright');
const fs=require('node:fs');
const mockKey='not-a-real-credential';
const event=value=>'data: '+(typeof value==='string'?value:JSON.stringify(value))+'\r\n\r\n';
const chunk=(content,finish_reason=null)=>event({id:'example-stream-123',choices:[{delta:{content,reasoning_content:'hidden reasoning'},finish_reason}]});
const envelope=(text,done=true)=>chunk(text.slice(0,45))+chunk(text.slice(45),'stop')+event({choices:[],usage:{total_tokens:153}})+(done?event('[DONE]'):'');
const sse=s=>new Response(s,{headers:{'content-type':'text/event-stream'}});
function reply(id){
 const [zh,en]=facts[id].a;
 return JSON.stringify({parts:[{id,zh,en}]});
}
async function protocol(){
 const requests=[],previews=[];
 const service=gateway({mode:'live',key:mockKey,transport:async(url,opt)=>{
   const data=JSON.parse(opt.body),msg=JSON.parse(data.messages[1].content);requests.push(msg);
   if(msg.catalogue)return Response.json({choices:[{message:{content:'{"topic":"breakfast"}'},finish_reason:'stop'}]});
   assert(data.stream);
   return sse(envelope(reply('breakfast')));
 }});
 const rows=Array.from({length:12},(_,i)=>({q:'Hello '+i,a:'Hi.'}));
 rows[5].q='my phone 123456789';rows[8].q='我叫小张';
 const context={profile:{time:'15:00',party:'child',extra:'not permitted'},rows,earlier:['breakfast','made-up']};
 const opts={context,onProgress:x=>previews.push(x)};
 const answer=await service.answer('早晨想填饱肚子，几时供应',[],opts);
 assert.equal(answer.route,'live');assert.equal(answer.attempt,2);
 assert.equal(answer.tokens,153);assert.equal(requests.length,2);
 assert.equal(requests[1].context.dialogue.length,8);
 assert.deepEqual(requests[1].context.earlierTopics,['breakfast']);
 assert.doesNotMatch(JSON.stringify(requests),/123456789|小张|not permitted/);
 assert.equal(requests[1].context.preferences.time,'15:00');
 assert.ok(previews.length);assert.doesNotMatch(JSON.stringify(previews),/hidden reasoning|parts|choices/);
 for(const q of ['我的护照号 E98765432','今晚还有房吗','今天天气','谁设计的？','我刚才说几点到？','我叫小张，早餐几点？']){
   assert.equal((await service.answer(q,[],opts)).route,'local',q);
 }
 assert.equal(requests.length,2);
 for(const text of [envelope(reply('breakfast'),false),envelope(reply('breakfast').replace('07:00','04:00')),envelope(reply('airport'))]){
   const bad=gateway({mode:'live',key:mockKey,transport:()=>sse(text)});
   const events=[];
   const ans=await bad.answer('早餐',[],{context:{},onProgress:e=>events.push(e)});
   assert.equal(ans.reason,'invalid');assert.doesNotMatch(JSON.stringify(events),/04:00|江汉路站/);
 }
 const cap=gateway({mode:'live',key:mockKey,limit:1,transport:()=>Response.json({choices:[{message:{content:'{"topic":"breakfast"}'},finish_reason:'stop'}]})});
 assert.equal((await cap.answer('想填饱肚子',[],opts)).reason,'limit');
 assert.equal(cap.status().used,1);
 assert.deepEqual(d.choices(['nearby'],'Hankou Riverfront Park and Lihuangpi Road'),['river','nearby']);
 assert.deepEqual(d.plan('不坐地铁呢？',{},['airport']).ids,['taxi']);
 assert.equal(d.plan('早餐七点到十点吗？',{time:'09:00'}).profile.time,'09:00');
 assert.equal(d.plan('我早上8点到晚上9点走').profile.time,'08:00');
 assert.equal(d.plan('我明早9点到天河机场').profile.time,undefined);
 assert.equal(d.plan('记住我喜欢喝咖啡').profile.interest,'coffee');
 assert.deepEqual(d.plan('附近有什么好玩的？',{interest:'coffee'}).ids,['cafe']);
 assert.match(d.plan('我不坐地铁',{direction:'outbound'}).local[0],/打车/);
 assert.equal(d.plan('我明天上午九点半到店').profile.time,'09:30');
 assert.equal(d.plan('I will arrive tomorrow at 3 pm with my 5-year-old son').profile.time,'15:00');
 assert.equal(d.plan('I will arrive tomorrow at 3 pm with my 5-year-old son').profile.age,5);
 assert.equal(d.plan('改成下午三点了',{time:'09:00',day:'tomorrow'}).profile.time,'15:00');
 assert.equal(d.plan('现在我一个人来',{party:'child',age:5}).profile.age,undefined);
 console.log('Dialogue protocol, structured context, privacy, classification budget, streaming, incomplete replies and invalid facts passed.');
}
async function browserTest(){
 const calls=[];
 let resume;
 const waiting=new Promise(r=>resume=r);
 const server=createServer({mode:'managed',key:mockKey,limit:100,perMinute:100,repeatLimit:100,transport:async(url,init)=>{
   const data=JSON.parse(JSON.parse(init.body).messages[1].content);
   calls.push(data);
   if(data.catalogue)return Response.json({choices:[{finish_reason:'stop',message:{content:'{"topic":"unknown"}'}}]});
   let parts=data.requiredTopics.map(id=>{
     const {zh,en}=data.evidence.find(e=>e.id===id);
     return {id,zh,en};
   });
   if(data.context?.focus==='road')parts=[{id:'nearby',zh:'沿黎黄陂路走一小段就好。',en:'Take a short stroll on Lihuangpi Road.'}];
   const json=JSON.stringify({parts});
   if(data.question==='早餐在哪里吃呀？'){
     const enc=new TextEncoder(),start=json.indexOf('，')+1;
     return sse(new ReadableStream({async start(c){
       const first=enc.encode(chunk(json.slice(0,start)));
       c.enqueue(first.slice(0,first.length-12));c.enqueue(first.slice(first.length-12));
       await waiting;
       c.enqueue(enc.encode(chunk(json.slice(start),'stop')+event('[DONE]')));c.close();
     }}));
   }
   return sse(envelope(json));
 }}).listen(0,'127.0.0.1');
 await once(server,'listening');
 const b=await chromium.launch({channel:'msedge'});
 try{
   const p=await b.newPage({viewport:{width:1440,height:1030}});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(4000);
   await p.goto('http://127.0.0.1:'+server.address().port+'/');await p.waitForSelector('#send:enabled');
   const send=async q=>{await p.fill('#question',q);await p.press('#question','Enter')};
   const ask=async(q,exp)=>{
     await send(q);await p.waitForSelector('#send:enabled');
     const text=await p.locator('.turn').last().innerText();
     if(exp)assert.match(text,exp,q+' '+text);
     return text;
   };
   const reset=()=>p.click('#reset');
   await send('早餐在哪里吃呀？');await p.waitForSelector('.draft');
   assert.equal(await p.locator('#send').isDisabled(),true);
   assert.doesNotMatch(await p.locator('.draft').innerText(),/reasoning|parts/);
   resume();await p.waitForSelector('#send:enabled');await reset();
   await ask('早餐几点？',/07:00/);await ask('那在哪里呢？',/一楼/);await ask('Is it included?',/booking/);await reset();
   await ask('几点可以入住？',/14:00/);await ask('早一点呢？',/提前/);await ask('那退房呢？',/12:00/);await reset();
   await ask('我明天早上九点到酒店，能提前入住吗？',/提前/);await ask('我刚才说几点到？',/09:00/);await reset();
   await ask('我早上九点到，能提前入住吗？');await ask('改成下午三点了');assert.doesNotMatch(await ask('那我几点到？',/15:00/),/09:00/);await reset();
   await ask('带孩子能加床吗？');await ask('早餐几点？');await ask('还记得我带谁来吗？',/带孩子/);await reset();
   await ask('早餐几点？');await ask('WiFi怎么连？');await ask('刚才那个在哪儿？',/早餐.*无线网络/);await reset();
   await ask('早餐和退房分别几点？');await ask('第一个呢？',/07:00/);await reset();
   await ask('附近有什么好逛的？');await ask('第二个怎么去？',/江滩/);await reset();
   await ask('早餐在哪？');await ask('谢谢');await ask('那几点结束？',/10:00/);await reset();
   await ask('早餐几点？');await ask('天气怎么样？');await ask('那在哪里呢？',/哪一项/);await reset();
   await ask('从天河机场怎么到酒店？');assert.doesNotMatch((await ask('不用地铁呢？',/司机/)).split('\n').slice(1).join(' '),/地铁 2/);await reset();
   await ask('我明早九点到，带着一个五岁的孩子。');
   await ask('附近有什么好玩的？');await ask('不想走太远。',/黎黄陂路/);
   assert.equal(calls.at(-1).context.preferences.shortWalk,true);
   await ask('改成下午三点了');await ask('我刚才说明天几点到来着？',/明天15:00/);
   fs.mkdirSync('tmp',{recursive:true});
   await p.screenshot({path:'tmp/dialogue-ui.png'});
   for(const q of ['几点可以入住？','早餐在哪？','WiFi怎么连？','能寄存行李吗？','附近哪里喝咖啡？','怎么去机场？','什么时候退房？','客房有吹风机吗？','哪里可以洗衣服？','可以加床吗？','能带宠物吗？','电梯在哪里？','早餐几点？'])await ask(q);
   assert.equal(calls.at(-1).context.dialogue.length,10);
   assert(calls.at(-1).context.earlierTopics.length);
   await ask('What time did I say I would arrive?',/15:00/);
   await ask('我带谁来的？',/5岁/);
   await ask('我刚才问过什么？',/早餐/);
   const n=calls.length;await ask('我的护照号 TEST12345678',/丢弃/);assert.equal(calls.length,n);
   await p.click('#transfer');await p.waitForSelector('.ticket');
   const desk=await b.newPage();desk.setDefaultTimeout(5500);
   await desk.goto('http://127.0.0.1:'+server.address().port+'/staff');
   await desk.waitForSelector('#accept');const card=await desk.locator('#queue').innerText();
   assert.match(card,/15:00/);assert.match(card,/带孩子/);assert.doesNotMatch(card,/5岁|12345678|09:00|我刚才/);
   await desk.click('#accept');await p.waitForSelector('.ticket:has-text("已接单")');
   desk.on('dialog',d=>d.accept());await desk.click('#close');await p.waitForSelector('.ticket:has-text("会话已结束")');await desk.close();
   await reset();await ask('我刚才说几点到？',/还没/);
   await ask('明早九点');await ask('我几点到？',/09:00/);await reset();
   await ask('明早9点到酒店');await p.reload();await p.waitForSelector('#send:enabled');await ask('我刚才说几点到？',/还没/);
   assert.deepEqual(errors,[]);
   console.log('12 multi-turn scenarios, streamed UI, language switching, >12 turns, correction, staff summary, reset, reload and privacy passed in Edge with a simulated provider.');
 }finally{resume();await b.close();server.closeAllConnections();server.close()}
}
(async()=>{await protocol();await browserTest()})().catch(e=>{console.error(e);process.exitCode=1});
