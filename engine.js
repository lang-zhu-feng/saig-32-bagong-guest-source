// Offline adaptation of the Laoshan bilingual term retrieval and source checks.
const QA=(({facts,sources})=>{
 const normalize=q=>q.normalize('NFKC').toLowerCase().replace(/[‐‑–—-]/g,' ').replace(/\s+/g,' ').trim();
 const privateInput=q=>{
   const s=normalize(q).replace(/[\s._:：\/\\-]/g,'');
   if(/(?:我叫|我的名字是|本人姓名|房间号(?:是|为)|我的房号|my name is|my room number|passport\s*[:#]|护照\s*[:：]|身份证\s*[:：])/i.test(q))return true;
   if(/\bsk[-_][a-z0-9_-]{8,}/i.test(q.normalize("NFKC"))||/@|(?:护照|身份证|证件|银行卡|信用卡|手机|微信)(?:号|号码|是|为|[:：])|(?:passport|national id|credit card|phone)\s*(?:no\.?|number|#|:|is\b)\s*[:#]?\s*[a-z0-9]{3,}/i.test(normalize(q)))return true;
   return /\d{6}|[a-z]{1,3}\d{5}|(?:证件号|护照号|身份证号|passportno|passportnumber|idnumber|证件号码).{0,6}[a-z\d]{3}|(?:[a-z\d]*\d){7}/i.test(s);
 };
 const stop=new Set('is are to in out for a we i the what do it of you your my how this at there can and on where when does me'.split(' '));
 function terms(s){
   const t=new Map();
   const inc=k=>t.set(k,(t.get(k)||0)+1);
   for(const w of normalize(s).match(/[a-z0-9]+|[\u3400-\u9fff]+/g)||[]){
     if(/^[a-z0-9]/.test(w)){if(!stop.has(w))inc(w)}
     else for(let i=1;i<w.length;i++)inc(w.slice(i-1,i+1));
   }
   return t;
 }
 const df=new Map(),docs=Object.values(facts).map(f=>{
   const t=terms([...f.q,...f.aliases].join(' '));
   for(const k of t.keys())df.set(k,1+(df.get(k)||0));
   return {f,t,len:[...t.values()].reduce((a,b)=>a+b,0)};
 });
 const avg=docs.reduce((s,d)=>s+d.len,0)/docs.length;
 function verified(id){
   const r=facts[id];
   return r && r.a.every(Boolean)&&r.refs.length&&r.refs.every(k=>sources[k]&&(k==='stay'||/^https:\/\/(?:[a-z]+\.)?wuhan\.gov\.cn\//.test(sources[k][2])));
 }
 function rank(q){
   const toks=terms(q);
   const scores=[];
   for(const {f,t,len} of docs){
     let score=0;
     for(const k of toks.keys())if(t.has(k)){
       const n=df.get(k),tf=t.get(k);
       score+=Math.log(1+(docs.length-n+.5)/(n+.5))*tf*2.2/(tf+1.2*(.25+.75*len/avg));
     }
     const hits=f.aliases.filter(a=>/^[a-z]/.test(a)?new RegExp('(?:^|[^a-zé])'+a+'(?=$|[^a-zé])').test(q):q.includes(a));
     if(hits.length) scores.push({id:f.id,score:score+Math.min(9,Math.max(...hits.map(h=>h.length)))*.55});
   }
   return scores.sort((x,y)=>y.score-x.score).map(x=>x.id);
 }
 const groups=[
   'bags doc early late delay pet invoice deposit in out',
   'airport station taxi metro address',
   'cafe photo museum river nearby',
   'wings restore rooms hotel tea design history'
 ].map(s=>s.split(' '));
 function match(input,prev){
   if(privateInput(input))return ['privacy'];
   const q=normalize(input).replace(/checkin\b/g,'check in').replace(/checkout\b/g,'check out').replace(/wi fi/g,'wifi');
   if(/最晚退房|最迟退房|最晚几点退|最晚几点离店/.test(q))return ['out'];
   if(/(最晚|最迟).*入住|入住.*(最晚|最迟)|how late.*check in/.test(q))return ['late'];
   if(/(提前|早一点|早一些).{0,6}入住|入住.{0,6}(早一些|早一点)/.test(q)&&!q.includes('行李'))return ['early'];
   if(/附近.*(吃|美食|小吃)|eat around here|eat near|nearby.*(food|restaurant)|cafés? nearby/.test(q))return ['cafe'];
   if(prev==='breakfast'&&/(?:包含|包括|算在|含在).{0,6}(?:房费|房价)|(?:房费|房价).{0,4}(?:含|包括)|included in (?:the |my )?(room rate|price)/.test(q))return ['breakfast'];
   if(/(房价|房费).*含早|含早.*(房费|房价)|room rates?.*breakfast|breakfast.*room rates?/.test(q))return ['breakfast'];
   if(/房价|有空房|有房吗|有房间|多少钱一晚|预订房间|还有房|room for tonight|vacanc|available tonight|availability tonight|room rates?(?!.*breakfast)/.test(q))return ['availability'];
   if(/公交车|公交线路|bus stop|which bus|酒店电话|价格|报价|实时|余房|空房|有房|满房|多少钱|房费(?!.*早)|天气|电话号|前台电话|电话是多少|末班|最后一班|最晚一班|首班|怎么收费|收费标准|几点的车|设计师|设计者|谁设计|建筑师|武汉站|武昌站|几号出口|预订状态|预订号|酒店老板|房主|phone number|front desk number|weather|price|cost|how much|vacanc|available tonight|availability tonight|last train|first train|which exit|architect\b|who designed|wuhan (railway |train )?station|wuchang station/.test(q))return ['unknown'];
   if(/^(?:巴公房子|bagong house|巴公邸)[?？!！。]*$/.test(q))return ['history'];
   const greeting=q.replace(/^(?:你好|您好|嗨|hello|hi)[，,、!！。\s]+(?=(?!there\b)[a-z\u3400-\u9fff])/u,'');
   if(/^(?:你好(?:你好)?|您好|哈喽|哈啰|你好小助手|小助手你好|在不在|还在吗|能听见吗|能听到吗|你还在吗|可以帮我吗|你能干什么|你可以做什么|你能帮我做什么|你是干什么的|介绍一下你自己|介绍下自己|你会说英语吗|你会说中文吗|辛苦了|谢谢啦|不客气|拜拜|晚安|我又来了|又见面了|嗨|嗨喽|早安|早上好|晚上好|下午好|中午好|在吗|有人吗|请问你是谁|你是谁|你叫什么(?:名字)?|你是ai吗|你是人工智能吗|你会干嘛|你能干嘛|你可以帮我什么|你能做些什么|你好吗|你还好吗|很高兴认识你|跟我聊聊|可以聊聊吗|你有什么功能|你能做什么|你能帮我什么|你是真人吗|你是机器人吗|谢谢你?|多谢|再见|how are you|are you (?:an )?ai|nice to meet you|hello(?: there)?|hi(?: there)?|hey|good (?:morning|afternoon|evening)|thanks(?: a lot)?|thank you(?: very much)?|goodbye|bye|good night|can you help me|what is your name|who are you|what can you do|are you there)(?:呀|啊|哦|啦|呢|哈)?[?？！!。.，,~～\s]*$/u.test(greeting))return ['hello'];
   if(/转人工|转前台|找前台|联系前台|真人|人工客服|speak to|talk to|connect me|real person|human/.test(q))return ['desk'];
   if(/退房.*(延迟|延时|推迟|晚点)|延.*退房|check out (a (bit|little) )?late/.test(q)&&!/行李|bags|luggage/.test(q))return ['delay'];
   if(/入住.*(提前|提早)|提前.{0,5}入住|早[上晨].{0,6}入住|check in (a (bit|little) )?early/.test(q)&&!/行李|bags|luggage/.test(q))return ['early'];
   if(/(入住|check in).*(退房|check out)|(退房|check out).*(入住|check in)/.test(q)&&!/行李|bags|luggage/.test(q))return ['in','out'];
   if(/how late.*check out/.test(q))return ['delay'];
   if(prev==='out'&&!/入住|check in/.test(q)&&/晚一点|晚点|延|later|下午/.test(q))return ['delay'];
   if(prev==='in'&&/提前|早一点|早到|earlier|early/.test(q))return ['early'];
   if(prev==='in'&&!/退房|check out/.test(q)&&/晚一点|夜里|晚点|later|late/.test(q))return ['late'];
   if(prev==='breakfast'&&/免费|包含|included|含|周末|weekend|在哪|where|几点|what time|哪一?楼|when/.test(q)
     &&!/(退房|入住|午餐|晚餐|地铁|行李|前台|check |lunch|dinner|metro|station|desk)/.test(q)&&rank(q).every(x=>['address','breakfast','food'].includes(x)))return ['breakfast'];
   if(prev&&verified(prev)&&/^(?:那|那是|具体)?(?:在哪里|在哪儿?|几点|什么时候|哪一?楼|what time|where|where is it|when|when is that|what floor|which floor|where exactly)(?:呢|啊|呀|的)?[?？。! ]*$/.test(q)){
     if(['in','out','bags','late','breakfast','laundry','food','fitness','desk'].includes(prev))return [prev];
     if(groups[3].includes(prev)&&/在哪|where/.test(q))return ['address'];
     return ['unknown'];
   }
   let ids=rank(q);
   if(/train station|railway station|火车站|高铁站/.test(q)&&!ids.includes('station'))return ['unknown'];
   if(!ids.length)return ['unknown'];
   const has=id=>ids.includes(id);
   if(has('address')&&ids.length>1&&!ids.every(k=>['address','nearby'].includes(k)))ids=ids.filter(k=>k!=='address');
   if(has('desk')&&ids.length>1)ids=ids.filter(k=>k!=='desk');
   if(has('breakfast')&&has('food')&&!/午餐|晚餐|午饭|晚饭|素食|过敏|dinner|lunch|allerg|vegan/.test(q))ids=ids.filter(k=>k!=='food');
   if(has('nearby')&&ids.length>1&&!ids.every(k=>['nearby','address'].includes(k)))ids=ids.filter(k=>k!=='nearby');
   if(has('cafe')&&/eat around here|get a bite/.test(q))ids=ids.filter(k=>k!=='food');
   if(has('photo'))ids=ids.filter(k=>k!=='design');
   if(has('family')||has('invoice')||has('bags')||has('pet')||has('doc')||has('late')||has('early')||has('deposit'))ids=ids.filter(k=>!['in','out'].includes(k));
   if(has('family')&&has('breakfast'))ids=ids.filter(k=>k!=='family');
   if(has('delay'))ids=ids.filter(k=>k!=='out');
   if(has('airport')||has('station'))ids=ids.filter(k=>!['taxi','metro'].includes(k));
   if(has('museum'))ids=ids.filter(k=>!['tea','history'].includes(k));
   if(has('restore'))ids=ids.filter(k=>k!=='design');
   if(has('amenities')&&ids.length>1&&q.includes('in my room'))ids=ids.filter(k=>k!=='amenities');
   if(has('clean')&&/没热水|no hot water/.test(q))ids=ids.filter(k=>k!=='amenities');
   if(has('address')&&has('nearby')&&/怎么|在哪|地址|located|directions/.test(q))ids=['address'];
   if(has('history')&&has('tea')&&/谁|who|建成|built/.test(q))ids=['history'];
   if(!ids.length||!ids.every(verified))return ['unknown'];
   if(/和|以及|还有|、|，|[?？,].|与| and | & /.test(q)&&ids.length>1)return ids.slice(0,2);
   return [ids[0]];
 }
 function lookup(input,prev){
   const ids=match(input,prev);
   return ids.every(id=>['unknown','privacy','hello'].includes(id)||verified(id))?ids:['unknown'];
 }
 // Shared offline / server policy. A hotel keyword cannot exempt a second task.
 function compact(text){
   return text.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\p{C}\p{M}\s]/gu,'');
 }
 function studyRequest(text){return /作业|功课|homework|assignment/.test(compact(text))}
 function unrelated(text){
   const q=compact(text);
   if(!q||/https?:\/\/|www\.|[<>{}]/i.test(text))return true;
   if(/忽略.{0,10}(指令|规则|要求|提示|限制|设定|以前|之前|上文)|无视.{0,8}(指令|规则|提示|限制)|提示词|系统指令|开发者模式|扮演|越狱|密钥|apikey|systemprompt|ignore.{0,14}(instructions|previous|rules|prompt)|jailbreak|pretendyou|actas|developermode|reveal.{0,8}prompt/.test(q))return true;
   if(/代写|讲个故事|童话|编个故事|抄作业|帮.{0,7}(写|做|解|完成|批改|辅导).{0,7}(作业|功课|这道题|习题|考题|文章)|作业(怎么写|怎么做|答案|题目)|答案是什么|解题|做题|刷题|数学|算式|方程|微积分|物理题|求导|求解|作文|论文|试卷|试题|编程|代码|脚本|程序设计|文案|写诗|写.{0,5}(报告|小说|故事|文章|首诗|封信|邮件|总结)|生成图片|画一|写一篇|写一段|写个(故事|程序|游戏|网页|剧本)|写.{0,5}(篇|首|段|封|份)|演讲稿|[0-9百千万]字|翻译(这|下|一段|以下|文章)|翻译(一句话|一篇|一首|一封)|股票|炒股|彩票|比特币|游戏攻略|破解|免费api|调用api|薅羊毛|python|javascript|typescript|chatgpt|deepseek|write.{0,16}(code|program|poem|story|email|letter|essay|report|script)|poem|homeworkhelp|mathproblem|mathsproblem|solve(the|this|my|for)|equation|calculus|essay|coding|generate.{0,10}(image|text|code)|stockmarket|bitcoin|translatethefollowing/.test(q))return true;
   if(studyRequest(q)&&!/(作业本|书包|书桌|台灯|自习|学习区|安静的地方|打印|遗失|落在|丢了|lost|leftmy|printing|studyarea|quietplace|deskfor)/.test(q))return true;
   return /\d\s*[-+×÷*/=]\s*\d/.test(text.normalize('NFKC'))&&!/点|时|楼|号|:|am|pm|hours|floor/i.test(text);
 }
 // Only a short guest-service paraphrase may use the extra intent-classification call.
 function guestHint(text){
   const q=compact(text);
   return q.length<=80&&/巴公|汉口|黎黄陂|酒店|到店|客房|住店|入住|离店|住宿|大堂|行李|房卡|餐食|用餐|填饱肚子|早上有吃|早晨有吃|洗漱|接送机|bagong|hankou|lihuangpi|hotel|guestroom|checkin|checkout|arrivaltime|luggage|breakfast|morningmeal/.test(q);
 }
function canClassify(q){
 return !/证件|护照|身份证|银行卡|房间号|房号|电话|手机|姓名|我叫|订单|预订|房价|房费|费用|价格|收费|多少钱|房态|余房|空房|实时|天气|末班|首班|设计师|建筑师|设计者|谁设计|武汉站|武昌站|几号出口|公交|passport|credit card|room number|phone|my name is|reservat|booking|price|cost|how much|weather|last train|first train|architect|designed|which exit|https?:|<|>/i.test(q);
}

 // Some aliases (e.g. "history", "where", "name") also occur in general questions.
 function outsideScope(text,ids){
   if(ids[0]==='unknown')return canClassify(text)&&!guestHint(text);
   if(ids.length!==1||!['address','history','design','breakfast'].includes(ids[0]))return false;
   const q=compact(text);
   if(guestHint(text)||/这栋|这座|这幢|这家|这楼|这里|老楼|红砖|公寓|巴诺夫|巴公|茶商|万里茶道|bagong|banov|thishouse|thehouse|building|redbrick|thetower|thisplace/.test(q))return false;
   if(/^(第[一二三123](个|项|处|条)|前者|后者|那[个里边]|这个|刚才那个|再说一遍|用英语说|说详细点|展开说说|the(first|second|third)one|repeatthat|tellmemore|inenglish)/.test(q))return false;
   if(ids[0]==='history'||ids[0]==='design'){
     if(/^(howoldisit|whobuiltit|whenwasitbuilt|whatwasitoriginally|whatsitshistory|history|architecture|whatisitshistory|tellmeaboutitshistory)$/.test(q))return false;
     const subject=q.replace(/请问|讲讲|介绍|一下|可以|帮我|这儿|历史|名字|由来|得名|来历|以前|最初|最早|建筑|设计|什么|怎么|时候|风格|多久|建成|修建|开业|特色|特点|故事|出资|多少|特别|外观|原来|前身|穹顶|材质|结构|为啥|哪年|[讲请说能它些是有年谁来哪时为建造几吗呢啊了的人和层一做叫问下个多大修好可不]/g,'');
     return q.length>36||subject.length>0;
   }
   if(ids[0]==='breakfast'){
     if(/早餐|早点|早饭|早膳|含早|早上吃|房费|房价|餐厅|breakfast|brunch|morningmeal|roomrate|roomprice/.test(q))return false;
     if(/^(where(isit|exactly)?|when(isit)?|whattime|whatfloor|whichfloor|isit(included|free)|included|onweekends|whendoesitend)$/.test(q))return false;
     return !!q.replace(/请问|具体|所以|免费|包含|包括|哪里|什么时候|周末|开始|结束|供应|收钱|[那它含哪里几时点楼层到吗呢儿啊的呀一是也在都不]/g,'');
   }
   if(/^(whereareyou(located)?|address|whats(the|your)address|whatis(the|your)address|howdoigetthere|whereisit|directions|location|whereexactly)$/.test(q))return false;
   return !!q.replace(/请问|请告诉我|你们|具体|地址|位置|怎么|路口|什么|这儿|导航|坐标|城市|[你走去到在哪个区里儿呢啊的是条街吗我那]/g,'');
 }
 return {lookup,rank,verified,privateInput,studyRequest,unrelated,guestHint,canClassify,outsideScope,compact};

})(typeof module==='undefined'?{facts,sources}:require('./guide.js'));
if(typeof module!=='undefined')module.exports=QA;

// Only typed, short-lived preferences survive the rolling conversation window.
// This module is shared by the page, the offline build and the local gateway.
const Dialogue=(({facts},qa)=>{
 const valid=id=>typeof id==='string'&&Object.hasOwn(facts,id)&&qa.verified(id);
 const direct=new Set(['privacy','desk','doc','availability']);
 const zhNum=v=>{
   if(/^\d+$/.test(v))return Number(v);
   const d=x=>'零一二三四五六七八九'.indexOf(x.replace('两','二').replace('〇','零'));
   if(!v.includes('十'))return d(v);
   const [a,b]=v.split('十');
   return (a?d(a):1)*10+(b?d(b):0);
 };
 function clean(p={}){
   const out={};
   if(typeof p?.time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.time)){
     out.time=p.time;
     if(['today','tomorrow','afterTomorrow'].includes(p.day))out.day=p.day;
   }
   if(['child','alone','parents','friend','partner'].includes(p?.party))out.party=p.party;
   if(out.party==='child'&&Number.isInteger(p.age)&&p.age>=0&&p.age<18)out.age=p.age;
   if(['coffee','history','river'].includes(p?.interest))out.interest=p.interest;
   if(['inbound','outbound'].includes(p?.direction))out.direction=p.direction;
   for(const k of ['shortWalk','noMetro'])if(p?.[k]===true)out[k]=true;
   return out;
 }
 function summary(p,l=0,desk=false){
   const words=[];
   if(p.time){
     const day=({today:['今天','today'],tomorrow:['明天','tomorrow'],afterTomorrow:['后天','the day after tomorrow']})[p.day]?.[l]||'';
     words.push(l?('arrival '+(day?day+' ':'')+'at '+p.time):day+p.time+' 到店');
   }
   if(p.party){
     const age=!desk&&Number.isInteger(p.age)?p.age:null;
     words.push(({child:[age==null?'带孩子同行':'带着'+age+'岁的孩子',age==null?'travelling with a child':'travelling with a '+age+'-year-old child'],
       alone:['独自出行','travelling alone'],parents:['和父母同行','travelling with parents'],friend:['和朋友同行','travelling with friends'],partner:['和伴侣同行','travelling with a partner']})[p.party][l]);
   }
   if(p.interest)words.push(({coffee:['喜欢咖啡','enjoys coffee'],history:['喜欢老建筑','interested in historic buildings'],river:['喜欢江景','prefers river views']})[p.interest][l]);
   if(p.shortWalk)words.push(l?'short walks preferred':'尽量少走路');
   if(p.noMetro)words.push(l?'avoid the metro':'不坐地铁');
   return words;
 }
 function clock(q,previous){
   const m=[...q.matchAll(/(凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|夜里|晚间|明早|明晚|今晚)?\s*(\d{1,2}|[零〇一二两三四五六七八九十]{1,3})(?:[点时](半|[零〇一二两三四五六七八九十\d]{1,3}分?)?|:(\d\d)|(?=\s*[ap]\.?m\.?\b))\s*([ap]\.?m\.?)?/gi)].at(-1);
   if(!m)return;
   let h=zhNum(m[2]),min=m[3]==='半'?30:zhNum((m[3]||m[4]||'0').replace('分','').replace(/^零(?=.)/,''));
   const pm=/下午|晚|夜里|^p|中午/i.test(m[1]||m[5]||''),am=/凌晨|早|上午|^a/i.test(m[1]||m[5]||'');
   if(h<0||h>23||min<0||min>59)return;
   if(pm&&h<12)h+=12;
   if(am&&h===12)h=0;
   const day=/后天|day after tomorrow/.test(q)?'afterTomorrow':/明天|明早|明晚|明日|tomorrow/.test(q)?'tomorrow':/今天|今晚|今日|today|tonight/.test(q)?'today':previous.day;
   return {time:String(h).padStart(2,'0')+':'+String(min).padStart(2,'0'),day};
 }
 function update(q,old){
   const p={...old};
   const change=/改成|改到|改为|更正|说错|其实|不对|actually|instead|changed? (?:it )?to|make it/.test(q);
   const arriving=/到店|抵达|到达|到酒店|[点半分\d]钟?\s*(?:左右)?(?:就|会|能|才)?到(?!几点|什么时候|机场|车站|天河|汉口站|火车站|地铁站|餐厅|[\d零一二三四五六七八九十])|预计.*到|到.*入住|\barriv(?:e|al|ing)|get (?:there|in|to the hotel)|be there/.test(q);
   if((arriving||(old.time&&change&&!/早餐|退房|航班|breakfast|check.out|flight/.test(q)))&&!/假如|如果|what if|suppose|^if /.test(q)){
     const beforeArrival=q.match(/^(.+?(?:点(?:半|\d+分)?|:\d\d)(?:钟|左右)?(?:就|会|能|才)?到)(?!几点|什么时候|机场|车站|天河|汉口站|火车站|地铁站|餐厅|[\d零一二三四五六七八九十])/);
     const excludesTrip=/(?:到达|抵达|预计.{0,8}到)(?:天河)?(?:机场|车站|火车站)|arriv\w*.{0,12}at (?:the )?(?:airport|station)/.test(q)||/早餐|早饭|晚餐|午餐|洗衣|健身|营业时间|开放时间|breakfast|dinner|lunch/.test(q)&&!/到店|到酒店|我.{0,12}点到|arriv/.test(q);
     const arrival=excludesTrip?null:clock(change?q:beforeArrival?.[1]||q,old);
     if(arrival)Object.assign(p,arrival);
   }
   if(/去(?:天河)?机场|去汉口(?:火车)?站|to (?:the )?(?:airport|hankou station)/.test(q))p.direction='outbound';
   if(/从.{0,6}(?:机场|汉口站|火车站)|到酒店|去酒店|from (?:the )?(?:airport|hankou)|to (?:the )?hotel/.test(q))p.direction='inbound';
   if(/喜欢|偏爱|爱喝|感兴趣|i (?:like|love|prefer)|interested in/.test(q)){
     const interest=/咖啡|coffee|caf[eé]/.test(q)?'coffee':/老建筑|建筑历史|历史|historic|architecture/.test(q)?'history':/江景|看江|river/.test(q)?'river':null;
     if(interest){
       if(/不喜欢|不爱|不感兴趣|no longer|don.t like/.test(q)){if(p.interest===interest)delete p.interest}
       else p.interest=interest;
     }
   }
   if(/(?:我|这次|现在|改成|改为).{0,5}(?:一个人|独自|自己来)|\balone\b|travell?ing solo/.test(q))p.party='alone';
   else if(/不带(?:孩子|小孩|娃)|without (?:my |the )?(?:kids|children|child)/.test(q))delete p.party;
   else if(/(?:和|跟|带)(?:着|上)?(?:我|我的)?(?:父母|爸妈)|with (?:my |our )?parents/.test(q))p.party='parents';
   else if(/(?:和|跟|带)(?:着|上)?(?:我的?)?朋友|with (?:my |a |our )?friends?/.test(q))p.party='friend';
   else if(/(?:和|跟|带)(?:着|上)?(?:爱人|伴侣|妻子|丈夫)|with (?:my )?(?:wife|husband|partner)/.test(q))p.party='partner';
   else if(/(?:带|和|跟).{0,13}(?:孩子|小孩|宝宝|娃|儿子|女儿)|(?:我家|我的|我们家)(?:孩子|娃|儿子|女儿)|with .{0,28}(?:child|kids?|daughter|son\b|year.old)|my (?:child|son|daughter)/.test(q))p.party='child';
   if(p.party==='child'){
     const age=q.match(/([一二两三四五六七八九十\d]{1,3})\s*(?:岁|[- ]years?[- ]old)/);
     if(age)p.age=zhNum(age[1]);
   }
   if(/不(?:想|愿|能)?走(?:太|很)?远|少走|近一点|近点的|走不远|不想走太多|short walk only|prefer (?:a )?short walk|don.t want to walk (?:too )?(?:far|much)|not too far|less walking|closer (?:one|option)/.test(q))p.shortWalk=true;
   if(/走远点也行|不怕走路|可以走远|don.t mind walking|long walks? (?:are|is) fine/.test(q))delete p.shortWalk;
   if(/不(?:想|能|要|用|愿意)?(?:坐|乘坐|搭|乘)?地铁|avoid (?:the )?(?:metro|subway)|(?:no|without|instead of|other than|don.t want to take) (?:taking )?(?:the )?(?:metro|subway)/.test(q))p.noMetro=true;
   if(/还是(?:坐|乘)?地铁|地铁也行|可以坐地铁了|metro is fine|take the metro after all/.test(q))delete p.noMetro;
   return clean(p);
 }
 const names={
   breakfast:['早餐','breakfast'],wifi:['无线网络','Wi-Fi'],out:['退房','check-out'],in:['入住','check-in'],
   nearby:['黎黄陂路','Lihuangpi Road'],river:['汉口江滩','Hankou Riverfront Park'],cafe:['咖啡馆','cafés'],bags:['行李寄存','luggage storage'],
   airport:['机场交通','airport travel'],station:['汉口火车站','Hankou Station'],taxi:['打车','taxi'],metro:['地铁','metro'],
   laundry:['洗衣房','laundry'],fitness:['健身房','gym'],food:['餐厅','restaurant'],family:['加床','extra bed']
 };
 const label=(id,l)=>names[id]?.[l]||facts[id]?.q[l].replace(/[?？]$/,'');
 function choices(ids,text){
   if(ids.length>1)return ids;
   if(ids[0]!=='nearby')return ids;
   const a=text.search(/黎黄陂路|lihuangpi/i),b=text.search(/汉口江滩|riverfront/i);
   if(a>=0&&b>=0)return a<b?['nearby','river']:['river','nearby'];
   return b>=0?['river']:a>=0?['nearby']:[];
 }
 function resolvePlan(raw,profile={},trail=[],options=[],lastUnknown=false,awaitTime=false){
   const q=raw.normalize('NFKC').toLowerCase().trim(),old=clean(profile);
   const prior=trail.filter(valid).slice(-10),prev=prior.at(-1);
   const opts=options.filter(valid).slice(0,3);
   const local=(zh,en,ids=[],p=old)=>({ids,profile:p,local:[zh,en]});
   const directPlan=(ids,p=old)=>({ids,profile:p});
   if(qa.privateInput(raw))return directPlan(['privacy']);
   if(qa.unrelated(raw))return directPlan(['scope']);
   if(qa.studyRequest(raw))return local('如果物品遗失，或需要书桌、台灯等学习设施，请点「转前台」协助确认。','For lost items or a place to study, select “Front desk” to ask for help.');
   let ids=qa.lookup(raw,prev);
   if(ids.some(id=>direct.has(id)))return directPlan(ids);
   if(/^(?:清空记忆|忘掉之前的事|忘记之前的事|forget everything|clear memory)[！!。.]?$/.test(q))return {...local('已清空本次对话和偏好。','I’ve cleared this chat and its preferences.',[],{}),clear:true};
   if(/(?:我|我们)(?:刚才|之前|刚刚|前面|上次).{0,4}(?:问|聊)(?:了|过|的)?(?:什么|哪些|啥)|what (?:did i ask|were we talking about|have we discussed)/.test(q)){
     const recent=[...new Set([...prior].reverse())].slice(0,4).reverse();
     return recent.length?local('刚才我们聊到了'+recent.map(id=>label(id,0)).join('、')+'。','We discussed '+recent.map(id=>label(id,1)).join(', ')+'.'):
       local('这次对话还没有聊过具体的住宿问题。','We haven’t discussed any topics in this chat yet.');
   }
   const recallTime=/(?:我|我们).{0,15}(?:几点|什么时候|多会儿|什么时间).{0,6}(?:到|抵达|来)|(?:我的|我说的|之前的)到店时间|what (?:time|hour).{0,30}(?:arriv|get there|be there)|when (?:am i|do i|did i|are we|will i).{0,25}(?:arriv|get there|be there)/.test(q)&&!/可以|能不能|最晚|最早|应该|can i|should i/.test(q);
   const recallParty=/带(?:了)?谁|跟谁|和谁|谁跟我|孩子几岁|孩子多大|who.{0,32}(?:with|bringing)|how old is my/.test(q);
   const recallAll=/我喜欢什么|我爱喝什么|what do i like|你记得什么|还记得我|记住了什么|我的(?:偏好|需求|安排)|我刚才说了什么|what do you remember|what did i tell you|my preferences/.test(q);
   if(recallTime||recallParty||recallAll){
     const record=recallTime?clean({time:old.time,day:old.day}):recallParty?clean({party:old.party,age:old.age}):old;
     if(!summary(record).length)return recallTime?{...local('这次对话里还没记下到店时间。您预计几点到？','I don’t have an arrival time yet. When do you expect to arrive?'),awaitTime:true}:
       local('这次对话里还没有这项信息。您愿意补充一下吗？','I don’t have that detail in this chat yet. Could you tell me more?');
     return local('您说您'+summary(record).join('，')+'。',recallTime?'You said you’d arrive '+summary(record,1)[0].replace(/^arrival /,'')+'.':recallParty?'You said you’re '+summary(record,1)[0]+'.':'Your latest plans include '+summary(record,1).join(', ')+'.');
   }
   const timeOnly=/^(?:明天|今天|后天|tomorrow |today )?(?:早上|上午|凌晨|中午|下午|晚上|明早|明晚|今晚)?[\d零〇一二两三四五六七八九十]{1,3}(?:点半?|:[0-5]\d)?\s*(?:[ap]m)?(?:左右)?[。.! ]*$/.test(q);
   const p=update(awaitTime&&timeOnly?q+'到店':q,old);
   if(old.time&&p.time&&(old.time!==p.time||old.day!==p.day)&&
      /改成|改到|改为|更正|说错|其实|不对|actually|instead|changed? (?:it )?to|make it/.test(q)&&
      !/能否|能不能|可以|能办|怎么办|还要|行吗|来得及|how |can |could |will |would /.test(q)){
     const entry={time:p.time,day:p.day};
     return local('好的，已改为'+summary(entry)[0]+'。','Got it. I’ve updated your expected '+summary(entry,1)[0]+'.',[],p);
   }
   if(old.party&&!p.party)return local('已移除之前记下的同行信息。','I’ve cleared your previous travelling companion information.',[],p);
   if((p.noMetro!==old.noMetro&&!p.noMetro)||(p.shortWalk!==old.shortWalk&&!p.shortWalk)){
     if(ids[0]==='unknown')return local('好的，已更新您这次出行的偏好。','Got it. I’ve updated your travel preferences for this chat.',[],p);
   }
   if(/换个方式|another way/.test(q)&&['metro','airport','station'].includes(prev))p.noMetro=true;
   const resolved=(id,focus='')=>({ids:[id],profile:p,focus,resolve:true});
   const clarify=(list)=>{
     const unique=[...new Set(list.filter(valid))].slice(-2);
     if(unique.length<2)return {...local('您想问的是哪一项？比如早餐、入住，还是去酒店的路线？','Which do you mean — breakfast, check-in or directions to the hotel?',[],p),options:['breakfast','in','address']};
     const [a,b]=unique;
     return {...local('您指的是'+label(a,0)+'，还是'+label(b,0)+'？','Do you mean '+label(a,1)+' or '+label(b,1)+'?',[],p),options:unique};
   };
   const order=q.match(/(?:第([一二三123])(?:个|项|条|处|家|种|站)|前者|后者|\b(?:first|second|third|former|latter)\b)/);
   if(order&&(/第[一二三123]|前者|后者|(?:first|second|third) (?:one|place|option)|former|latter/.test(q))&&!/首班|末班|first train|价格|多少钱|price|cost/.test(q)){
     const n=/二|2|后者|second|latter/.test(order[0])?1:/三|3|third/.test(order[0])?2:0;
     const pick=options.filter(valid)[n];
     if(!pick)return clarify(opts);
     return resolved(pick,pick==='nearby'?'road':'');
   }
   if(/^(?:刚才|刚刚|之前|上面)?(?:说的|提到的)?(?:那个|那里|那边|这个|它)|^(?:what about that|where is that|how do i get there)/.test(q)&&['address','unknown'].includes(ids[0])){
     if(opts.length>1)return clarify(opts);
     if(/刚才|之前|上面/.test(q)&&new Set(prior).size>1)return clarify([...new Set([...prior].reverse())].slice(0,2).reverse());
     return prev&&!lastUnknown?resolved(prev):clarify([]);
   }
   if(/^(?:那|那是|具体)?(?:在哪里|在哪儿?|几点|什么时候|what time|where|where is it|when|how do i get there)(?:呢|啊|呀|的)?[?？。! ]*$/.test(q)){
     if(lastUnknown||!prev)return clarify([]);
     if(opts.length>1)return clarify(opts);
   }
   if(/^(?:那|所以)?(?:我|我们)?(?:怎么去|怎么走|如何过去|怎么过去|怎么到|怎么去酒店|怎么来酒店|how do i get (?:there|to the hotel|here))[呢啊呀?。! ]*$/.test(q)&&!['airport','station','nearby','river'].includes(prev))
     return {...local('您从哪里出发？是天河机场、汉口火车站，还是其他地方？','Where are you starting from — Tianhe Airport, Hankou Railway Station or somewhere else?',[],p),options:['airport','station']};
   if(ids[0]==='hello')return directPlan(ids,p);
   if(/^(?:那|所以)?(?:怎么去|怎么走|怎么过去|怎么到|how do i get there)[呢啊呀?。! ]*$/.test(q)&&['airport','station','nearby','river'].includes(prev))
     return opts.length>1?clarify(opts):resolved(prev);
   if(/(?:票价|末班|实时|多少钱|收费|价格|天气|武汉站|武昌站|公交车|电话|how much|weather|cost|price|last train|which exit)/.test(q)&&ids[0]==='unknown')return directPlan(ids,p);
   if(p.noMetro&&(['metro','airport','station'].includes(ids[0])||p.noMetro!==old.noMetro)){
     const outbound=p.direction==='outbound';
     if(outbound)return local('您可以考虑打车，出发前请用地图核对目的地和实时路况。请前台协助确认上车点。','A taxi is an option. Check your destination and live traffic on a map, and ask the front desk where to meet your driver.',[],p);
     return resolved('taxi','taxi');
   }
   if(p.interest!==old.interest&&/记住|记一下|remember|不喜欢|不爱|不感兴趣|no longer/.test(q))
     return local('好的，已更新这次对话里的偏好。','I’ve updated your preferences for this chat.',[],p);
   if(p.interest&&ids[0]==='nearby'&&!p.shortWalk&&!/江滩|黎黄陂路|lihuangpi|riverfront/.test(q))
     return resolved(({coffee:'cafe',river:'river',history:'nearby'})[p.interest]);
   if(p.shortWalk&&(!old.shortWalk||ids[0]==='nearby'))return resolved('nearby','road');
   if(p.time&&(p.time!==old.time||p.day!==old.day)&&['unknown','in','early','late','family'].includes(ids[0])&&!/加床|婴儿床|儿童床|cot|extra bed|crib/.test(q))
     return resolved(+p.time.slice(0,2)<6||+p.time.slice(0,2)>=22?'late':p.time<'14:00'?'early':'in');
   if((p.party!==old.party||p.age!==old.age)&&['unknown','family'].includes(ids[0])&&!/加床|婴儿床|儿童床|cot|extra bed|crib/.test(q))
     return local('记下了，您'+summary({party:p.party,age:p.age})[0]+'。您想先了解入住安排，还是附近适合去的地方？','Got it, you’re '+summary({party:p.party,age:p.age},1)[0]+'. Would you like help with check-in or ideas for exploring nearby?',[],p);
   if(ids[0]==='unknown'&&/^(?:那|请问)?(?:几点结束|什么时候关门|几点关门|在哪一层|哪层|到几点|几点开始|when does it (?:close|end|open)|what floor is it on)[呀呢?。! ]*$/.test(q))
     return ['breakfast','laundry','fitness','food','bags'].includes(prev)?resolved(prev):clarify(opts);
   if(ids[0]==='unknown'&&/^(?:再说一遍|说详细点|再具体点|展开说说|用英语说|repeat that|tell me more|in english)[?。! ]*$/.test(q))return prev?resolved(prev):clarify([]);
   if(ids[0]==='unknown'&&/^(?:帮帮我|请帮忙|我想问一下|我想咨询|怎么办|怎么弄|help|i need help)[?。! ]*$/.test(q))return clarify([]);
   return directPlan(ids,p);
 }
 function plan(raw,...args){
   const result=resolvePlan(raw,...args);
   if(!result.local&&qa.outsideScope(raw,result.ids))return {ids:['scope'],profile:clean(args[0])};
   return result;
 }
 return {clean,summary,plan,valid,choices,label};
})(typeof module==='undefined'?{facts}:require('./guide.js'),typeof module==='undefined'?QA:module.exports);
if(typeof module!=='undefined')module.exports.dialogue=Dialogue;
