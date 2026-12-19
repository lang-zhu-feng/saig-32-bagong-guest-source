'use strict';
const $=id=>document.getElementById(id);
const paths={
 star:'M12 2l3 6.6 7 .8-5.2 5 1.4 7L12 18l-6.2 3.4 1.4-7L2 9.4l7-.8Z',
 key:'M13 10a5.5 5.5 0 1 0-2.4-2L2 16.6V22h5v-3h3v-3l4-4M17 6h.01',
 cup:'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h2a3 3 0 0 1 0 6h-2M6 2v3m4-3v3m4-3v3M2 22h17',
 train:'M5 18h14V6q0-4-7-4T5 6ZM5 6h14M5 12h14M8 15h.2M16 15h.2M8 18l-3 4m11-4 3 4',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
 arch:'M2 21h20M4 21V9h16v12M2 9h20M6 9a6 6 0 0 1 12 0M12 1v2M8 21v-5a4 4 0 1 1 8 0v5M12 13v8',
 bell:'M2 18h20M4 16a8 8 0 1 1 16 0M12 8V4m-2 0h4M2 21h20M7 14q.6-2 2-2.6',
 arrow:'M9 6l6 6-6 6',jump:'M5 19L19 5M6 5h13v13',
 new:'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M10 14l1-4 8-8 3 3-8 8Z',
 send:'M12 20V4M5 11l7-7 7 7',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5ZM8 12l3 3 5-6',
 cycle:'M3 10a9 9 0 0 1 15-5l3 3M21 3v5h-5M21 14a9 9 0 0 1-15 5l-3-3m0 5v-5h5',
 wifi:'M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0M12 20h.01',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 bag:'M3 8h18v13H3zM8 8V4h8v4M7 8v13m10-13v13',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let lang=0,topic=0,offset=0,showTopics=true,turns=[],previous='',ticket=null,ticketBusy=false,ticketError="";
const t=(cn,en)=>lang?en:cn;
const special={
 scope:['我可以帮您查入住、餐饮、出行和巴公房子的历史。其他问题暂时无法处理。','I can help with your stay, dining, local travel and the history of Bagong House. Other requests are outside this service.'],
 unknown:['现有资料无法确认这件事。请点「转前台」让工作人员协助核实。','I don’t have enough information to confirm that. Select “Front desk” to ask a member of staff.'],
 privacy:['为保护隐私，已丢弃疑似证件或联系方式的输入。请只描述需求，证件请在前台当面出示。','I’ve discarded that entry because it may contain personal details. Please ask without including numbers or identification. Show any documents in person at reception.'],
 hello:['您好！可以问我早餐、入住、交通或这栋楼的故事。','Hello! Ask me about breakfast, check-in, getting around or the story of this building.']
};
const mobileShare=document.querySelector('meta[name="saig32-mobile"]')!==null;
const served=mobileShare||(location.protocol==='http:'&&location.hostname==='127.0.0.1'&&['/','/index.html'].includes(location.pathname));
const apiPath=path=>(mobileShare?'./api/':'/api/')+path;
let backend=served?'checking':'offline',controller=null,info={};
const liveUrl='http://127.0.0.1:18733/';
async function refreshStatus(){
 if(!served)return;
 try{
  const r=await fetch(apiPath('status'),{cache:'no-store',signal:AbortSignal.timeout(2500)});
  const status=await r.json();
  if(!r.ok||!['mock','live','pending'].includes(status.mode))throw Error();
  info=status;backend=info.mode;
 }catch{backend='offline';info={}}
 chromeText();
}
// An already running first-release server can only ground a greeting using an
// introduction request. Preserve the guest's actual words and use its real reply.
function questionForServer(q,social,repeat){
 if(backend!=='live'||info.dialogue||!social)return q;
 const task=repeat&&/^(你好|您好|嗨|哈|在吗|hello|hi|hey)/i.test(q)?'住客再次和你打招呼。作为巴公房子 AI 住客助手，只用一句简短的口语回应，表示你在听并问有什么可以帮忙。无需自我介绍或讲解任何史实。':'请简短、自然地回应这位住客，可以介绍自己是巴公房子的 AI 住客助手。不用讲解建筑。';
 return '住客原话「'+q+'」。'+task;
}
const reasons={
 rate:['提问较频繁，请稍后再试','Too many requests. Try again shortly'],
 invalid:['模型答案未通过校验','Unverified model output'],timeout:['响应超时','Timed out'],
 service:['服务不可用','Service unavailable'],busy:['请求繁忙','Service busy'],
 auth:['密钥或权限异常','Check credentials'],balance:['余额不足','Insufficient balance'],
 limit:['已到调用上限','Request limit reached'],unsupported:['证据不足','Insufficient evidence']
};
function routeLabel(item){
 if(item.ids.includes('scope'))return t('服务范围提示 · 未调用模型','Guest services only · No model call');
 if(item.reason==='unclear')return t('DeepSeek 未确定意图 · 请补充','DeepSeek needs clarification');
 if(item.reason==='guide')return t('住宿指南 · 未调用模型','Guest guide · No model call');
 if(item.reason==='notconnected')return t('未发送至模型','No model call');
 if(item.local)return mobileShare?t('本次对话','This chat'):t('本次对话 · 本地处理','This chat · Local');
 if(item.route==='mock')return t('资料检索 · 未调用模型','Guide only · No model call');
 if(item.route==='live'){
   if(mobileShare)return t('DeepSeek 生成','DeepSeek response');
   const labels=[t('DeepSeek 生成','DeepSeek response'),(item.ms/1000).toFixed(2)+' s'];
   if(item.attempt)labels.push(t('调用 #','Call #')+item.attempt);
   if(item.tokens)labels.push(item.tokens+' tokens');
   if(item.requestId)labels.push('ID …'+item.requestId.slice(-8));
   return labels.join(' · ');
 }
 if(mobileShare&&['auth','balance','limit','service'].includes(item.reason))return t('智能问答暂不可用 · 住宿指南','AI unavailable · Guest guide');
 if(mobileShare&&!reasons[item.reason])return t('住客服务 · 未调用模型','Guest services · No model call');
 if(reasons[item.reason])return reasons[item.reason][lang]+t(' · 本地答复',' · Local fallback');
 return t('本地答复 · 未调用模型','Local answer · No model call');
}
function chromeText(){
 document.documentElement.lang=t('zh-CN','en');
 $('name').textContent=t('住客助手','Guest guide');
 $('zh').setAttribute('aria-pressed',lang===0);$('en').setAttribute('aria-pressed',lang===1);
 $('transfer').innerHTML=icon('bell')+(ticket?.active?t('查看请求','My request'):t('转前台','Front desk'));
 $('place').textContent=t('武汉 · 汉口','Hankou, Wuhan');
 $('avatar').innerHTML=icon('bell');
 $('who').textContent=t('本次对话','Conversation');
 $('about').textContent=t('服务说明与图片来源','About & photo credits');
 $('aboutTitle').textContent=$('about').textContent;
 $('credits').setAttribute('aria-label',t('照片信息','Photo credits'));
 $('creditText').textContent=t('巴公房子正面航拍于 2024 年 5 月 26 日。照片经裁切、调色和压缩，沿用原许可。','Bagong House, 26 May 2024. Photo cropped, color adjusted and compressed under the original license.');
 const waiting=backend==='pending'||(served&&backend==='offline');
 const counter=!mobileShare&&Number.isInteger(info.used)&&info.limit?t(' · 已请求 ',' · Calls ')+info.used+'/'+info.limit:'';
 const exhausted=backend==='live'&&info.limit&&info.used>=info.limit;
 const live=exhausted?t('住宿指南 · AI 额度已用完','Guide · AI limit reached'):info.managed&&!info.verified?t('DeepSeek · 待验证','DeepSeek · Unverified'):'DeepSeek'+(info.rag?' RAG':'');
 $('mode').textContent=({checking:t('正在连接…','Connecting…'),mock:t('资料查询 · 未调用模型','Guide only · No AI'),live:live+counter,pending:t('住宿指南 · AI 尚未连接','Guest guide · AI unavailable'),offline:served?t('连接中断 · 重连中','Reconnecting…'):t('住宿指南 · 未连接 AI','Guest guide · No AI')})[backend];
 document.body.dataset.backend=exhausted||info.managed&&!info.verified?'pending':backend;
 $('connection').hidden=backend==='live';
 $('connection').textContent=waiting?t('可以联系前台，或稍后重试智能问答。','Contact the front desk or try the assistant later.'):t('当前仅查询住宿指南。','Only guest guide entries are available.');
 $('transfer').disabled=ticketBusy;
 $('transfer').hidden=!served||(!info.desk&&backend!=='checking');
 const prefs=Dialogue.summary(profile,lang);
 $('memory').hidden=!prefs.length;
 $('memory').textContent=prefs.length?t('本次已记住　','In this chat · ')+prefs.join(' · '):'';
 const human=ticket?.active;
 $('send').disabled=!!controller||backend==='checking'||ticketBusy;
 $('question').readOnly=!!controller||ticketBusy;
 $('reset').disabled=ticketBusy;
 $('reset').innerHTML=icon('new')+t('新对话','New chat');
 $('question').placeholder=human?t('给前台留言…','Message the front desk…'):t('想了解什么？在这里问我…','Ask about your stay…');
 $('question').setAttribute('aria-label',$('question').placeholder);
 $('send').innerHTML=icon('send');
 $('send').setAttribute('aria-label',t('发送','Send'));
 $('privacy').innerHTML=icon('shield')+(human?t('消息仅发给前台，请勿输入个人信息。','Messages go to staff only. Omit personal details.'):backend==='live'?t('提问和近期对话将发送至 DeepSeek，请勿输入个人信息。','DeepSeek receives questions and recent chat. Omit personal details.'):t('请勿输入证件号码、银行卡号或联系方式','Keep ID, payment and contact details private.'));
 $('note').textContent=t('住宿须知为参考资料，实际服务、房价与房态请向酒店确认。转前台会发送咨询主题、语言和行程偏好，后续留言只发送给接待人员。','Stay details are for reference. Confirm services and rates with the hotel. The front desk receives topics, language and preferences. Messages to staff stay out of AI chat.');
 $('openDesk').hidden=served;
 $('openDesk').innerHTML=(backend==='pending'?t('连接 DeepSeek','Connect DeepSeek'):t('打开在线问答','Open online assistant'))+icon('jump');
 document.body.classList.toggle('talking',!!turns.length||!!ticket);
}
function suggestions(){
 const row=topics[topic],ids=row[3].split(' ');
 const tabs=topics.map((row,i)=>'<button data-topic="'+i+'" aria-pressed="'+(topic===i)+'">'+
    (lang?['Popular','Stay','Dining & more','Nearby','Travel','History']:['常见问题','入住','餐饮设施','周边','交通','历史'])[i]+'</button>').join('');
 const title=turns.length?'':'<h2>'+t('您好，有什么可以帮您？','How can I help you?')+'</h2><p>'+t('从入住安排到老汉口的街巷故事，随时问我。','Ask about your stay or discover the streets of old Hankou.')+'</p>';
 const list=Array.from({length:4},(_,i)=>ids[(offset+i)%ids.length]);
 return '<div class="suggestions">'+title+'<nav id="categories" aria-label="'+t('住客指南','Guest guide')+'">'+tabs+'</nav><div class="prompts">'+list.map(id=>{
   const symbol=({in:'key',out:'clock',wifi:'wifi',bags:'bag',breakfast:'cup',history:'arch',nearby:'map',metro:'train'})[id]||row[0];
   return '<button data-ask="'+id+'">'+icon(symbol)+'<span>'+facts[id].q[lang]+'</span>'+icon('jump')+'</button>';
 }).join('')+'</div>'+(ids.length>4?'<div class="more"><button data-action="more">'+icon('cycle')+t('换一批','More questions')+'</button></div>':'')+'</div>';
}
function response(id,l,part,social){
 // A legacy greeting can carry a history tag. Keep its citation for historical claims.
 const mentionsHistory=part&&/\d|俄|茶|巴诺夫|兄弟|汉口|公寓|建造|建成|得名|万里|百年|russi|tea\b|banov|brother|hankou|apartment|built|named|century/i.test(part.zh+' '+part.en);
 const f=social&&id==='history'&&!mentionsHistory?null:facts[id];
 if(!f)return '<div class="response">'+(part?escapeText(l?part.en:part.zh):special[id][l])+'</div>';
 const refs=f.refs.map(k=>{
   const src=sources[k],label=icon('book')+src[l];
   return src[2]?'<a target="_blank" rel="noopener noreferrer" href="'+src[2]+'">'+label+icon('jump')+'</a>':'<span>'+label+'</span>';
 }).join('');
 return '<div class="response">'+(part?escapeText(l?part.en:part.zh):f.a[l])+'</div><div class="sources">'+refs+'</div>';
}
function requestCard(){
 const warning=ticketError?'<p role="status">'+escapeText(ticketError)+'</p>':'';
 if(!ticket)return warning;
 const label=({waiting:t('等待接单','Waiting for staff'),accepted:t('前台已接单','Staff connected'),done:t('会话已结束','Request closed')})[ticket.status];
 return '<div class="ticket"><strong>'+t('前台','Front desk')+' · '+escapeText(ticket.code)+' · '+label+'</strong>'+
 (ticket.active?'<small>'+t('可直接在下方输入框给前台留言。','Use the input below to message staff.')+'</small>':'')+
 ticket.messages.map(m=>'<p><b>'+(m.staff?t('前台','Staff'):t('您','You'))+'</b>　'+escapeText(m.text)+'</p>').join('')+warning+
 (ticket.active?'<button data-action="end">'+t('结束接待，返回问答','Close and return to assistant')+'</button>':'')+'</div>';
}
function render(){
 chromeText();
 const h=turns.map((item,idx)=>{
   const {q,ids,l}=item;
   let html=q?'<div class="question" dir="auto">'+escapeText(q)+'</div>':'';
   if(item.pending)return html+(item.preview?'<div class="response draft">'+escapeText(item.preview)+'</div>':'')+'<div class="actions"><span>'+(item.preview?t('正在生成，待核对…','Draft, checking…'):backend==='live'?t('正在等待 DeepSeek 回复…','Waiting for DeepSeek…'):t('正在核对资料…','Checking sources…'))+'</span><button data-action="cancel">'+t('停止','Stop')+'</button></div>';
   html+='<div class="route">'+routeLabel(item)+'</div>';
   if(item.local)html+='<div class="response">'+escapeText(item.local[l])+'</div>';
   else html+=ids.map(id=>response(id,l,item.parts?.find(p=>p.id===id),item.social)).join('');
   if(item.evidence?.length){
     const topics=item.evidence.map(id=>'<div><strong>'+escapeText(facts[id].q[l])+'</strong><p>'+escapeText(facts[id].a[l])+'</p></div>').join('');
     html+='<details class="evidence"><summary>'+t('查看 RAG 检索原文','Show retrieved passages')+' · '+item.evidence.length+'</summary>'+topics+'</details>';
   }
   if(idx===turns.length-1&&!showTopics&&!ticket?.active){
     if(item.options)html+='<div class="actions">'+item.options.map(id=>'<button data-ask="'+id+'">'+escapeText(Dialogue.label(id,l))+'</button>').join('')+'</div>';
     html+='<div class="actions"><button data-action="list">'+icon('book')+t('常见问题','Browse questions')+'</button>';
     if(info.desk&&!ticket?.active&&!['privacy','scope'].includes(ids[0]))html+='<button data-action="transfer">'+icon('bell')+t('转前台','Front desk')+'</button>';
     html+='</div>';
   }
   return '<div class="turn" lang="'+(l?'en':'zh')+'">'+html+'</div>';
 }).join('');
 const log=$('log');
 log.innerHTML=h+(showTopics?suggestions():'')+requestCard();
 log.scrollTop=turns.length||ticket?log.scrollHeight:0;
 const current=log.querySelector('[aria-pressed="true"]');
 if(current)current.parentElement.scrollLeft=Math.max(0,current.offsetLeft-current.parentElement.clientWidth/2);
}
let profile={},trail=[],options=[],earlier=[],lastUnknown=false;
function clearConversation(){
 profile={};trail=[];options=[];earlier=[];lastUnknown=false;
 turns=[];previous='';ticket=null;topic=0;offset=0;showTopics=true;
}
function contextForModel(){
 const rows=turns.filter(x=>!x.pending&&x.q&&x.route==='live'&&!x.ids.includes('privacy')).slice(-10).map(x=>({
   q:x.q,proof:x.proofs?.[x.l],a:x.parts.map(p=>x.l?p.en:p.zh).join(' ')
 }));
 return {profile,rows,options,earlier,lastUnknown,awaitTime:!!turns.at(-1)?.awaitTime};
}
function legacyQuestion(q,plan,social,repeat){
 if(social)return questionForServer(q,social,repeat);
 const id=plan.ids[0];
 if(plan.focus==='road')return '在附近的黎黄陂路想短距离散步，请只说沿路能看到什么，不去别处。';
 if(plan.focus==='taxi')return '我想直接打车去酒店，怎么跟司机说？';
 if(plan.resolve&&facts[id]){
   if(id==='river')return '我想去汉口江滩看江景，地图上可以搜索什么地标？';
   return facts[id].q[0];
 }
 if(id==='nearby'&&plan.profile.party==='child')return '带娃一起出行。'+q.slice(0,300);
 return q;
}
async function receive(res,item,ctrl){
 if(!res.ok)throw Error('HTTP');
 if(!res.headers.get('content-type')?.includes('application/x-ndjson'))return res.json();
 const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
 let pending='',result;
 while(true){
   const {value,done}=await reader.read();
   if(done)break;
   pending+=value;
   const lines=pending.split('\n');pending=lines.pop();
   for(const line of lines){
     if(!line.trim())continue;
     const data=JSON.parse(line);
     if(data.result)result=data.result;
     if(controller===ctrl&&typeof data.preview==='string'&&data.lang===(item.l?'en':'zh')){
       item.preview=data.preview;render();
     }
   }
 }
 if(!result)throw Error('incomplete');
 return result;
}
function record(item,plan){
 if(item.ids.includes('privacy')||item.ids.includes('scope'))return;
 profile=plan.profile;
 if(item.local&&plan.profile.time&&item.previousTime&&item.previousTime!==profile.time){
   trail=trail.filter(id=>!['early','late','in'].includes(id));trail.push('in');
   previous='in';options=['in'];lastUnknown=false;
 }
 if(item.social||item.local){
   if(item.options)options=item.options;
   return;
 }
 const ids=item.ids.filter(Dialogue.valid);
 lastUnknown=!ids.length;
 if(!ids.length){options=[];return}
 previous=ids.at(-1);
 const next=[...trail,...ids];
 earlier=[...new Set([...earlier,...next.slice(0,-10)])].slice(-8);
 trail=next.slice(-10);
 const answer=ids.map(id=>{
   const part=item.parts?.find(p=>p.id===id);
   return part?(item.l?part.en:part.zh):facts[id].a[item.l];
 }).join(' ');
 options=Dialogue.choices(ids,answer);
}
async function ask(raw,shortcut=false){
 if(controller||ticketBusy||backend==='checking')return;
 const q=raw.trim();$('question').value='';
 if(!q)return;
 if(ticket?.active){return messageStaff(q)}
 ticketError='';
 const cites=previous&&QA.verified(previous)&&/^(出处|有出处吗|来源|资料来源|哪里的资料|依据|source|sources|citation|where did you get that)([？?。! ]*)$/i.test(q);
 const plan=cites?{ids:[previous],profile}:Dialogue.plan(q,profile,trail,options,lastUnknown,!!turns.at(-1)?.awaitTime);
 if(shortcut)plan.profile=profile;
 const {ids}=plan;
 const l=/用英语说|用英文说/.test(q)?1:/[\u3400-\u9fff]/.test(q)?0:/^(wifi|wi.fi)\W*$/i.test(q)?lang:/[a-z]{2}/i.test(q)?1:lang;
 if(plan.clear){
   if(ticket?.active&&!confirm(t('清空会结束前台请求，继续吗？','This closes your staff request. Continue?')))return;
   clearConversation();
 }
 const social=ids[0]==='hello',repeat=!!turns.at(-1)?.social;
 const recent=trail.slice();
 if(repeat)recent.push('hello');
 const context=contextForModel();
 const item={q:ids.includes('privacy')?'':q,ids,l,social,previousTime:profile.time,route:'local',local:plan.local,options:plan.options,awaitTime:plan.awaitTime};
 turns.push(item);showTopics=false;
 const eligible=ids.length&&ids.every(id=>Dialogue.valid(id)&&!['doc','desk','availability'].includes(id));
 if(!plan.local&&!cites&&served&&(['offline','pending'].includes(backend)||info.limit&&info.used>=info.limit)&&(social||eligible||ids[0]==='unknown')){
   if(eligible){item.reason='guide';record(item,plan);turns=turns.slice(-12);render();return}
   item.local=['智能问答尚未连接，请稍后再试或联系前台。','The AI service is unavailable. Please try again later or contact the front desk.'];
   item.reason='notconnected';render();turns=turns.slice(-12);return;
 }
 if(!plan.local&&!cites&&['live','mock'].includes(backend)&&(social||eligible||(info.memory&&backend==='live'&&ids[0]==='unknown'))){
   const start=performance.now();
   const ctrl=controller=new AbortController();
   const timeout=setTimeout(()=>ctrl.abort(),18000);
   item.pending=true;render();
   try{
     const payload={question:info.memory?q:legacyQuestion(q,plan,social,repeat),recent,lang:l?'en':'zh'};
     if(info.memory)payload.context={...context,shortcut};
     const res=await fetch(apiPath('ask'),{method:'POST',headers:{'Content-Type':'application/json',Accept:info.stream?'application/x-ndjson':'application/json'},
       body:JSON.stringify(payload),signal:ctrl.signal});
     const answer=await receive(res,item,ctrl);
     if(!answer.ids?.length||!answer.ids.every(id=>Object.hasOwn(facts,id)||Object.hasOwn(special,id)))throw Error();
     if(!['local','mock','live'].includes(answer.route))throw Error();
     if(answer.route!=='local'&&(backend!==answer.route||!Array.isArray(answer.parts)||
        answer.parts.length!==answer.ids.length||!answer.ids.every(id=>answer.parts.some(p=>p.id===id&&p.zh?.trim()&&p.en?.trim()))))throw Error();
     const {route,reason,parts}=answer;
     Object.assign(item,{route,reason,parts,proofs:answer.proofs,ids:social&&route==='local'?['hello']:answer.ids,ms:performance.now()-start});
     if(answer.ids[0]==='hello')item.social=true;
     if(Number.isSafeInteger(answer.attempt))item.attempt=answer.attempt;
     if(route==='live'&&answer.retrieval?.method==='BM25'&&Array.isArray(answer.retrieval.topics)){
       item.evidence=answer.retrieval.topics.filter(id=>Dialogue.valid(id)).slice(0,4);
     }
     if(Number.isSafeInteger(answer.tokens))item.tokens=answer.tokens;
     if(typeof answer.requestId==='string'&&/^[a-z0-9_-]+$/i.test(answer.requestId))item.requestId=answer.requestId;
   }catch{item.reason=ctrl.signal.aborted?'timeout':'service'}
   finally{clearTimeout(timeout);void refreshStatus()}
   if(controller!==ctrl)return;
   controller=null;item.pending=false;delete item.preview;
 }
 if(plan.focus==='road'&&item.route!=='live'&&item.ids.includes('nearby')){
   item.parts=[{id:'nearby',zh:'可以从巴公房子沿黎黄陂路走一小段，看看沿街的老建筑、咖啡馆和画廊，随时原路返回。',en:'For a short stroll, follow Lihuangpi Road from the hotel past historic buildings, cafés and galleries. Turn back whenever you like.'}];
 }
 if(item.reason==='unclear'){
   item.local=['您想问入住、餐饮还是周边出行？能再说具体一点吗？','Are you asking about your stay, dining or getting around? Could you share a little more detail?'];
   item.options=['in','breakfast','nearby'];
 }
 record(item,plan);turns=turns.slice(-12);render();
}

function cancelPending(){
 if(controller){controller.abort();controller=null;turns.pop();showTopics=!turns.length;render()}
}
function switchLanguage(n){
 lang=n;turns.forEach(x=>x.l=n);render();
}
$('zh').onclick=()=>switchLanguage(0);$('en').onclick=()=>switchLanguage(1);
$('compose').onsubmit=e=>{e.preventDefault();ask($('question').value)};
$('reset').onclick=async()=>{
 if(ticket?.active&&!confirm(t('新对话会结束当前前台请求，继续吗？','Starting a new chat will close your request. Continue?')))return;
 if(ticket?.active&&!await finish())return;
 cancelPending();clearConversation();ticketError='';$('question').value='';render();
};
$('log').onclick=e=>{
 const tab=e.target.closest('[data-topic]');
 if(tab){topic=+tab.dataset.topic;offset=0;showTopics=true;render();return}
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.ask)return ask(facts[b.dataset.ask].q[lang],true);
 switch(b.dataset.action){
  case 'cancel':cancelPending();break;
  case 'list':topic=0;offset=0;showTopics=true;render();break;
  case 'more':offset=(offset+4)%topics[topic][3].split(' ').length;render();break;
  case 'transfer':transfer();break;

  case 'end':finish();break;
 }
};
const storageKey='bagong:ticket:'+location.pathname;
function remember(id){
 try{if(id)sessionStorage.setItem(storageKey,id);else sessionStorage.removeItem(storageKey)}catch{}
}
let revision=0;
async function requestDesk(data){
 const res=await fetch(apiPath('ticket'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)});
 const body=await res.json();
 if(!res.ok)throw Error(body.error);
 return body;
}
async function operate(data){
 if(ticketBusy)return false;
 const token=++revision;
 ticketBusy=true;ticketError='';chromeText();
 try{
   const result=await requestDesk(data);
   if(token!==revision)return false;
   ticket={...result,id:result.id||data.id,active:result.status!=='done'};
   remember(ticket.active?ticket.id:null);
   showTopics=false;return true;
 }catch(e){
   if(e.message==='missing'||e.message==='closed'){$('question').value='';ticket=null;remember(null);ticketError=t('接待已结束，您可以重新联系前台。','This request has ended. Contact the desk again.')}
   else if(['busy','full'].includes(e.message))ticketError=t('请求数量已达上限，请稍后再试或到前台咨询。','Request limit reached. Try later or visit reception.');
   else ticketError=e.message==='sensitive'?t('请勿发送个人信息或链接。','Omit personal details and links.'):t('未能确认送达，请检查网络后重试。','Delivery unconfirmed. Check your connection and retry.');
   return false;
 }finally{ticketBusy=false;render()}
}
async function transfer(){
 if(ticket?.active){$('log').scrollTop=$('log').scrollHeight;$('question').focus();return}
 if(!info.desk||ticketBusy)return;
 cancelPending();
 const topics=[...new Set([...trail].reverse().filter(id=>!['desk','doc'].includes(id)))].slice(0,3);
 const handoff=Dialogue.clean(profile);delete handoff.age;delete handoff.direction;
 await operate({op:'open',topics,profile:handoff,lang:turns.at(-1)?.l??lang});
}
async function messageStaff(text){
 if(QA.privateInput(text)||text.length>300||/https?:\/\/|www\./i.test(text)){
   ticketError=t('请勿发送敏感信息或链接，留言限 300 字。','Omit private details and links. Limit 300 characters.');render();return;
 }
 if(!await operate({op:'message',id:ticket.id,text})&&ticket?.active)$('question').value=text;
}
async function finish(){
 if(!ticket?.active)return true;
 const closed=await operate({op:'end',id:ticket.id});
 if(closed)$('question').value='';return closed;
}
let polling=false;
async function pollDesk(){
 if(polling||!ticket?.active||ticketBusy||document.hidden)return;
 const tk=ticket.id,rev=revision;
 polling=true;
 try{
   const next=await requestDesk({op:'read',id:tk});
   if(rev!==revision||ticket?.id!==tk)return;
   if(ticket.updated!==next.updated||ticket.status!==next.status){
     ticket={...next,id:tk,active:next.status!=='done'};
     if(!ticket.active){remember(null);$('question').value=''}
     ticketError='';render();
   }
 }catch(e){
   if(rev!==revision||ticket?.id!==tk)return;
   if(e.message==='missing'){remember(null);ticket=null;$('question').value='';ticketError=t('接待已结束。','Request closed.');render()}
 }finally{polling=false}
}
$('transfer').onclick=transfer;
$('credits').onclick=$('about').onclick=()=>$('details').showModal();
$('openDesk').onclick=()=>{location.href=backend==='pending'?liveUrl+'settings':liveUrl};
render();
if(served){
 void refreshStatus();
 try{const saved=sessionStorage.getItem(storageKey);if(saved)void operate({op:'read',id:saved})}catch{}
 setInterval(pollDesk,1800);
 setInterval(()=>{if(!document.hidden&&!controller&&!ticketBusy)void refreshStatus()},6500);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!controller){void refreshStatus();void pollDesk()}});
}
