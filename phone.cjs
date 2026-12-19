'use strict';
const http=require('node:http'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const {randomBytes}=require('node:crypto'),{deflateSync}=require('node:zlib');
const {BlockList}=require('node:net');
const makeQR=require('./qr-generator.cjs');
const phonePort=8632,local='http://127.0.0.1:18733';
function address(){
 const choices=Object.entries(os.networkInterfaces()).flatMap(([name,all])=>all
  .filter(i=>i.family==='IPv4'&&!i.internal&&i.cidr&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
  .map(i=>({...i,name})));
 const priority=name=>/^(WLAN|wi-fi|无线局域网|airport)/i.test(name)?0:/virtual|docker|vmware|vpn|vEthernet|hyper-v|wsl/i.test(name)?2:1;
 const best=choices.sort((a,b)=>priority(a.name)-priority(b.name))[0];
 if(!best||priority(best.name)===2)throw Error('请先连接电脑和手机共用的可信 Wi-Fi 或热点。');
 return best;
}
function qrPng(url){
 const qr=makeQR(0,'M');qr.addData(url);qr.make();
 const cells=qr.getModuleCount(),scale=12,n=(cells+8)*scale;
 const bytes=Buffer.alloc(n*(n+1),255);
 for(let y=0;y<n;y++){
  const offset=y*(n+1);bytes[offset]=0;
  for(let x=0;x<n;x++){
   const i=Math.floor(y/scale)-4,j=Math.floor(x/scale)-4;
   if(i>=0&&j>=0&&i<cells&&j<cells&&qr.isDark(i,j))bytes[offset+x+1]=0;
  }
 }
 const u32=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x>>>0);return b};
 const chunk=(name,data)=>{
  const body=Buffer.concat([Buffer.from(name),data]);
  let crc=0xffffffff;
  for(const byte of body){
   crc^=byte;
   for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return Buffer.concat([u32(data.length),body,u32(~crc)]);
 };
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
   chunk('IHDR',Buffer.concat([u32(n),u32(n),Buffer.from([8,0,0,0,0])])),
   chunk('IDAT',deflateSync(bytes)),chunk('IEND',Buffer.alloc(0))]);
}
function showCard(url,open){
 const png=qrPng(url);
 fs.writeFileSync(path.join(__dirname,'手机二维码.png'),png);
 const card='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>巴公房子 · 手机扫码</title><style>body{text-align:center;margin:5vh auto;color:#342c27;font:16px/1.7 "Microsoft YaHei",sans-serif;padding:0 14px}h1{font-family:SimSun,serif;font-size:34px;letter-spacing:.1em;margin:4px}small,a{color:#943f29}small{letter-spacing:.25em}img{width:min(86vw,48vh,440px);display:block;margin:10px auto;image-rendering:pixelated}p{margin:10px auto}a{overflow-wrap:anywhere}section{color:#796861;font-size:14px}</style><small>BAGONG HOUSE</small><h1>扫码打开住客助手</h1><p>请让手机和电脑连接同一 Wi-Fi 或热点</p><img alt="扫码打开住客助手" src="data:image/png;base64,'+png.toString('base64')+'"><a href="'+url+'">打开实景住客助手 ↗</a><section><p>保持手机服务窗口开启。换网或重启后请使用新二维码。<br>仅在可信局域网使用，请勿输入个人信息。</p><p>智能问答启用后自动连接，模型服务按用量计费。</p></section></html>';
 const filename=path.join(__dirname,'手机扫码.html');fs.writeFileSync(filename,card);
 display(filename,open);
}
function display(filename,open){
 if(open&&process.platform==='win32'){
  require('node:child_process').spawn(path.join(process.env.SystemRoot,'explorer.exe'),[filename],{stdio:'ignore',windowsHide:true}).on('error',()=>console.log(filename));
 }
}
function makeGateway(iface,token,port=phonePort,upstream=local){
 const subnet=new BlockList();subnet.addSubnet(iface.address,Number(iface.cidr.split('/')[1]));
 const host=iface.address+':'+port,prefix='/'+token+'/';
 const html=()=>fs.readFileSync(path.join(__dirname,'SAIG32-纯离线.html'),'utf8')
   .replace('</head>','<meta name="saig32-mobile" content="1"></head>');
 const check=async()=>{
  try{
   const res=await fetch(upstream+'/api/status',{redirect:'error',signal:AbortSignal.timeout(1600)});
   const s=await res.json();
   if(res.ok&&s.managed&&s.desk&&s.mode==='pending')return {mode:'pending',desk:true};
   if(res.ok&&s.scopeGuard&&s.mode==='live'&&s.rag==='BM25'&&s.memory)return s;
  }catch{}
  return null;
 };
 const opens=new Map();
 const service=http.createServer(async(req,res)=>{
  const send=(code,data,type='application/json; charset=utf-8')=>{
   res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});
   res.end(typeof data==='string'?data:JSON.stringify(data));
  };
  try{
   const authority=port===0?iface.address+':'+req.socket.localPort:host;
   if(req.headers.host!==authority||!subnet.check(req.socket.remoteAddress)||!req.url.startsWith(prefix))return send(404,{error:'not_found'});
   if(req.method==='GET'&&req.url===prefix)return send(200,html(),'text/html; charset=utf-8');
   if(req.method==='GET'&&req.url===prefix+'api/status')return send(200,await check()||{mode:'offline'});
   const ticket=req.url===prefix+'api/ticket';
   if(req.method!=='POST'||(!ticket&&req.url!==prefix+'api/ask'))return send(404,{error:'not_found'});
   if(req.headers.origin!=='http://'+authority||req.headers['content-type']?.split(';')[0]!=='application/json')return send(403,{error:'origin'});
   const chunks=[];let len=0;
   for await(const part of req){len+=part.length;if(len>(ticket?4096:65536))return send(413,{error:'too_large'});chunks.push(part)}
   if(ticket){
    let input;try{input=JSON.parse(Buffer.concat(chunks))}catch{return send(400,{error:'json'})}
    if(input?.op==='open'){
     const now=Date.now(),ip=req.socket.remoteAddress;
     for(const [k,list] of opens)if(now-list.at(-1)>=60000)opens.delete(k);
     const times=(opens.get(ip)||[]).filter(t=>now-t<60000);
     if(times.length>=5)return send(429,{error:'busy'});
     opens.set(ip,[...times,now]);
    }
   }
   const state=await check();
   if(ticket?!state?.desk:state?.mode!=='live')return send(503,{error:'offline'});
   const abort=new AbortController();
   res.on('close',()=>{if(!res.writableEnded)abort.abort()});
   const result=await fetch(upstream+(ticket?'/api/ticket':'/api/ask'),{method:'POST',redirect:'error',signal:abort.signal,
    headers:{Origin:upstream,'Content-Type':'application/json',Accept:req.headers.accept==='application/x-ndjson'?'application/x-ndjson':'application/json'},
    body:Buffer.concat(chunks)});
   const type=result.headers.get('content-type')||'';
   if(!/^application\/(json|x-ndjson)\b/.test(type))return send(502,{error:'service'});
   res.writeHead(result.status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   for await(const buf of result.body){if(res.destroyed)break;res.write(buf)}
   res.end();
  }catch{if(!res.headersSent&&!res.destroyed)send(502,{error:'service'});else res.end()}
 });
 service.requestTimeout=20000;service.headersTimeout=10000;service.maxConnections=32;
 return {service,url:'http://'+host+prefix};
}
function main(open=false){
 const iface=address(),{service,url}=makeGateway(iface,randomBytes(16).toString('base64url'));
 service.on('error',err=>{
  if(err.code==='EADDRINUSE'&&fs.existsSync(path.join(__dirname,'手机扫码.html'))){
   const filename=path.join(__dirname,'手机扫码.html');
   const link=fs.readFileSync(filename,'utf8').match(/href="(http:\/\/[0-9.]+:8632\/[\w-]{22}\/)"[>]/)?.[1];
   if(link&&new URL(link).hostname===iface.address){
    fetch(link,{redirect:'error',signal:AbortSignal.timeout(2500)}).then(async res=>{
     if(!res.ok||!(await res.text()).includes('name="saig32-mobile"'))throw Error();
     console.log('手机扫码页已启动，继续使用现有二维码。');
     process.exitCode=0;display(filename,open);
    }).catch(()=>console.error('端口已被其他服务占用。请先检查启动窗口。'));
   }else console.error('网络已改变。请关闭此前的手机服务，再重新启动。');
  }else console.error('手机服务未启动。请检查网络及端口。');
  process.exitCode=1;
 });
 service.listen(phonePort,iface.address,()=>{
  showCard(url,open);
  console.log('第 32 题 · 打开手机扫码.html，手机和电脑连接同一可信网络。按 Ctrl+C 停止。');
  console.log('网址 '+url);
  console.log('请勿输入个人信息。智能问答启用后，模型服务按用量计费。');
 });
}
if(require.main===module)main(process.argv.includes('--open'));
module.exports={makeGateway,qrPng,main};

