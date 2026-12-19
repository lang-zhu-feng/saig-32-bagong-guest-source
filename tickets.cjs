'use strict';
const {randomBytes}=require('node:crypto');
const QA=require('./engine.js');
const D=QA.dialogue;
const newToken=()=>randomBytes(24).toString('base64url');
function desk(now=Date.now){
 const jobs=new Map();
 let seq=0;
 const visible=x=>({code:x.code,status:x.status,messages:x.messages,lang:x.lang,summary:x.summary,created:x.created,updated:x.updated});
 return (staff,data,send)=>{
   const time=now();
   for(const [id,j] of jobs){
     if(time-j.updated>3600000||j.status==='done'&&time-j.updated>300000)jobs.delete(id);
   }
   if(!data||typeof data!=='object')return send(400,{error:'format'});
   const {op}=data;
   if(staff&&op==='list')return send(200,{jobs:[...jobs.values()].filter(j=>j.status!=='done').map(visible)});
   if(!staff&&op==='open'){
     if(jobs.size>=100)return send(429,{error:'busy'});
     const topics=Array.isArray(data.topics)?data.topics.filter(D.valid).slice(0,3):[];
     const profile=D.clean(data.profile);delete profile.age;delete profile.direction;
     const id=newToken(),lang=data.lang===1?1:0;
     const summary=[...topics.map(k=>D.label(k,0)),...D.summary(profile,0,true)].join(' · ')||'住客咨询';
     const job={id,code:'B'+String(++seq).padStart(3,'0'),lang,summary,status:'waiting',created:time,updated:time,messages:[]};
     jobs.set(id,job);
     return send(200,{...visible(job),id});
   }
   const job=staff?[...jobs.values()].find(j=>j.code===data.code):jobs.get(data.id);
   if(!job)return send(404,{error:'missing'});
   if(op==='read'&&!staff)return send(200,visible(job));
   if(job.status==='done')return send(409,{error:'closed'});
   if(op==='end')job.status='done';
   else if(staff&&op==='accept'&&job.status==='waiting')job.status='accepted';
   else if(op==='message'&&(!staff||job.status==='accepted')){
     const text=typeof data.text==='string'?data.text.trim():'';
     if(!text||text.length>300||QA.privateInput(text)||/https?:\/\/|www\./i.test(text))return send(400,{error:'sensitive'});
     if(job.messages.length>=60)return send(429,{error:'full'});
     job.messages.push({staff,text});
   }else return send(409,{error:'state'});
   job.updated=time;
   send(200,visible(job));
 };
}
module.exports={desk};
