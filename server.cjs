'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomBytes,createHmac}=require('node:crypto');
const {gateway}=require('./rag.cjs');
const files=new Map(Object.entries({
  '/':'index.html','/index.html':'index.html','/guide.js':'guide.js','/app.js':'app.js',
  '/style.css':'style.css','/engine.js':'engine.js','/house.svg':'house.svg'
}));
function createServer(options={}){
 const managed=options.mode==='managed';
 const vault=options.vault||require('./credentials.cjs');
 let key=options.key||'';
 if(managed&&!key){try{key=vault.read()}catch{console.warn('专用配置无法解锁，请在服务设置中重新验证。')}}
 let verified=false,checking=false,configured=!!key,desk,lastProbe=0;
 let service=managed?(key?gateway({...options,mode:'live',key}):null):gateway(options);
 const status=()=>({...service?.status()||{mode:'pending'},managed,configured,verified,desk:true});
 async function configure(input,send){
   if(checking)return send(409,{message:'正在验证，请稍候。'});
   if(input?.forget===true){
     vault.forget();key='';verified=configured=false;service=null;
     return send(200,{message:'已断开，并清除第 32 题保存的密钥。'});
   }
   if(typeof input?.key!=='string'||!/^sk-[a-zA-Z0-9_-]{12,250}$/.test(input.key))return send(400,{message:'请检查密钥的格式和长度。'});
   if(Date.now()-lastProbe<3000)return send(429,{message:'请稍后再验证。'});
   checking=true;lastProbe=Date.now();
   try{
     const candidate=gateway({...options,mode:'live',key:input.key});
     const reply=await candidate.answer('巴公房子是哪一年建成的？',[],{context:{}});
     if(reply.route!=='live'||!reply.ids.includes('history')||!reply.parts[0].zh.includes('1910')){
       const reasons={auth:'密钥无效或权限不足。',balance:'账户余额不足。',timeout:'连接超时，请稍后再试。',busy:'服务繁忙，请稍后再试。',invalid:'模型已响应，但资料校验未通过。'};
       return send(422,{message:reasons[reply.reason]||'未收到可核验的问答，请检查网络和账户后重试。'});
     }
     service=candidate;key=input.key;configured=verified=true;
     let saved='仅本次运行有效。';
     try{
       if(input.save===true){vault.save(key);saved='已用 Windows 账户加密保存。'}
       else vault.forget();
     }catch{saved='当前已连接，但无法更新加密配置。'}
     send(200,{message:'验证成功。'+saved+'\n'+reply.parts[0].zh+'\n'+[reply.tokens&&reply.tokens+' tokens',reply.requestId&&'ID …'+reply.requestId.slice(-8)].filter(Boolean).join(' · ')});
   }finally{checking=false}
 }
 // Only accept history that this instance issued. Never store guest transcripts.
 const secret=randomBytes(32);
 const sign=(q,a)=>createHmac('sha256',secret).update(JSON.stringify([q,a])).digest('base64url');
 return http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+req.socket.localPort;
  function send(code,data,mime='application/json; charset=utf-8'){
    res.writeHead(code,{'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    res.end(Buffer.isBuffer(data)?data:JSON.stringify(data));
  }
  try{
   if(req.headers.host!==host)return send(403,{error:'host'});
   if(req.method==='GET'&&files.has(req.url)){
     const file=files.get(req.url);
     const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'}[path.extname(file)];
     return send(200,fs.readFileSync(path.join(__dirname,file)),mime+'; charset=utf-8');
   }
   if(req.method==='GET'&&req.url==='/api/status')return send(200,status());
   if(req.method==='GET'&&managed&&['/settings','/staff','/qr'].includes(req.url)){
    const name=({'/settings':'settings.html','/staff':'staff.html','/qr':'手机扫码.html'})[req.url];
    if(!fs.existsSync(path.join(__dirname,name)))return send(503,{error:'not_ready'});
    return send(200,fs.readFileSync(path.join(__dirname,name)),'text/html; charset=utf-8');
   }
   if(req.method==='POST'&&(req.url==='/api/ticket'||(managed&&['/api/configure','/api/staff'].includes(req.url)))){
    if(req.headers.origin!=='http://'+host||req.headers['content-type']?.split(';')[0]!=='application/json')return send(403,{error:'origin'});
    let raw=Buffer.alloc(0);
    for await(const chunk of req){if(raw.length+chunk.length>4096)return send(413,{error:'size'});raw=Buffer.concat([raw,chunk])}
    let body;try{body=JSON.parse(raw.toString('utf8'))}catch{return send(400,{error:'json'})}
    if(req.url==='/api/configure')return await configure(body,send);
    if(!desk)desk=require('./tickets.cjs').desk();
    return desk(req.url==='/api/staff',body,send);
   }
   if(req.method!=='POST'||req.url!=='/api/ask')return send(404,{error:'not_found'});
   if(req.headers.origin!=='http://'+host||req.headers['content-type']?.split(';')[0]!=='application/json')return send(403,{error:'origin'});
   let raw=Buffer.alloc(0);
   for await(const chunk of req){
    if(raw.length+chunk.length>65536)return send(413,{error:'too_large'});
    raw=Buffer.concat([raw,chunk]);
   }
   let input;
   try{input=JSON.parse(raw.toString('utf8'))}catch{return send(400,{error:'bad_json'})}
   if(!input?.context&&raw.length>4096)return send(413,{error:'too_large'});
   if(typeof input?.question!=='string'||!input.question.trim()||input.question.length>320)return send(400,{error:'question'});
   if(!service)return send(503,{error:'unconfigured'});
   const active=service;
   const stream=req.headers.accept==='application/x-ndjson'&&service.status().stream;
   const abort=new AbortController();
   res.on('close',()=>{if(!res.writableEnded)abort.abort()});
   const context=input.context;
   if(Array.isArray(context?.rows))context.rows=context.rows.slice(-10).filter(row=>
     typeof row?.q==='string'&&typeof row.a==='string'&&row.proof===sign(row.q,row.a));
   const opts={context,lang:input.lang,signal:abort.signal};
   if(stream){
     res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
     res.flushHeaders();
     opts.onProgress=data=>{if(!res.destroyed)res.write(JSON.stringify(data)+'\n')};
   }
   const result=await service.answer(input.question.trim(),input.recent,opts);
   if(res.destroyed)return;
   if(active!==service)return stream?res.end():send(409,{error:'changed'});
   if(result.route==='live')verified=true;
   if(result.route==='local'&&['auth','balance'].includes(result.reason)&&managed){service=null;verified=false}
   if(result.route==='live')result.proofs=['zh','en'].map(l=>sign(input.question.trim(),result.parts.map(p=>p[l]).join(' ')));
   if(stream)return res.end(JSON.stringify({result})+'\n');
   return send(200,result);
  }catch{if(!res.headersSent)send(500,{error:'internal'});else res.end()}
 });
}
function start(mode,key,open){
 const port=mode==='mock'?18732:18733;
 const service=createServer({mode,key});
 service.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port already in use. Close the previous service, or open the existing page.':'Local service unavailable.');process.exitCode=1});
 service.listen(port,'127.0.0.1',()=>{
   const url='http://127.0.0.1:'+port+(mode==='managed'?'/settings':'/');
   console.log((mode!=='mock'?'巴公房子 · 服务管理':'测试服务')+'已启动，请保持此窗口开启。\n浏览器地址  '+url+'\n按 Ctrl+C 停止服务。');
   if(open&&process.platform==='win32'){
    const {spawn}=require('node:child_process');
    const explorer=path.join(process.env.SystemRoot||'C:\\Windows','explorer.exe');
    spawn(explorer,[url],{stdio:'ignore',windowsHide:true,env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH}}).on('error',()=>console.log('请用浏览器打开 '+url));
   }
 });
}
if(require.main===module){
 const live=process.argv.includes('--live');
 start(live?'managed':'mock',live?(process.env.SAIG32_DEEPSEEK_API_KEY||'').trim():'',process.argv.includes('--open'));
}
module.exports={createServer,start};


