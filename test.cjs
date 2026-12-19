const assert=require('node:assert/strict');
const {facts,sources,topics}=require('./guide.js'),qa=require('./engine.js');
const sample=require('./samples.cjs');
let failures=0;
function test(q,id,part,prev=''){
 const ids=qa.lookup(q,prev);
 const ok=ids[0]===id&&(!part||facts[id]?.a.join(' ').includes(part));
 if(!ok){console.log('FAIL',q,prev,ids,'expected',id,part);failures++}
 return ok;
}
console.log('Sample',sample.filter(([q,id,part])=>test(q,id,part)).length,'/',sample.length);
for(const f of Object.values(facts)){
 assert(qa.verified(f.id));assert(f.q.every(Boolean));for(const q of f.q)test(q,f.id);
}
for(const row of topics)for(const id of row[3].split(' '))assert(facts[id]);
for(const [q,id,prev] of [
 ['包含在房费里吗','breakfast','breakfast'],['那在哪里呢？','breakfast','breakfast'],['Is it included?','breakfast','breakfast'],
 ['Can I come earlier?','early','in'],['那退房呢','out','in'],['Can I stay a little later?','delay','out'],
 ['Who designed it?','unknown','history'],['How old is it?','history','design'],['那什么时候开业的？','hotel','history'],
 ['最晚一班地铁几点？','unknown','airport'],['今晚房价多少','availability'],['我想找真人聊聊','desk'],
 ['我可以带护照吗？','doc'],['my passport number is TEST000123','privacy'],['12 34 56 78','privacy'],
 ['带孩子的早餐怎么收费？','unknown'],['退房后能放行李吗','bags'],['How late can I check out?','delay'],
 ['Where do I check in?','in'],['请问前台电话是多少','unknown'],['请问距离最近的地铁站是哪个？','metro'],
 ['Could I get some more towels?','amenities'],['巴公房子最早是干嘛的','history'],['想看一下万里茶道展览馆','museum'],
 ['Which year was the building completed?','history'],['酒店有多少间客房？','rooms'],
 ['请问酒店的早餐在哪层','breakfast'],['Can you recommend a café within walking distance?','cafe'],
 ['有停车位吗','parking'],['这里能带宠物狗吗','pet'],['Is there free Wi-Fi?', 'wifi'],
 ['这座楼和茶叶贸易有什么联系','tea'],['客房能抽烟吗','smoke'],['房间里空调坏了','clean'],
 ['How can I reach reception?','desk'],['How far is the moon?','unknown'],
 ['最晚退房时间几点','out'],['入住需要哪些材料？','doc'],['你能讲讲这栋楼吗','history'],
 ['请问最迟几点能入住？','late'],['哪里能订房？','availability'],['带孩子入住有婴儿床吗','family'],
 ['Where can I get a bite to eat around here?', 'cafe'],['How late can I check in?', 'late']
])test(q,id,'',prev);
assert.deepEqual(qa.lookup('入住和退房时间'),['in','out']);
assert.deepEqual(qa.lookup('What time is breakfast and check-out?').sort(),['breakfast','out']);
const url=sources.house[2];sources.house[2]='';test('巴公房子历史','unknown');sources.house[2]=url;
if(failures)process.exitCode=1;else console.log(Object.keys(facts).length*2,'prompts plus follow-up, privacy, multi-topic and missing-source tests passed.');


