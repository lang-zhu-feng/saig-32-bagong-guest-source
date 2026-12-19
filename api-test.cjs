'use strict';
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {gateway,endpoint,retrieve}=require('./rag.cjs');
const {createServer}=require('./server.cjs');
const {facts}=require('./guide.js');
const sample=require('./samples.cjs');
const fixture='non-secret-test-only';
const live=transport=>gateway({mode:'live',key:fixture,transport});
const answer=(parts,finish_reason='stop')=>Response.json({choices:[{finish_reason,message:{content:JSON.stringify({parts})}}]});
const part={id:'breakfast',zh:'一楼餐厅供应早餐，时间是 07:00 至 10:00。',en:'Join us for breakfast from 7 to 10 am in the ground-floor restaurant.'};
async function withServer(opts,fn){
 const server=createServer(opts).listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const post=(payload,origin=base)=>fetch(base+'/api/ask',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(payload)});
 try{await fn(base,post)}finally{server.closeAllConnections();server.close()}
}
(async()=>{
 // The only real HTTP calls in this suite target an ephemeral loopback listener.
 const original=global.fetch;
 global.fetch=(url,...args)=>{
   if(!String(url).startsWith('http://127.0.0.1:'))throw Error('non-local network disabled by test');
   return original(url,...args);
 };
 assert.throws(()=>gateway({mode:'live'}),/SAIG32/);
 await withServer({mode:'mock'},async(base,post)=>{
   assert.equal((await (await fetch(base+'/api/status')).json()).mode,'mock');
   for(const [q,id,hint] of sample){
     const r=await (await post({question:q})).json();
     assert.equal(r.route,'mock',q);assert.equal(r.ids[0],id,q);
     assert((r.parts[0].zh+r.parts[0].en).includes(hint),q);
   }
   console.log('20/20 local HTTP mock cases match topic and answer keyword');
   let n=0;
   for(const f of Object.values(facts))for(const q of f.q){
     const r=await (await post({question:q})).json();
     assert.equal(r.route,['availability','desk','doc'].includes(f.id)?'local':'mock',q);
     assert.equal(r.ids[0],f.id,q);n++;
   }
   console.log(n+' standard prompts, including 6 intentionally local, passed');
   assert.equal((await post({question:'早餐'},'https://example.invalid')).status,403);
   assert.equal((await post({question:'x'.repeat(321)})).status,400);
   assert.equal((await post({question:'x'.repeat(5000)})).status,413);
   for(const f of ['/.env','/server.cjs','/rag.cjs','/start.ps1','/.git/config'])assert.equal((await fetch(base+f)).status,404);
 });
 const calls=[];
 const fake=async(url,init)=>{
   calls.push({url,init});
   return answer([part]);
 };
 await withServer({mode:'live',key:fixture,transport:fake},async(base,post)=>{
   for(const [q,expected] of [
     ['护照 TEST12345678','privacy'],['我的早餐，邮箱 guest@example.invalid','privacy'],
     ['who designed the building?','unknown'],['Is there a room for tonight?','availability'],
     ['需要带护照吗','doc'],['找前台','desk']
   ]){
     const r=await (await post({question:q})).json();
     assert.equal(r.route,'local');assert.equal(r.ids[0],expected);
   }
   assert.equal(calls.length,0);
   const r=await (await post({question:'Where is it?',recent:['not a valid topic','history','breakfast'],key:'discard-me',evidence:'discard-me'})).json();
   assert.equal(calls.length,1);assert.equal(r.route,'live');assert.deepEqual(r.parts,[part]);
   assert(!JSON.stringify(r).includes(fixture));assert(!(await (await fetch(base+'/api/status')).text()).includes(fixture));
   const {url,init}=calls[0],body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);
   assert.equal(url,endpoint);assert.equal(init.method,'POST');assert.equal(init.headers.Authorization,'Bearer '+fixture);
   assert.equal(body.response_format.type,'json_object');assert.equal(body.model,'deepseek-flash');
   assert.equal(body.thinking.type,'disabled');assert.equal(body.stream,false);
   assert(!init.body.includes('discard-me'));assert(!init.body.includes(fixture));
   assert.deepEqual(data.previousTopics,['history','breakfast']);assert.equal(data.evidence[0].id,'breakfast');
   assert(data.evidence.length<=4&&data.evidence[0].source[0].includes('住宿须知 · 参考信息'));
 });
 const socialCalls=[];
 const greeter=live(async(url,init)=>{
   assert.equal(url,endpoint);
   const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);
   socialCalls.push(data);
   const parts=[{id:'hello',zh:data.repeatGreeting?'我还在听。':'您好。',en:data.repeatGreeting?'Still here.':'Hello.'}];
   return Response.json({id:'reply-example-42',usage:{total_tokens:321},choices:[{finish_reason:'stop',message:{content:JSON.stringify({parts})}}]});
 });
 assert.equal(greeter.status().dialogue,true);
 for(const q of ['你好，护照 TEST12345678','你好 sk-'+'a'.repeat(22),'你好 user@example.invalid']){
   assert.equal((await greeter.answer(q)).reason,'privacy');
 }
 assert.equal(socialCalls.length,0);
 const first=await greeter.answer('你好',['untrusted text']);
 const next=await greeter.answer('你好',['breakfast','hello']);
 assert.equal(first.route,'live');assert.equal(next.attempt,2);
 assert.equal(next.tokens,321);assert.equal(next.requestId,'reply-example-42');
 assert.notEqual(first.parts[0].zh,next.parts[0].zh);
 assert.deepEqual(socialCalls.map(x=>x.repeatGreeting),[false,true]);
 assert.deepEqual(socialCalls[0].previousTopics,[]);
 assert.deepEqual(socialCalls[1].previousTopics,['breakfast','hello']);
 assert.deepEqual(socialCalls[1].evidence.map(x=>x.id),['hello']);
 assert.equal(socialCalls[1].question,'你好');
 assert.equal((await live(()=>answer([part])).answer('你好')).reason,'invalid');
 assert.deepEqual(retrieve('那在哪里呢？',['breakfast','hello']).primary,['breakfast']);
 for(const q of ['在吗','你好，你叫什么名字？','谢谢','你好，你能做什么','再见','Hi there!','Hello, how are you?','Who are you?']){
   assert.deepEqual(retrieve(q).primary,['hello'],q);
 }
 const q='Where is breakfast served?';
 const invalid=[
  ()=>answer([{...part,id:'history'}]),()=>answer([{...part,zh:'请在 11:00 之后享用早餐。'}]),
  ()=>answer([{...part,en:'Join us at 7 pm.'}]),()=>answer([{...part,en:'https://example.invalid'}]),
  ()=>answer([{...part,zh:'请发送证件号码'}]),()=>answer([part,part]),()=>answer([part],'length'),
  ()=>answer([{...part,en:''}]),()=>Response.json({choices:[{finish_reason:'stop',message:{content:'   '}}]})
 ];
 for(const transport of invalid){
   const r=await live(transport).answer(q);
   assert.equal(r.reason,'invalid');assert.deepEqual(r.ids,['breakfast']);assert(!r.parts);
 }
 for(const [status,reason] of [[401,'auth'],[402,'balance'],[403,'auth'],[429,'busy'],[500,'service']]){
   assert.equal((await live(()=>new Response('',{status})).answer(q)).reason,reason);
 }
 assert.equal((await live(()=>answer([])).answer(q)).ids[0],'unknown');
 const timed=gateway({mode:'live',key:fixture,timeout:30,transport:(_,opt)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>resolve(answer([part])),500);
    opt.signal.addEventListener('abort',()=>{clearTimeout(timer);reject(opt.signal.reason)});
 })});
 assert.equal((await timed.answer(q)).reason,'timeout');
 const capped=gateway({mode:'live',key:fixture,transport:fake,limit:1});
 await capped.answer(q);assert.equal((await capped.answer(q)).reason,'limit');
 assert.deepEqual(retrieve('入住和退房时间').primary,['in','out']);
 assert.equal(retrieve('那提前一点呢',['in']).primary[0],'early');
 console.log('Stubbed live transport: request schema, context, privacy, evidence checks, HTTP errors, timeout and quota passed. No external requests.');
})().catch(e=>{console.error(e);process.exitCode=1});
