'use strict';
const base='http://127.0.0.1:18733';
async function main(){
 if(Number(process.versions.node.split('.')[0])<20)throw Error('Please install Node.js 20 or later.');
 const open=process.argv.includes('--open'),phone=process.argv.includes('--phone');
 const {start}=require('./server.cjs');
 if(process.argv.includes('--mock'))return start('mock','',open);
 let existing;
 try{
  const r=await fetch(base+'/api/status',{redirect:'error',signal:AbortSignal.timeout(1800)});
  existing=await r.json();
 }catch{}
 if(existing&&!existing.managed)throw Error('18733 端口已被占用，请检查原服务。');
 if(!existing)start('managed',(process.env.SAIG32_DEEPSEEK_API_KEY||'').trim(),open);
 else if(open&&(!phone||!existing.verified)){
  const url=base+(existing.verified?'/':'/settings');
  console.log('继续使用现有服务 '+url);
  if(process.platform==='win32')require('node:child_process').spawn(require('node:path').join(process.env.SystemRoot,'explorer.exe'),[url],{stdio:'ignore',windowsHide:true,env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH}}).on('error',()=>console.log(url));
 }
 try{require('./phone.cjs').main(phone&&open)}
 catch(e){console.warn('手机扫码暂时不可用。'+e.message)}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
