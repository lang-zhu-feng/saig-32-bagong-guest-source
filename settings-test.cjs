'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events');
const {chromium}=require('playwright');
const {createServer}=require('./server.cjs');
const {simulate}=require('./rag.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function storage(){
 if(process.platform!=='win32')return;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'saig32-storage-'));
 const prior=process.env.LOCALAPPDATA;
 try{
   process.env.LOCALAPPDATA=dir;
   const store=require('./credentials.cjs'),data='test-value-only-for-storage';
   assert.equal(store.read(),'');store.save(data);
   assert(!fs.readFileSync(path.join(dir,'SAIG32','deepseek.dpapi')).includes(data));
   assert.equal(store.read(),data);store.forget();assert.equal(store.read(),'');
 }finally{
   if(prior===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=prior;
   fs.rmSync(dir,{recursive:true,force:true});
 }
}
(async()=>{
 storage();
 const key='sk-'+'test-only-credential',calls=[];
 let saved='';
 const vault={read:()=>saved,save:v=>saved=v,forget:()=>saved=''};
 const options={mode:'managed',vault,transport:(url,init)=>{
  calls.push(JSON.parse(JSON.parse(init.body).messages[1].content).question);
  return init.headers.Authorization==='Bearer '+key?simulate(url,init):new Response(null,{status:401});
 }};
 const server=createServer(options).listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const status=async()=> (await fetch(base+'/api/status')).json();
 const b=await chromium.launch({channel:'msedge'});
 try{
   const p=await b.newPage(),g=await b.newPage();p.setDefaultTimeout(8000);g.setDefaultTimeout(10000);
   await p.goto(base+'/settings');await p.waitForSelector('#state:has-text("尚未连接")');
   await g.goto(base);await g.waitForSelector('body[data-backend=pending]');
   assert.equal((await status()).verified,false);
   assert.equal((await fetch(base+'/api/configure',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://invalid.invalid'},body:'{"forget":true}'})).status,403);
   await p.fill('#key',key+'-wrong');await p.click('#verify');await p.waitForSelector('#result:has-text("密钥无效")');
   assert.equal(saved,'');assert.equal((await status()).mode,'pending');
   await p.waitForTimeout(3100);await p.fill('#key',key);await p.check('#save');await p.click('#verify');
   await p.waitForSelector('#result:has-text("1910")');assert.equal(await p.inputValue('#key'),'');
   assert.equal(saved,key);assert((await status()).verified);
   assert.equal(calls.length,2);assert(calls.every(q=>q.includes('哪一年')));
   assert(!JSON.stringify(await status()).includes(key));
   await g.waitForSelector('body[data-backend=live]');assert(!(await g.content()).includes(key));
   const second=createServer(options).listen(0,'127.0.0.1');await once(second,'listening');
   try{
    const s=await (await fetch('http://127.0.0.1:'+second.address().port+'/api/status')).json();
    assert(s.configured&&!s.verified&&s.mode==='live');assert.equal(calls.length,2);
   }finally{second.closeAllConnections();second.close()}
   p.on('dialog',d=>d.accept());await p.click('#forget');
   await p.waitForSelector('#result:has-text("已断开")');assert.equal(saved,'');
   assert.equal((await status()).mode,'pending');assert.equal((await status()).verified,false);
   console.log('Settings, failed + successful fixture verification, encrypted storage round trip, reconnect, restart and forget passed.');
 }finally{await b.close();server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
