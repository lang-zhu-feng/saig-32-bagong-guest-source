'use strict';
// 只读取服务公开状态，不访问问答、接待、配置或密钥。
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'logs');
const stamp=()=>new Date().toISOString();
const log=path.join(dir,'service-'+stamp().slice(0,10)+'.log');
let last='';
async function poll(){
 let state;
 try{
  const r=await fetch('http://127.0.0.1:18733/api/status',{redirect:'error',signal:AbortSignal.timeout(2500)});
  if(!r.ok)throw Error();
  const s=await r.json();
  if(!s.managed)throw Error();
  const live=s.mode==='live';
  const count=[s.used,s.limit].every(Number.isSafeInteger)?s.used+'/'+s.limit:'-';
  state=[
   'service='+(live?'live':'pending'),
   'verified='+(s.verified===true),
   'RAG='+(s.rag==='BM25'?'BM25':'-'),
   'guard='+(s.scopeGuard===true),
   'calls='+count
  ].join('  ');
 }catch{state='service=unreachable'}
 if(state!==last||process.argv.includes('--once')){
  const line=stamp()+'  '+state;
  fs.mkdirSync(dir,{recursive:true});
  fs.appendFileSync(log,line+'\n','utf8');console.log(line);last=state;
 }
 if(!process.argv.includes('--once'))setTimeout(poll,2000);
}
console.log('服务状态日志 · 仅记录状态变化与累计调用数 · UTC · Ctrl+C 结束');
console.log('logs/'+path.basename(log));
poll();
